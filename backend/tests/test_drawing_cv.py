"""Tests for v2 CV drawing extraction (contour polygon, grid axes, openings, roof hints)."""

import io

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app

client = TestClient(app)


def test_raster_plan_extracts_contour_grid_and_openings():
    img = Image.new("RGB", (600, 320), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    # Draw outer walls
    draw.rectangle([40, 40, 560, 280], outline=(0, 0, 0), width=6)
    # Draw internal structural grid lines (creates 4 bays & 2 spans)
    for x in (170, 300, 430):
        draw.line([(x, 40), (x, 280)], fill=(0, 0, 0), width=4)
    draw.line([(40, 160), (560, 160)], fill=(0, 0, 0), width=4)
    # Leave a gate gap on the bottom wall
    draw.line([(200, 280), (280, 280)], fill=(255, 255, 255), width=10)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    resp = client.post(
        "/api/drawings/analyze",
        data={"known_length_m": "40"},
        files={"file": ("plan.png", buf.getvalue(), "image/png")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["confidence"] == "medium"
    assert len(data["contour_points_norm"]) >= 8
    assert len(data["grid_x_norm"]) >= 3
    assert len(data["grid_y_norm"]) >= 2
    sg = data["suggested_geometry"]
    assert sg["length_m"] == 40.0
    assert sg["width_m"] > 10.0
    assert sg["transverse_spans"] >= 1
    assert data["requires_user_confirmation"] is True
