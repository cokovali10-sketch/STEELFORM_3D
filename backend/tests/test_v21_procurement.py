"""Tests for v2.1 Real Procurement & Cost Intelligence."""

import io
import zipfile
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.database import init_db
from app.main import app
from app.models.procurement import PriceItemModel
from app.services.procurement import compute_freshness

init_db()
client = TestClient(app)


def _make_sample_xlsx(rows: list[list[str]]) -> bytes:
    """Builds a minimal valid OpenXML .xlsx workbook in memory for testing."""
    row_xml = []
    for r_i, row in enumerate(rows, start=1):
        cells = []
        for c_i, val in enumerate(row):
            col = chr(65 + c_i)
            cells.append(f'<c r="{col}{r_i}" t="inlineStr"><is><t>{val}</t></is></c>')
        row_xml.append(f'<row r="{r_i}">{"".join(cells)}</row>')
    sheet = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData>{"".join(row_xml)}</sheetData></worksheet>'
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            "</Types>",
        )
        zf.writestr("xl/worksheets/sheet1.xml", sheet)
    return buf.getvalue()


def test_freshness_classification():
    now = datetime.now(UTC)
    assert compute_freshness(PriceItemModel(received_at=None, verification_status="verified"), now)["status"] == "unknown_date"
    assert compute_freshness(PriceItemModel(received_at=now, valid_until=now - timedelta(days=1), verification_status="verified"), now)["status"] == "expired"
    assert compute_freshness(PriceItemModel(received_at=now, valid_until=now + timedelta(days=3), verification_status="verified"), now)["status"] == "expiring_soon"
    assert compute_freshness(PriceItemModel(received_at=now, valid_until=now + timedelta(days=30), verification_status="unverified"), now)["status"] == "unverified"
    assert compute_freshness(PriceItemModel(received_at=now, valid_until=now + timedelta(days=30), verification_status="verified"), now)["status"] == "fresh"


def test_supplier_price_history_and_immutable_snapshot():
    sup = client.post("/api/procurement/suppliers", json={"name": "Test Steel Co", "region": "astana", "delivery_terms": "DDP Астана"}).json()
    sid = sup["id"]
    fixed_received = "2026-10-01T09:00:00+00:00"

    p1 = client.post("/api/procurement/prices", json={
        "supplier_id": sid,
        "product_id": "HEA240-S275",
        "product_name": "Двутавр HEA 240",
        "unit": "т",
        "unit_price": 650000,
        "currency": "KZT",
        "received_at": fixed_received,
        "verification_status": "verified",
    }).json()
    assert p1["action"] == "created"
    pid = p1["item"]["id"]
    assert p1["item"]["received_at"].startswith("2026-10-01")

    # Duplicate without overwrite must NOT mutate price
    dup = client.post("/api/procurement/prices", json={
        "supplier_id": sid,
        "product_id": "HEA240-S275",
        "product_name": "Двутавр HEA 240",
        "unit": "т",
        "unit_price": 999999,
        "overwrite_existing": False,
    }).json()
    assert dup["action"] == "skipped_duplicate"
    assert dup["item"]["unit_price"] == 650000.0

    # Freeze immutable estimate snapshot
    snap = client.post("/api/procurement/snapshots", json={
        "project_name": "Snapshot Test",
        "currency": "KZT",
        "grand_total": 50000000.0,
        "prices": [p1["item"]],
    }).json()
    assert snap["grand_total"] == 50000000.0

    # Update price with overwrite -> creates history, preserves old snapshot
    upd = client.post("/api/procurement/prices", json={
        "supplier_id": sid,
        "product_id": "HEA240-S275",
        "product_name": "Двутавр HEA 240",
        "unit": "т",
        "unit_price": 710000,
        "overwrite_existing": True,
        "note": "Рост цены",
    }).json()
    assert upd["action"] == "updated"
    assert upd["item"]["received_at"].startswith("2026-10-01")  # received_at NOT overwritten!

    hist = client.get(f"/api/procurement/prices/{pid}/history").json()["history"]
    assert len(hist) == 1
    assert hist[0]["old_price"] == 650000.0
    assert hist[0]["new_price"] == 710000.0

    # Snapshot remains unchanged
    snaps = client.get("/api/procurement/snapshots").json()["snapshots"]
    assert any(s["id"] == snap["id"] and s["grand_total"] == 50000000.0 for s in snaps)

    # Cleanup
    assert client.delete(f"/api/procurement/suppliers/{sid}").status_code == 200


def test_xlsx_and_csv_import_preview_duplicates_and_errors():
    sup = client.post("/api/procurement/suppliers", json={"name": "Import Supplier"}).json()
    sid = sup["id"]

    xlsx_bytes = _make_sample_xlsx([
        ["product_id", "product_name", "category", "unit", "unit_price", "currency"],
        ["IPE300", "Двутавр IPE 300", "Металлопрокат", "т", "690000", "KZT"],
        ["BAD-1", "Битая строка", "Металлопрокат", "т", "not_a_number", "KZT"],
        ["", "", "", "", "", ""],
    ])
    prev = client.post(
        "/api/procurement/import/preview",
        data={"supplier_id": sid, "default_currency": "KZT"},
        files={"file": ("price.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    ).json()
    assert prev["total_parsed"] == 1
    assert len(prev["errors"]) == 1
    assert prev["requires_confirmation"] is True

    # Commit previewed rows
    commit = client.post("/api/procurement/import/commit", json={
        "supplier_id": sid,
        "rows": prev["rows"],
        "overwrite_existing": False,
    }).json()
    assert commit["created"] == 1

    # Re-preview detects duplicate
    prev2 = client.post(
        "/api/procurement/import/preview",
        data={"supplier_id": sid},
        files={"file": ("price.csv", "product_id;product_name;unit_price\nIPE300;Двутавр IPE 300;705000\n".encode(), "text/csv")},
    ).json()
    assert "IPE300" in prev2["duplicates"]

    client.delete(f"/api/procurement/suppliers/{sid}")


def test_manual_exchange_rate_and_supplier_comparison():
    client.post("/api/procurement/rates/manual", json={"target_currency": "USD", "rate": 500.0, "note": "Test rate"})
    rates = client.get("/api/procurement/rates").json()
    assert rates["rates"]["USD"]["rate"] == 500.0
    assert rates["rates"]["USD"]["is_manual"] is True

    s1 = client.post("/api/procurement/suppliers", json={"name": "Sup KZT"}).json()
    s2 = client.post("/api/procurement/suppliers", json={"name": "Sup USD"}).json()
    client.post("/api/procurement/prices", json={
        "supplier_id": s1["id"], "product_id": "CMP-01", "product_name": "Panel PIR", "unit": "м²", "unit_price": 15000, "currency": "KZT",
    })
    client.post("/api/procurement/prices", json={
        "supplier_id": s2["id"], "product_id": "CMP-01", "product_name": "Panel PIR", "unit": "м²", "unit_price": 28, "currency": "USD",
    })
    cmp = client.get("/api/procurement/compare?product_id=CMP-01").json()["offers"]
    assert len(cmp) == 2
    # 28 USD * 500 = 14000 KZT < 15000 KZT
    assert cmp[0]["price_kzt_equivalent"] == 14000.0
    assert cmp[1]["price_kzt_equivalent"] == 15000.0

    client.delete(f"/api/procurement/suppliers/{s1['id']}")
    client.delete(f"/api/procurement/suppliers/{s2['id']}")
