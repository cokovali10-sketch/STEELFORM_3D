"""V2 Engineering Core Deep Audit Tests (Phase 1, 3, 4, 6)."""
import math

import pytest
from fastapi.testclient import TestClient

from app.core.commercial import parse_price_csv
from app.core.engine import calculate_building
from app.core.panel_optimizer import _ffd_cut_stock
from app.core.structural_readiness import _snow_shape_coeff_mu1
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration, OpeningItem

init_db()
client = TestClient(app)


def test_hand_calculated_gable_benchmark():
    """Independent benchmark: 30x12m, eave 6m, ridge 8m (rise 2m), 0 overhang, 1 span, 6m bays."""
    cfg = BuildingConfiguration(openings=[])
    cfg.geometry.length_m = 30.0
    cfg.geometry.width_m = 12.0
    cfg.geometry.eave_height_m = 6.0
    cfg.geometry.ridge_height_m = 8.0
    cfg.geometry.transverse_spans = 1
    cfg.geometry.longitudinal_bay_spacing_m = 6.0
    cfg.roof.roof_type = "gable"
    cfg.roof.overhang_m = 0.0

    res = calculate_building(cfg)
    assert res.summary.footprint_area_m2 == 360.0
    assert res.layout.bay_count == 5
    assert res.layout.frame_count == 6
    expected_slope_len = math.hypot(6.0, 2.0)
    expected_roof_area = 2.0 * expected_slope_len * 30.0
    assert res.roof.total_area_net_m2 == pytest.approx(expected_roof_area, abs=0.1)

    # Wall gross = 2*(30*6) + 2*(12*6 + 0.5*12*2) = 360 + 168 = 528 m2
    assert res.panels.total_wall_gross_area_m2 == pytest.approx(528.0, abs=0.1)
    assert res.panels.total_wall_net_area_m2 == pytest.approx(528.0, abs=0.1)


def test_odd_transverse_spans_and_large_overhang():
    cfg = BuildingConfiguration()
    cfg.geometry.width_m = 33.0
    cfg.geometry.length_m = 42.0
    cfg.geometry.transverse_spans = 3
    cfg.roof.overhang_m = 2.0
    res = calculate_building(cfg)
    assert res.layout.transverse_span_width_m == pytest.approx(11.0, abs=0.01)
    assert res.layout.inner_column_count == res.layout.frame_count * 2
    assert res.roof.total_area_with_overhang_m2 > res.roof.total_area_net_m2 * 1.15


def test_multi_slope_and_hip_rafter_fixes():
    ms = BuildingConfiguration()
    ms.roof.roof_type = "multi_slope"
    ms.roof.multi_slope_bays = 3
    r_ms = calculate_building(ms)
    rafter_row = next(m for m in r_ms.steel.members if m.member_type == "rafter")
    assert rafter_row.quantity == r_ms.layout.frame_count * 3 * 2

    hip = BuildingConfiguration()
    hip.roof.roof_type = "hip"
    r_hip = calculate_building(hip)
    assert any(m.member_type == "hip_rafter" and m.quantity == 4 for m in r_hip.steel.members)
    # No gable wind rise added for hip roof
    wind_row = next(m for m in r_hip.steel.members if m.member_type == "wind_column")
    assert wind_row.unit_length_m == pytest.approx(hip.geometry.eave_height_m, abs=0.01)


def test_zero_net_wall_area_gives_zero_panels():
    cfg = BuildingConfiguration(openings=[
        OpeningItem(id="huge", kind="gate", wall="front", offset_m=9.0, bottom_m=0.0, width_m=18.0, height_m=10.0, label="Full open"),
    ])
    res = calculate_building(cfg)
    front = next(w for w in res.panels.wall_breakdown if w.wall == "front")
    assert front.net_area_m2 == 0.0
    assert front.panel_count == 0


def test_overlapping_openings_flagged_as_error():
    cfg = BuildingConfiguration(openings=[
        OpeningItem(id="o1", kind="gate", wall="front", offset_m=6.0, bottom_m=0.0, width_m=4.0, height_m=4.0, label="G1"),
        OpeningItem(id="o2", kind="door", wall="front", offset_m=7.0, bottom_m=0.0, width_m=1.2, height_m=2.2, label="D1"),
    ])
    res = calculate_building(cfg)
    assert any(m.code == "OPENING_OVERLAP" and m.severity == "error" for m in res.validation)


def test_ffd_panel_optimizer_reuses_offcuts():
    opt = _ffd_cut_stock([5.0, 5.0, 5.0, 5.0, 3.0, 3.0], stock_length=12.0)
    assert opt["stock_bars_used"] <= 3
    assert opt["reused_offcuts"] >= 2
    assert 0.0 <= opt["waste_pct"] < 100.0


def test_structural_readiness_kz_norms_and_invariants():
    assert _snow_shape_coeff_mu1(15.0) == 0.8
    assert _snow_shape_coeff_mu1(60.0) == 0.0
    assert 0.0 < _snow_shape_coeff_mu1(45.0) < 0.8

    astana = BuildingConfiguration()
    astana.region.city_key = "astana"
    almaty = BuildingConfiguration()
    almaty.region.city_key = "almaty"

    r_ast = calculate_building(astana).structural_readiness
    r_alm = calculate_building(almaty).structural_readiness
    assert r_alm["loads"]["snow_ground_sk_kpa"] > r_ast["loads"]["snow_ground_sk_kpa"]
    assert r_ast["loads"]["uls_gravity_kpa"] > r_ast["loads"]["sls_characteristic_kpa"]
    # Never claim normative structural checks passed without certified FEM
    assert r_ast["tiers"]["normative_checks_passed"] == []
    assert len(r_ast["tiers"]["engineer_verification_required"]) >= 3


def test_commercial_vat_margin_and_csv_import():
    cfg = BuildingConfiguration()
    cfg.commercial.include_vat = True
    cfg.commercial.vat_pct = 12.0
    cfg.commercial.margin_pct = 10.0
    res = calculate_building(cfg).commercial
    assert res["total_with_vat"] > res["net_offer_before_vat"] > res["cost_base"]
    assert len(res["supplier_comparison"]) == 3

    csv_bytes = b"steel_per_ton;720000\nwall_panel_per_m2;15500\ninvalid_key;999\n"
    parsed = parse_price_csv(csv_bytes)
    assert parsed == {"steel_per_ton": 720000.0, "wall_panel_per_m2": 15500.0}

    resp = client.post(
        "/api/commercial/import-prices",
        files={"file": ("prices.csv", csv_bytes, "text/csv")},
    )
    assert resp.status_code == 200
    assert resp.json()["count"] == 2
