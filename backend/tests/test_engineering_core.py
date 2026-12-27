"""Comprehensive unit & integration tests for STEELFORM 3D engineering core and API."""
import math

import pytest
from fastapi.testclient import TestClient

from app.core.engine import calculate_building
from app.core.roof import calculate_roof
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration, OpeningItem

init_db()
client = TestClient(app)


def test_default_building_calculation():
    cfg = BuildingConfiguration()
    res = calculate_building(cfg)
    assert res.summary.footprint_area_m2 == 36.0 * 18.0
    assert res.layout.bay_count == 6
    assert res.layout.frame_count == 7
    assert res.steel.total_steel_mass_tons > 0
    assert res.panels.total_wall_net_area_m2 < res.panels.total_wall_gross_area_m2
    assert res.cost.grand_total > 0
    assert res.disclaimer.is_structural_verification_complete is False


def test_changing_dimensions_recalculates_mass_and_area():
    small = BuildingConfiguration()
    small.geometry.length_m = 18.0
    small.geometry.width_m = 12.0
    small.geometry.eave_height_m = 5.0
    small.geometry.ridge_height_m = 6.2

    large = BuildingConfiguration()
    large.geometry.length_m = 48.0
    large.geometry.width_m = 24.0
    large.geometry.eave_height_m = 8.0
    large.geometry.ridge_height_m = 10.5

    r_small = calculate_building(small)
    r_large = calculate_building(large)

    assert r_large.summary.footprint_area_m2 > r_small.summary.footprint_area_m2
    assert r_large.steel.total_steel_mass_tons > r_small.steel.total_steel_mass_tons
    assert r_large.summary.net_wall_area_m2 > r_small.summary.net_wall_area_m2
    assert r_large.cost.grand_total > r_small.cost.grand_total


def test_transverse_spans_increase_inner_columns():
    cfg1 = BuildingConfiguration()
    cfg1.geometry.transverse_spans = 1
    cfg2 = BuildingConfiguration()
    cfg2.geometry.transverse_spans = 2

    r1 = calculate_building(cfg1)
    r2 = calculate_building(cfg2)
    assert r1.layout.inner_column_count == 0
    assert r2.layout.inner_column_count == r2.layout.frame_count
    assert r2.layout.total_column_count > r1.layout.total_column_count


def test_roof_uses_true_inclined_area_not_projection():
    cfg = BuildingConfiguration()
    cfg.geometry.width_m = 20.0
    cfg.geometry.length_m = 30.0
    cfg.geometry.eave_height_m = 6.0
    cfg.geometry.ridge_height_m = 11.0  # 5m rise over 10m half-span
    cfg.roof.roof_type = "gable"
    cfg.roof.overhang_m = 0.0

    roof = calculate_roof(cfg)
    projected = 20.0 * 30.0
    expected_slope = math.hypot(10.0, 5.0)
    expected_area = 2.0 * expected_slope * 30.0
    assert roof.total_area_net_m2 == pytest.approx(expected_area, rel=1e-2)
    assert roof.total_area_net_m2 > projected


@pytest.mark.parametrize("roof_type,expected_slopes", [
    ("mono", 1),
    ("gable", 2),
    ("hip", 4),
    ("flat", 1),
    ("multi_slope", 4),
])
def test_all_roof_types_geometry(roof_type, expected_slopes):
    cfg = BuildingConfiguration()
    cfg.roof.roof_type = roof_type
    cfg.roof.multi_slope_bays = 2
    res = calculate_building(cfg)
    assert len(res.roof.slopes) == expected_slopes
    assert res.roof.total_area_with_overhang_m2 >= res.roof.total_area_net_m2
    assert res.roof.total_panel_count > 0


def test_opening_deduction_and_conflict_warning():
    base = BuildingConfiguration(openings=[])
    with_gate = BuildingConfiguration(openings=[
        OpeningItem(id="g1", kind="gate", wall="front", offset_m=9.0, bottom_m=0.0, width_m=5.0, height_m=4.5, label="Gate"),
    ])
    r_base = calculate_building(base)
    r_gate = calculate_building(with_gate)
    assert r_gate.panels.total_openings_area_m2 == pytest.approx(22.5, rel=1e-2)
    assert r_gate.panels.total_wall_net_area_m2 == pytest.approx(
        r_base.panels.total_wall_net_area_m2 - 22.5, rel=1e-2
    )

    # Clash with intermediate column on 2-span building
    clash_cfg = BuildingConfiguration(openings=[
        OpeningItem(id="g2", kind="gate", wall="front", offset_m=9.0, bottom_m=0.0, width_m=4.0, height_m=4.0, label="Clash Gate"),
    ])
    clash_cfg.geometry.transverse_spans = 2
    r_clash = calculate_building(clash_cfg)
    assert any(m.code == "OPENING_COLUMN_CLASH" for m in r_clash.validation)


def test_panel_thickness_changes_cost():
    thin = BuildingConfiguration()
    thin.panels.wall.thickness_mm = 60
    thick = BuildingConfiguration()
    thick.panels.wall.thickness_mm = 200
    assert calculate_building(thick).cost.grand_total > calculate_building(thin).cost.grand_total


def test_api_health_and_calculate():
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    cfg = BuildingConfiguration().model_dump()
    r = client.post("/api/calculate", json=cfg)
    assert r.status_code == 200
    data = r.json()
    assert "specification" in data
    assert "steel" in data["specification"]


def test_project_crud_lifecycle():
    cfg = BuildingConfiguration().model_dump()
    created = client.post("/api/projects", json={"name": "Test Warehouse", "description": "Auto test", "config": cfg})
    assert created.status_code == 200
    pid = created.json()["id"]

    fetched = client.get(f"/api/projects/{pid}")
    assert fetched.status_code == 200
    assert fetched.json()["name"] == "Test Warehouse"

    cfg["geometry"]["length_m"] = 42.0
    updated = client.put(f"/api/projects/{pid}", json={"config": cfg, "note": "Extended to 42m"})
    assert updated.status_code == 200
    assert updated.json()["version"] == 2

    versions = client.get(f"/api/projects/{pid}/versions")
    assert len(versions.json()["versions"]) == 2

    dup = client.post(f"/api/projects/{pid}/duplicate")
    assert dup.status_code == 200
    dup_id = dup.json()["id"]

    assert client.delete(f"/api/projects/{pid}").status_code == 200
    assert client.delete(f"/api/projects/{dup_id}").status_code == 200


def test_export_endpoints():
    cfg = BuildingConfiguration().model_dump()
    assert client.post("/api/export/json", json=cfg).status_code == 200
    assert client.post("/api/export/csv", json=cfg).status_code == 200
    xlsx = client.post("/api/export/xlsx", json=cfg)
    assert xlsx.status_code == 200
    assert len(xlsx.content) > 1000
    pdf = client.post("/api/export/pdf", json={"config": cfg})
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")
    dxf = client.post("/api/export/dxf", json=cfg)
    assert dxf.status_code == 200
    assert b"SECTION" in dxf.content


def test_invalid_parameters_rejected():
    cfg = BuildingConfiguration().model_dump()
    cfg["geometry"]["width_m"] = -10.0
    r = client.post("/api/calculate", json=cfg)
    assert r.status_code == 422
