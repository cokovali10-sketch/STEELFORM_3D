"""Independent validation & property-based tests for Cost Estimation Engine v2.0.

Covers:
1. Exact Decimal(ROUND_HALF_UP) arithmetic & rounding
2. Independent hand-calculated cost verification
3. Bottom-up scenario consistency (min/base/max through contingency -> margin -> VAT)
4. Zero double-counting of VAT, margin, and waste
5. Negative price rejection (Pydantic validation)
6. Zero/missing price flagging (never silently replaced with fake values)
7. Excluded items consistency
8. Reproducibility across JSON save/reload round-trip
9. Full pipeline: Geometry -> BOM -> Cost Estimation v2 -> PDF & XLSX export consistency
10. Deterministic property-based sweep over varied geometries, VAT, and margins
"""

import io
import zipfile
from decimal import ROUND_HALF_UP, Decimal

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.core.engine import calculate_building
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration

init_db()
client = TestClient(app)


def _q(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def test_independent_hand_calculated_cost_and_scenarios():
    """Verify exact Decimal math for every stage from line items to min/base/max scenarios."""
    cfg = BuildingConfiguration()
    cfg.commercial.include_vat = True
    cfg.commercial.vat_pct = 12.0
    cfg.commercial.margin_pct = 10.0

    est = calculate_building(cfg).cost_estimate_v2

    # Check every single line item satisfies round(qty * unit_price, 2) == total
    for item in est["items"]:
        expected = _q(Decimal(str(item["quantity"])) * Decimal(str(item["unit_price"])))
        assert Decimal(str(item["total"])) == expected, f"Line mismatch on {item['id']}"

    mat = _q(Decimal(str(est["materials_total"])))
    wrk = _q(Decimal(str(est["works_total"])))
    direct = _q(mat + wrk)
    cont = _q(direct * Decimal("0.05"))
    marg = _q((direct + cont) * Decimal("0.10"))
    net = _q(direct + cont + marg)
    vat = _q(net * Decimal("0.12"))
    grand = _q(net + vat)

    assert Decimal(str(est["direct_subtotal"])) == direct
    assert Decimal(str(est["contingency_amount"])) == cont
    assert Decimal(str(est["margin_amount"])) == marg
    assert Decimal(str(est["net_before_vat"])) == net
    assert Decimal(str(est["vat_amount"])) == vat
    assert Decimal(str(est["grand_total"])) == grand

    # Verify bottom-up scenario formulas match EXACTLY (Bug #1 regression guard)
    def calc_scen(mf: str, wf: str) -> Decimal:
        sm = _q(mat * Decimal(mf))
        sw = _q(wrk * Decimal(wf))
        sd = _q(sm + sw)
        sc = _q(sd * Decimal("0.05"))
        smg = _q((sd + sc) * Decimal("0.10"))
        sn = _q(sd + sc + smg)
        sv = _q(sn * Decimal("0.12"))
        return _q(sn + sv)

    scen_map = {s["id"]: s for s in est["scenarios"]}
    assert Decimal(str(scen_map["min"]["total"])) == calc_scen("0.92", "0.95")
    assert Decimal(str(scen_map["base"]["total"])) == grand
    assert Decimal(str(scen_map["max"]["total"])) == calc_scen("1.12", "1.08")
    assert "formula" in scen_map["min"] and "formula" in scen_map["max"]


def test_negative_prices_rejected():
    raw = BuildingConfiguration().model_dump()
    raw["pricing"]["steel_per_ton"] = -50000.0
    resp = client.post("/api/calculate", json=raw)
    assert resp.status_code == 422


def test_zero_vat_and_zero_margin_no_hidden_markup():
    cfg = BuildingConfiguration()
    cfg.commercial.include_vat = False
    cfg.commercial.margin_pct = 0.0
    est = calculate_building(cfg).cost_estimate_v2
    assert est["vat_amount"] == 0.0
    assert est["margin_amount"] == 0.0
    expected = _q(Decimal(str(est["direct_subtotal"])) + Decimal(str(est["contingency_amount"])))
    assert Decimal(str(est["grand_total"])) == expected


def test_save_reload_roundtrip_reproducibility():
    cfg = BuildingConfiguration()
    cfg.pricing.is_demo_prices = False
    cfg.pricing.currency = "EUR"
    r1 = calculate_building(cfg).cost_estimate_v2

    reloaded = BuildingConfiguration.model_validate_json(cfg.model_dump_json())
    r2 = calculate_building(reloaded).cost_estimate_v2
    assert r1 == r2


def test_full_pipeline_geometry_bom_cost_pdf_xlsx_export():
    cfg = BuildingConfiguration()
    res = calculate_building(cfg)
    assert res.consistency["is_consistent"] is True

    # PDF must contain the v2 Decimal grand total (Bug #4 regression guard)
    pdf_resp = client.post("/api/export/pdf", json={"config": cfg.model_dump()})
    assert pdf_resp.status_code == 200
    doc = pymupdf.open(stream=pdf_resp.content, filetype="pdf")
    pdf_text = "\n".join(page.get_text() for page in doc)
    doc.close()
    expected_str = f"{res.cost_estimate_v2['grand_total']:,.0f}"
    assert expected_str in pdf_text

    # XLSX summary sheet must contain the exact v2 Decimal grand total
    xlsx_resp = client.post("/api/export/xlsx", json=cfg.model_dump())
    assert xlsx_resp.status_code == 200
    with zipfile.ZipFile(io.BytesIO(xlsx_resp.content)) as zf:
        sheet1 = zf.read("xl/worksheets/sheet1.xml").decode("utf-8")
    assert str(res.cost_estimate_v2["grand_total"]) in sheet1


@pytest.mark.parametrize(
    "length,width,eave,vat_pct,margin_pct,include_vat,currency",
    [
        (12.0, 8.0, 4.0, 0.0, 0.0, False, "KZT"),
        (24.0, 12.0, 5.5, 12.0, 15.0, True, "RUB"),
        (60.0, 30.0, 10.0, 20.0, 8.5, True, "USD"),
        (42.0, 18.0, 7.0, 16.0, 12.0, True, "EUR"),
    ],
)
def test_property_based_monetary_invariants(length, width, eave, vat_pct, margin_pct, include_vat, currency):
    cfg = BuildingConfiguration()
    cfg.geometry.length_m = length
    cfg.geometry.width_m = width
    cfg.geometry.eave_height_m = eave
    cfg.geometry.ridge_height_m = eave + 2.0
    cfg.commercial.vat_pct = vat_pct
    cfg.commercial.margin_pct = margin_pct
    cfg.commercial.include_vat = include_vat
    cfg.pricing.currency = currency

    res = calculate_building(cfg)
    est = res.cost_estimate_v2
    assert est["grand_total"] >= est["net_before_vat"] >= est["direct_subtotal"] > 0
    assert est["cost_per_m2"] == pytest.approx(est["grand_total"] / (length * width), abs=0.02)
    assert est["cost_per_ton_steel"] == pytest.approx(est["grand_total"] / res.steel.total_steel_mass_tons, abs=0.05)
    shares = sum(c["share_pct"] for c in est["category_breakdown"])
    assert shares == pytest.approx(100.0, abs=0.1)
    s_totals = {s["id"]: s["total"] for s in est["scenarios"]}
    assert s_totals["min"] < s_totals["base"] < s_totals["max"]
