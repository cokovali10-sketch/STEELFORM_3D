"""V3 Engineering Verification & Manufacturing Intelligence Tests."""
import re

import pytest
from fastapi.testclient import TestClient

from app.core.consistency import validate_consistency
from app.core.engine import calculate_building
from app.core.profiles import PROFILES
from app.core.steel_fabrication import calculate_steel_cutting_plan
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration

init_db()
client = TestClient(app)


def test_consistency_engine_default_and_all_roof_types():
    for roof_type in ("mono", "gable", "hip", "flat", "multi_slope"):
        cfg = BuildingConfiguration()
        cfg.roof.roof_type = roof_type
        res = calculate_building(cfg)
        assert res.consistency["is_consistent"] is True, f"Mismatch for {roof_type}: {res.consistency['discrepancies']}"
        assert res.consistency["manifests"]["geometry"]["total_elements"] == res.consistency["manifests"]["calculation"]["total_elements"]
        assert res.consistency["manifests"]["geometry"]["unique_ids_count"] == res.consistency["manifests"]["geometry"]["total_elements"]


def test_consistency_engine_detects_tampered_bom():
    cfg = BuildingConfiguration()
    res = calculate_building(cfg)
    # Intentionally corrupt BOM mass & quantity
    res.specification.steel[0].mass_kg = (res.specification.steel[0].mass_kg or 0.0) + 500.0
    res.specification.steel[0].quantity += 3
    report = validate_consistency(cfg, res)
    assert report["is_consistent"] is False
    codes = {d["code"] for d in report["discrepancies"]}
    assert "ELEMENT_COUNT_MISMATCH" in codes
    assert "MASS_MISMATCH" in codes


def test_steel_fabrication_cutting_stock_invariants_and_determinism():
    cfg = BuildingConfiguration()
    res = calculate_building(cfg)
    plan1 = calculate_steel_cutting_plan(res)
    plan2 = calculate_steel_cutting_plan(res)
    # Deterministic reproducibility
    assert plan1 == plan2
    assert plan1["total_bars_used"] > 0
    assert plan1["total_cuts"] > 0
    assert 0.0 <= plan1["overall_waste_pct"] < 100.0
    # Conservation check: parts + reusable_offcut + scrap == total_stock
    for p in plan1["profiles"]:
        assert p["total_stock_m"] == pytest.approx(p["total_parts_m"] + p["reusable_offcut_m"] + p["scrap_m"], abs=0.05)


def test_all_eight_profile_families_in_catalog():
    families = {p.family for p in PROFILES}
    assert families == {"IPE", "HEA", "HEB", "RHS", "SHS", "ANGLE", "CHANNEL", "PIPE"}


def test_panel_optimizer_multi_strategy_comparison():
    cfg = BuildingConfiguration()
    res = calculate_building(cfg)
    comp = res.panel_optimization["strategy_comparison"]
    assert len(comp) == 2
    assert all(c["total_bars"] > 0 for c in comp)


def test_ifc4_export_valid_step_structure():
    cfg = BuildingConfiguration().model_dump()
    resp = client.post("/api/export/ifc", json=cfg)
    assert resp.status_code == 200
    text = resp.content.decode("utf-8")
    assert text.startswith("ISO-10303-21;")
    assert "FILE_SCHEMA(('IFC4'));" in text
    assert "IFCPROJECT(" in text
    assert "IFCSITE(" in text
    assert "IFCBUILDING(" in text
    assert "IFCBUILDINGSTOREY(" in text
    assert "IFCCOLUMN(" in text
    assert "IFCSLAB(" in text
    assert text.strip().endswith("END-ISO-10303-21;")

    # Verify all entity IDs are strictly unique and sequentially numbered
    ids = [int(m) for m in re.findall(r"^#(\d+)=", text, re.MULTILINE)]
    assert ids == list(range(1, len(ids) + 1))
