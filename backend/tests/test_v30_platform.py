"""Tests for STEELFORM 3D v3.0 Platform (Drawings, MBOM, AI Inspector, Extended IFC4)."""

import re

from fastapi.testclient import TestClient

from app.core.engine import calculate_building
from app.database import init_db
from app.main import app
from app.schemas.building import BuildingConfiguration
from app.services.drawings_gen import compute_geometry_hash

init_db()
client = TestClient(app)


def test_v3_drawings_svg_and_geometry_hash():
    cfg = BuildingConfiguration()
    gh1 = compute_geometry_hash(cfg)
    for kind in ("plan", "elevation", "section"):
        resp = client.post(f"/api/v3/drawings/{kind}", json=cfg.model_dump())
        assert resp.status_code == 200
        assert resp.headers["x-geometry-hash"] == gh1
        text = resp.content.decode("utf-8")
        assert "<svg" in text and "</svg>" in text
        assert "ПРЕДВАРИТЕЛЬНЫЙ ЭСКИЗ" in text

    # Hash MUST change when geometry changes (stale drawing detection)
    cfg.geometry.length_m = 48.0
    assert compute_geometry_hash(cfg) != gh1


def test_v3_overview_mbom_assistant_and_checks_honesty():
    cfg = BuildingConfiguration().model_dump()
    resp = client.post("/api/v3/overview", json=cfg)
    assert resp.status_code == 200
    data = resp.json()

    # Manufacturing BOM
    mbom = data["manufacturing"]
    assert mbom["total_items"] > 0
    assert mbom["total_mass_kg"] > 0
    assert len(mbom["workflow_stages"]) == 7

    # AI Assistant grounded findings
    asst = data["assistant"]
    assert asst["assistant_mode"] == "deterministic_project_inspector"
    assert 0 <= asst["readiness_score_pct"] <= 100
    assert any(f["area"] == "Инженерная проверка" for f in asst["findings"])

    # Never falsely mark structural checks as PASS
    checks = data["engineering_checks"]
    assert len(checks) >= 6
    assert all(c["status"] == "NOT VERIFIED" for c in checks)


def test_v3_extended_ifc4_contains_columns_beams_walls_slab_pset():
    cfg = BuildingConfiguration().model_dump()
    resp = client.post("/api/export/ifc", json=cfg)
    assert resp.status_code == 200
    text = resp.content.decode("utf-8")
    assert text.startswith("ISO-10303-21;")
    assert "FILE_SCHEMA(('IFC4'));" in text
    for entity in ("IFCPROJECT(", "IFCSITE(", "IFCBUILDING(", "IFCBUILDINGSTOREY(", "IFCCOLUMN(", "IFCBEAM(", "IFCWALL(", "IFCSLAB(", "IFCPROPERTYSET("):
        assert entity in text, f"Missing IFC4 entity: {entity}"
    ids = [int(m) for m in re.findall(r"^#(\d+)=", text, re.MULTILINE)]
    assert ids == list(range(1, len(ids) + 1))


def test_api_health_v3_and_invalid_drawing_kind():
    assert client.get("/api/health").json()["version"] == "4.1.0"
    cfg = BuildingConfiguration().model_dump()
    assert client.post("/api/v3/drawings/invalid", json=cfg).status_code == 400
    assert calculate_building(BuildingConfiguration()).consistency["is_consistent"] is True
