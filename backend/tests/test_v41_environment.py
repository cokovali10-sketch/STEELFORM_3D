"""Tests for STEELFORM 3D v4.1 Photorealistic Environment & Asset Intelligence."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_v41_hdri_library_has_no_fake_urls():
    resp = client.get("/api/v4/hdri")
    assert resp.status_code == 200
    envs = resp.json()["environments"]
    assert len(envs) >= 10
    ids = {e["id"] for e in envs}
    assert {"clear_sky", "cloudy_sky", "overcast", "sunset_sky", "golden_hour", "blue_hour", "night_env"}.issubset(ids)
    for e in envs:
        assert "url" not in e  # never ship fake external HDRI URLs
        assert e["license"]
        assert e["file_type"] == "procedural-hdr"


def test_v41_extended_asset_catalog_honest_dimensions():
    resp = client.get("/api/v4/assets/extended")
    assert resp.status_code == 200
    assets = resp.json()["assets"]
    assert len(assets) >= 27
    for key in ("tractor", "combine_harvester", "excavator", "telehandler", "bus", "fuel_tank", "canopy"):
        assert key in assets
        assert assets[key]["dimensions_verified"] is False
        assert assets[key]["glb_replaceable"] is True
        assert assets[key]["pivot"] == "ground_center"


def test_v41_materials_and_camera_presets():
    m = client.get("/api/v4/materials").json()["materials"]
    assert len(m) >= 14
    c = client.get("/api/v4/camera-presets").json()["presets"]
    assert len(c) >= 8
    assert any(p["preset"] == "human_eye" for p in c)


def test_v41_terrain_validation():
    flat = client.post("/api/v4/terrain/validate", json={"terrain": {"heightmap": [0.0] * 16, "grid_size": 4, "width_m": 60}})
    assert flat.status_code == 200
    assert flat.json()["status"] == "ok"

    steep = client.post("/api/v4/terrain/validate", json={"terrain": {"heightmap": [0.0, 9.0, 0.0, 9.0], "grid_size": 2, "width_m": 10}})
    assert steep.status_code == 200
    assert steep.json()["status"] == "warning"
    assert steep.json()["max_slope_deg"] > 22.0


def test_v41_context_aware_ai_and_inspector():
    cmd = client.post(
        "/api/v4/ai/site-command",
        json={
            "prompt": "Покажи объект зимой, добавь HDRI летнего неба и добавь деревья по периметру",
            "context": {"building_width_m": 24, "building_length_m": 48, "site_width_m": 100, "site_length_m": 120},
        },
    )
    assert cmd.status_code == 200
    data = cmd.json()
    assert data["status"] == "ok"
    assert data["requires_confirmation"] is True
    assert len(data["preview_plan"]) >= 3

    variants = client.get("/api/v4/ai/environment-variants").json()["variants"]
    assert len(variants) == 3

    ins = client.post(
        "/api/v4/site/inspect",
        json={
            "site": {
                "width_m": 60,
                "length_m": 60,
                "assets": [
                    {"id": "a1", "kind": "tractor", "x": 0, "z": 0},
                    {"id": "a2", "kind": "trailer", "x": 1.0, "z": 0.5},
                    {"id": "a3", "kind": "container", "x": 50, "z": 0},
                ],
            },
            "building_width_m": 18,
            "building_length_m": 36,
        },
    )
    assert ins.status_code == 200
    rep = ins.json()
    assert rep["out_of_bounds"] >= 1
    assert rep["overlaps"] >= 2
    assert "Не заменяет нормативную проверку" in rep["disclaimer"]


def test_v41_presentation_pdf_real_output():
    res = client.post(
        "/api/v4/presentation/pdf",
        json={
            "project_name": "Коровник 42x18",
            "version": "4.1.0",
            "dimensions_text": "42x18x5.5 m",
            "area_text": "756 m2",
            "steel_mass_text": "30.39 t",
            "season": "winter",
            "time_of_day": "noon",
            "hdri_name": "clear_sky",
        },
    )
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("application/pdf")
    assert res.content.startswith(b"%PDF-")
    assert len(res.content) > 400
