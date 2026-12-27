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


def test_transparent_rgba_png_and_noisy_gradient_photo():
    # 1. Transparent RGBA PNG (previously collapsed to black!)
    rgba = Image.new("RGBA", (400, 220), (0, 0, 0, 0))
    d1 = ImageDraw.Draw(rgba)
    d1.rectangle([30, 30, 370, 190], outline=(10, 10, 10, 255), width=6)
    buf1 = io.BytesIO()
    rgba.save(buf1, format="PNG")
    r1 = client.post("/api/drawings/analyze", data={"known_length_m": "30"}, files={"file": ("trans.png", buf1.getvalue(), "image/png")})
    assert r1.status_code == 200
    assert r1.json()["confidence"] == "medium"
    assert len(r1.json()["contour_points_norm"]) >= 8

    # 2. Simulated phone JPEG photo with shadow gradient across background
    photo = Image.new("RGB", (640, 360), (220, 220, 215))
    d2 = ImageDraw.Draw(photo)
    for x in range(640):
        shade = int(235 - (x / 640) * 65)
        d2.line([(x, 0), (x, 360)], fill=(shade, shade, shade - 4))
    d2.rectangle([80, 60, 560, 300], outline=(35, 35, 35), width=7)
    d2.line([(320, 60), (320, 300)], fill=(35, 35, 35), width=5)
    buf2 = io.BytesIO()
    photo.save(buf2, format="JPEG", quality=85)
    r2 = client.post("/api/drawings/analyze", data={"known_length_m": "36"}, files={"file": ("phone.jpg", buf2.getvalue(), "image/jpeg")})
    assert r2.status_code == 200
    assert r2.json()["confidence"] == "medium"
    assert len(r2.json()["grid_x_norm"]) >= 2
