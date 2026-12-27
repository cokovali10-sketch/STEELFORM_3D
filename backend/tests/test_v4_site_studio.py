"""Tests for STEELFORM 3D v4.0 Site & Environment Studio."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_v4_scenarios_and_asset_catalog():
    assets = client.get("/api/v4/assets").json()["assets"]
    for key in ("tractor", "trailer", "silo", "forklift", "semi_truck", "sedan", "container", "lamp_post", "tree_deciduous", "tree_conifer"):
        assert key in assets
        assert assets[key]["license"] == "Procedural (CC0)"

    scenarios = client.get("/api/v4/scenarios").json()["scenarios"]
    assert len(scenarios) == 5
    ids = {s["id"] for s in scenarios}
    assert ids == {"dairy_farm", "ag_warehouse", "logistics", "carwash", "workshop"}


def test_v4_ai_site_commands():
    r1 = client.post("/api/v4/ai/site-command", json={"prompt": "Покажи объект зимой и добавь парковку на 20 автомобилей"}).json()
    assert r1["status"] == "ok"
    ops = {o["op"] for o in r1["operations"]}
    assert "set_season" in ops and "add_parking" in ops

    r2 = client.post("/api/v4/ai/site-command", json={"prompt": "Добавь трактор и прицеп, освещение и деревья"}).json()
    assert r2["status"] == "ok"
    kinds = {o.get("kind") for o in r2["operations"] if o["op"] == "add_asset"}
    assert {"tractor", "trailer", "lamp_post"}.issubset(kinds)

    r3 = client.post("/api/v4/ai/site-command", json={"prompt": "абракадабра"}).json()
    assert r3["status"] == "no_match"


def test_v4_site_inspector_detects_oob_and_overlap():
    resp = client.post("/api/v4/site/inspect", json={
        "building_width_m": 18.0,
        "building_length_m": 36.0,
        "site": {
            "width_m": 80.0,
            "length_m": 80.0,
            "assets": [
                {"kind": "tractor", "x": 60.0, "z": 0.0},   # out of bounds
                {"kind": "semi_truck", "x": 0.0, "z": 0.0}, # inside building
            ],
        },
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["out_of_bounds"] == 1
    assert data["overlaps"] == 1
    assert "Не заменяет" in data["disclaimer"]
