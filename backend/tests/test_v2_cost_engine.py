"""v2.0 Cost Estimation Engine tests — Decimal precision, provenance, currencies & invariants."""

from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.core.engine import calculate_building
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration

init_db()
client = TestClient(app)


def test_cost_estimate_v2_decimal_invariants():
    cfg = BuildingConfiguration()
    est = calculate_building(cfg).cost_estimate_v2

    assert est["engine_version"] == "2.0.0"
    assert est["precision"] == "Decimal(ROUND_HALF_UP)"

    mat_sum = sum(Decimal(str(i["total"])) for i in est["items"] if i["group"] in ("material", "opening", "foundation"))
    wrk_sum = sum(Decimal(str(i["total"])) for i in est["items"] if i["group"] in ("fabrication", "delivery", "erection"))

    assert float(mat_sum) == pytest.approx(est["materials_total"], abs=0.02)
    assert float(wrk_sum) == pytest.approx(est["works_total"], abs=0.02)
    assert est["direct_subtotal"] == pytest.approx(est["materials_total"] + est["works_total"], abs=0.02)
    assert est["grand_total"] == pytest.approx(est["net_before_vat"] + est["vat_amount"], abs=0.02)
    assert est["cost_per_m2"] > 0
    assert est["cost_per_ton_steel"] > 0


def test_scenarios_ordering_and_excluded_items():
    cfg = BuildingConfiguration()
    cfg.structural.include_foundations = False
    est = calculate_building(cfg).cost_estimate_v2
    totals = {s["id"]: s["total"] for s in est["scenarios"]}
    assert totals["min"] < totals["base"] < totals["max"]
    assert any("Фундамент" in ex for ex in est["excluded_items"])


def test_missing_price_flagged_without_fake_fallback():
    cfg = BuildingConfiguration()
    cfg.pricing.steel_per_ton = 0.0
    cfg.pricing.is_demo_prices = False
    est = calculate_building(cfg).cost_estimate_v2
    assert est["missing_price_count"] >= 1
    steel_row = next(i for i in est["items"] if i["id"] == "mat-steel")
    assert steel_row["source_status"] == "missing"
    assert steel_row["total"] == 0.0


def test_eur_currency_and_api_version():
    cfg = BuildingConfiguration()
    cfg.pricing.currency = "EUR"
    est = calculate_building(cfg).cost_estimate_v2
    assert est["currency"] == "EUR"
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["version"] == "4.0.0"
