"""Procurement & Cost Intelligence services (v2.1).

Handles:
- Price freshness classification (fresh / expiring_soon / expired / unknown_date / unverified)
- XLSX & CSV import preview with duplicate/error detection (stdlib zipfile XML for XLSX)
- Currency intelligence with real NBK/open API fetch + DB caching + manual override
- Supplier offer comparison & immutable estimate snapshots
"""

import csv
import io
import json
import urllib.request
import uuid
import xml.etree.ElementTree as ET
import zipfile
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from sqlalchemy.orm import Session

from app.models.procurement import (
    EstimateSnapshotModel,
    ExchangeRateModel,
    PriceHistoryModel,
    PriceItemModel,
    SupplierModel,
)


def parse_iso_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    s = value.strip()
    if not s:
        return None
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=UTC)
    except ValueError:
        return None


def compute_freshness(
    item: PriceItemModel,
    now: datetime | None = None,
    expiring_soon_days: int = 7,
) -> dict[str, Any]:
    """Computes freshness status WITHOUT mutating received_at."""
    ref = now or datetime.now(UTC)
    if item.received_at is None:
        return {"status": "unknown_date", "label": "Неизвестная дата", "days_left": None}

    if item.valid_until is not None:
        vu = item.valid_until if item.valid_until.tzinfo else item.valid_until.replace(tzinfo=UTC)
        delta_days = (vu - ref).days
        if delta_days < 0:
            return {"status": "expired", "label": "Просроченная", "days_left": delta_days}
        if delta_days <= expiring_soon_days:
            return {"status": "expiring_soon", "label": "Скоро истекает", "days_left": delta_days}

    if item.verification_status != "verified":
        return {"status": "unverified", "label": "Непроверенная", "days_left": None}

    return {"status": "fresh", "label": "Актуальная", "days_left": None}


def supplier_to_dict(s: SupplierModel) -> dict[str, Any]:
    last_offer = None
    if s.prices:
        dates = [p.received_at for p in s.prices if p.received_at is not None]
        if dates:
            last_offer = max(dates).isoformat()
    return {
        "id": s.id,
        "name": s.name,
        "contacts": s.contacts,
        "region": s.region,
        "categories": json.loads(s.categories_json or "[]"),
        "delivery_terms": s.delivery_terms,
        "is_active": s.is_active,
        "price_count": len(s.prices),
        "last_offer_at": last_offer,
        "created_at": s.created_at.isoformat(),
        "updated_at": s.updated_at.isoformat(),
    }


def price_to_dict(p: PriceItemModel) -> dict[str, Any]:
    return {
        "id": p.id,
        "supplier_id": p.supplier_id,
        "supplier_name": p.supplier.name if p.supplier else "",
        "product_id": p.product_id,
        "product_name": p.product_name,
        "category": p.category,
        "grade": p.grade,
        "unit": p.unit,
        "unit_price": float(Decimal(p.unit_price)),
        "unit_price_exact": p.unit_price,
        "currency": p.currency,
        "vat_included": p.vat_included,
        "region": p.region,
        "source_type": p.source_type,
        "source_reference": p.source_reference,
        "received_at": p.received_at.isoformat() if p.received_at else None,
        "valid_from": p.valid_from.isoformat() if p.valid_from else None,
        "valid_until": p.valid_until.isoformat() if p.valid_until else None,
        "updated_at": p.updated_at.isoformat(),
        "verification_status": p.verification_status,
        "freshness": compute_freshness(p),
    }


def _read_xlsx_rows(content: bytes) -> list[list[str]]:
    """Lightweight stdlib OpenXML XLSX reader (sheet1 + sharedStrings)."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(io.BytesIO(content)) as zf:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", ns):
                texts = [t.text or "" for t in si.findall(".//m:t", ns)]
                shared.append("".join(texts))

        sheet_name = "xl/worksheets/sheet1.xml"
        if sheet_name not in zf.namelist():
            sheets = sorted(n for n in zf.namelist() if n.startswith("xl/worksheets/sheet") and n.endswith(".xml"))
            if not sheets:
                return []
            sheet_name = sheets[0]

        sroot = ET.fromstring(zf.read(sheet_name))
        rows: list[list[str]] = []
        for row_el in sroot.findall(".//m:sheetData/m:row", ns):
            vals: list[str] = []
            for c_el in row_el.findall("m:c", ns):
                ctype = c_el.attrib.get("t", "")
                if ctype == "s":
                    v_el = c_el.find("m:v", ns)
                    idx = int(v_el.text) if (v_el is not None and v_el.text is not None) else -1
                    vals.append(shared[idx] if 0 <= idx < len(shared) else "")
                elif ctype == "inlineStr":
                    t_el = c_el.find(".//m:t", ns)
                    vals.append(t_el.text or "" if t_el is not None else "")
                else:
                    v_el = c_el.find("m:v", ns)
                    vals.append(v_el.text or "" if v_el is not None else "")
            rows.append(vals)
        return rows


def preview_procurement_file(
    db: Session,
    filename: str,
    content: bytes,
    supplier_id: str,
    default_currency: str = "KZT",
) -> dict[str, Any]:
    """Parses CSV or XLSX and returns preview, column mapping suggestions, duplicates & errors."""
    lower = filename.lower()
    if lower.endswith(".xlsx"):
        raw_rows = _read_xlsx_rows(content)
    else:
        text = content.decode("utf-8-sig", errors="ignore")
        delim = ";" if ";" in text else ","
        raw_rows = list(csv.reader(io.StringIO(text), delimiter=delim))

    non_empty = [r for r in raw_rows if any(c.strip() for c in r)]
    if len(non_empty) < 2:
        return {"columns": [], "rows": [], "errors": ["Файл пуст или не содержит строк данных."], "duplicates": []}

    headers = [h.strip() for h in non_empty[0]]
    existing_keys = {
        (p.supplier_id, p.product_id.lower())
        for p in db.query(PriceItemModel).filter(PriceItemModel.supplier_id == supplier_id).all()
    }

    parsed_rows: list[dict[str, Any]] = []
    errors: list[str] = []
    duplicates: list[str] = []

    def col_idx(*names: str) -> int:
        hl = [h.lower() for h in headers]
        for n in names:
            for i, h in enumerate(hl):
                if n in h:
                    return i
        return -1

    i_pid = col_idx("product_id", "артикул", "код", "sku")
    i_name = col_idx("product_name", "наименование", "товар", "name")
    i_cat = col_idx("category", "категория")
    i_unit = col_idx("unit", "ед")
    i_price = col_idx("unit_price", "цена", "price")
    i_cur = col_idx("currency", "валюта")
    i_date = col_idx("received_at", "дата", "date")
    i_valid = col_idx("valid_until", "действ", "until")

    for r_num, row in enumerate(non_empty[1:], start=2):
        def get_cell(idx: int) -> str:
            return row[idx].strip() if (0 <= idx < len(row)) else ""

        pid = get_cell(i_pid) or f"ROW-{r_num}"
        name = get_cell(i_name)
        price_str = get_cell(i_price).replace(" ", "").replace(",", ".")
        if not name and not price_str:
            continue
        if not price_str:
            errors.append(f"Строка {r_num}: пустая цена для «{name or pid}».")
            continue
        try:
            dec_price = Decimal(price_str)
            if dec_price <= 0:
                errors.append(f"Строка {r_num}: цена должна быть > 0 ({price_str}).")
                continue
        except InvalidOperation:
            errors.append(f"Строка {r_num}: некорректное число цены ({price_str}).")
            continue

        is_dup = (supplier_id, pid.lower()) in existing_keys
        if is_dup:
            duplicates.append(pid)

        parsed_rows.append({
            "product_id": pid,
            "product_name": name or pid,
            "category": get_cell(i_cat) or "Металлопрокат",
            "unit": get_cell(i_unit) or "т",
            "unit_price": str(dec_price.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
            "currency": (get_cell(i_cur) or default_currency).upper(),
            "received_at": get_cell(i_date) or None,
            "valid_until": get_cell(i_valid) or None,
            "is_duplicate": is_dup,
        })

    return {
        "filename": filename,
        "columns": headers,
        "total_parsed": len(parsed_rows),
        "rows": parsed_rows,
        "duplicates": duplicates,
        "errors": errors,
        "requires_confirmation": True,
    }


def upsert_price_item(
    db: Session,
    payload: dict[str, Any],
    overwrite_existing: bool = False,
) -> tuple[PriceItemModel, str]:
    """Creates or updates a price item, writing PriceHistoryModel on price change."""
    existing = (
        db.query(PriceItemModel)
        .filter(
            PriceItemModel.supplier_id == payload["supplier_id"],
            PriceItemModel.product_id == payload["product_id"],
        )
        .first()
    )
    new_price_dec = str(Decimal(str(payload["unit_price"])).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

    if existing:
        if not overwrite_existing:
            return existing, "skipped_duplicate"
        if existing.unit_price != new_price_dec:
            db.add(PriceHistoryModel(
                price_item_id=existing.id,
                old_price=existing.unit_price,
                new_price=new_price_dec,
                currency=payload.get("currency", existing.currency),
                note=payload.get("note", "Обновление цены"),
            ))
        existing.unit_price = new_price_dec
        existing.product_name = payload.get("product_name", existing.product_name)
        existing.category = payload.get("category", existing.category)
        existing.unit = payload.get("unit", existing.unit)
        existing.currency = payload.get("currency", existing.currency)
        if payload.get("received_at"):
            existing.received_at = parse_iso_dt(payload["received_at"])
        if payload.get("valid_until"):
            existing.valid_until = parse_iso_dt(payload["valid_until"])
        if payload.get("verification_status"):
            existing.verification_status = payload["verification_status"]
        db.commit()
        db.refresh(existing)
        return existing, "updated"

    item = PriceItemModel(
        id=f"prc-{uuid.uuid4().hex[:10]}",
        supplier_id=payload["supplier_id"],
        product_id=payload["product_id"],
        product_name=payload["product_name"],
        category=payload.get("category", "Металлопрокат"),
        grade=payload.get("grade", ""),
        unit=payload.get("unit", "т"),
        unit_price=new_price_dec,
        currency=payload.get("currency", "KZT"),
        vat_included=bool(payload.get("vat_included", True)),
        region=payload.get("region", "astana"),
        source_type=payload.get("source_type", "import"),
        source_reference=payload.get("source_reference", ""),
        received_at=parse_iso_dt(payload.get("received_at")),
        valid_from=parse_iso_dt(payload.get("valid_from")),
        valid_until=parse_iso_dt(payload.get("valid_until")),
        verification_status=payload.get("verification_status", "unverified"),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item, "created"


def get_latest_rates(db: Session) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for cur in ("RUB", "USD", "EUR"):
        row = (
            db.query(ExchangeRateModel)
            .filter(ExchangeRateModel.base_currency == "KZT", ExchangeRateModel.target_currency == cur)
            .order_by(ExchangeRateModel.fetched_at.desc())
            .first()
        )
        if row:
            out[cur] = {
                "rate": float(Decimal(row.rate)),
                "rate_exact": row.rate,
                "source": row.source,
                "fetched_at": row.fetched_at.isoformat(),
                "is_manual": row.is_manual,
            }
        else:
            out[cur] = None
    return {"base_currency": "KZT", "rates": out}


def refresh_rates_from_nbk(db: Session) -> dict[str, Any]:
    """Attempts real fetch from National Bank of Kazakhstan RSS/XML; falls back cleanly to DB cache."""
    url = "https://nationalbank.kz/rss/rates_all.xml"
    fetched: dict[str, Decimal] = {}
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "STEELFORM-3D/2.1"})
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        for item in root.findall(".//item"):
            code = (item.findtext("title") or "").strip().upper()
            desc = (item.findtext("description") or "").strip().replace(",", ".")
            if code in ("RUB", "USD", "EUR") and desc:
                try:
                    fetched[code] = Decimal(desc)
                except InvalidOperation:
                    continue
        if fetched:
            for code, rate_dec in fetched.items():
                db.add(ExchangeRateModel(
                    base_currency="KZT",
                    target_currency=code,
                    rate=str(rate_dec.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)),
                    source="National Bank of Kazakhstan (nationalbank.kz)",
                    is_manual=False,
                ))
            db.commit()
            return {"status": "ok", "source": "nationalbank.kz", "updated": list(fetched.keys()), **get_latest_rates(db)}
    except Exception as exc:
        return {
            "status": "offline_cached",
            "warning": f"API курсов недоступен ({exc}). Используются последние сохранённые или ручные курсы; фиктивные значения НЕ подставляются.",
            **get_latest_rates(db),
        }
    return {
        "status": "empty_response",
        "warning": "Источник не вернул курсы валют.",
        **get_latest_rates(db),
    }


def save_estimate_snapshot(
    db: Session,
    project_name: str,
    currency: str,
    grand_total: str | float,
    prices: list[dict[str, Any]],
    rates: dict[str, Any],
    note: str = "",
) -> dict[str, Any]:
    snap = EstimateSnapshotModel(
        id=f"snp-{uuid.uuid4().hex[:10]}",
        project_name=project_name,
        currency=currency,
        grand_total=str(Decimal(str(grand_total)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        prices_json=json.dumps(prices, ensure_ascii=False),
        rates_json=json.dumps(rates, ensure_ascii=False),
        note=note,
    )
    db.add(snap)
    db.commit()
    db.refresh(snap)
    return {
        "id": snap.id,
        "project_name": snap.project_name,
        "currency": snap.currency,
        "grand_total": float(Decimal(snap.grand_total)),
        "prices": json.loads(snap.prices_json),
        "rates": json.loads(snap.rates_json),
        "note": snap.note,
        "created_at": snap.created_at.isoformat(),
    }
