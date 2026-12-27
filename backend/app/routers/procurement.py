"""REST API endpoints for v2.1 Procurement & Cost Intelligence."""

import json
import os
import uuid
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.procurement import (
    EstimateSnapshotModel,
    ExchangeRateModel,
    PriceHistoryModel,
    PriceItemModel,
    SupplierModel,
)
from app.services import procurement as svc

router = APIRouter(prefix="/api/procurement", tags=["procurement"])

MAX_IMPORT_BYTES = 10 * 1024 * 1024  # 10 MB


class SupplierCreateReq(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    contacts: str = Field(default="", max_length=500)
    region: str = Field(default="Казахстан", max_length=120)
    categories: list[str] = Field(default_factory=list)
    delivery_terms: str = Field(default="EXW / самовывоз", max_length=300)
    is_active: bool = True


class PriceCreateReq(BaseModel):
    supplier_id: str
    product_id: str = Field(..., min_length=1, max_length=80)
    product_name: str = Field(..., min_length=1, max_length=250)
    category: str = Field(default="Металлопрокат", max_length=100)
    grade: str = Field(default="", max_length=100)
    unit: str = Field(default="т", max_length=32)
    unit_price: float = Field(..., gt=0)
    currency: str = Field(default="KZT", max_length=8)
    vat_included: bool = True
    region: str = Field(default="astana", max_length=120)
    source_type: str = Field(default="manual", max_length=40)
    source_reference: str = Field(default="", max_length=300)
    received_at: str | None = None
    valid_from: str | None = None
    valid_until: str | None = None
    verification_status: str = Field(default="unverified", max_length=32)
    overwrite_existing: bool = False
    note: str = Field(default="", max_length=300)


class ImportCommitReq(BaseModel):
    supplier_id: str
    rows: list[dict[str, Any]]
    overwrite_existing: bool = False
    source_reference: str = Field(default="XLSX/CSV import", max_length=300)


class ManualRateReq(BaseModel):
    target_currency: str = Field(..., pattern="^(RUB|USD|EUR)$")
    rate: float = Field(..., gt=0)
    note: str = Field(default="Ручной ввод курса", max_length=300)


class SnapshotCreateReq(BaseModel):
    project_name: str = Field(..., min_length=1, max_length=200)
    currency: str = Field(default="KZT", max_length=8)
    grand_total: float = Field(..., ge=0)
    prices: list[dict[str, Any]] = Field(default_factory=list)
    rates: dict[str, Any] = Field(default_factory=dict)
    note: str = Field(default="", max_length=300)


# --- Suppliers ---
@router.get("/suppliers")
def list_suppliers(db: Session = Depends(get_db)):
    rows = db.query(SupplierModel).order_by(SupplierModel.name.asc()).all()
    return {"suppliers": [svc.supplier_to_dict(s) for s in rows]}


@router.post("/suppliers")
def create_supplier(req: SupplierCreateReq, db: Session = Depends(get_db)):
    sup = SupplierModel(
        id=f"sup-{uuid.uuid4().hex[:10]}",
        name=req.name,
        contacts=req.contacts,
        region=req.region,
        categories_json=json.dumps(req.categories, ensure_ascii=False),
        delivery_terms=req.delivery_terms,
        is_active=req.is_active,
    )
    db.add(sup)
    db.commit()
    db.refresh(sup)
    return svc.supplier_to_dict(sup)


@router.delete("/suppliers/{supplier_id}")
def delete_supplier(supplier_id: str, db: Session = Depends(get_db)):
    sup = db.query(SupplierModel).filter(SupplierModel.id == supplier_id).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Поставщик не найден")
    db.delete(sup)
    db.commit()
    return {"deleted": True, "id": supplier_id}


# --- Prices & History ---
@router.get("/prices")
def list_prices(
    category: str | None = None,
    supplier_id: str | None = None,
    search: str | None = None,
    freshness: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(PriceItemModel)
    if category:
        q = q.filter(PriceItemModel.category == category)
    if supplier_id:
        q = q.filter(PriceItemModel.supplier_id == supplier_id)
    rows = [svc.price_to_dict(p) for p in q.order_by(PriceItemModel.updated_at.desc()).all()]
    if search:
        s = search.lower()
        rows = [r for r in rows if s in r["product_name"].lower() or s in r["product_id"].lower() or s in r["supplier_name"].lower()]
    if freshness:
        rows = [r for r in rows if r["freshness"]["status"] == freshness]
    return {"prices": rows}


@router.post("/prices")
def upsert_price(req: PriceCreateReq, db: Session = Depends(get_db)):
    sup = db.query(SupplierModel).filter(SupplierModel.id == req.supplier_id).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Поставщик не найден")
    item, action = svc.upsert_price_item(db, req.model_dump(), overwrite_existing=req.overwrite_existing)
    return {"action": action, "item": svc.price_to_dict(item)}


@router.get("/prices/{price_id}/history")
def get_price_history(price_id: str, db: Session = Depends(get_db)):
    rows = (
        db.query(PriceHistoryModel)
        .filter(PriceHistoryModel.price_item_id == price_id)
        .order_by(PriceHistoryModel.changed_at.desc())
        .all()
    )
    return {
        "history": [
            {
                "old_price": float(Decimal(r.old_price)),
                "new_price": float(Decimal(r.new_price)),
                "currency": r.currency,
                "changed_at": r.changed_at.isoformat(),
                "note": r.note,
            }
            for r in rows
        ]
    }


@router.get("/compare")
def compare_offers(product_id: str, db: Session = Depends(get_db)):
    items = (
        db.query(PriceItemModel)
        .filter(PriceItemModel.product_id == product_id)
        .all()
    )
    latest_rates = svc.get_latest_rates(db)["rates"]
    offers = []
    for p in items:
        d = svc.price_to_dict(p)
        d["delivery_terms"] = p.supplier.delivery_terms if p.supplier else ""
        # Convert to KZT ONLY if an explicit rate is stored
        if p.currency == "KZT":
            d["price_kzt_equivalent"] = d["unit_price"]
            d["conversion_note"] = "Базовая валюта KZT"
        elif latest_rates.get(p.currency):
            rate_val = Decimal(str(latest_rates[p.currency]["rate_exact"]))
            eq = (Decimal(p.unit_price) * rate_val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            d["price_kzt_equivalent"] = float(eq)
            d["conversion_note"] = f"Курс {latest_rates[p.currency]['rate_exact']} ({latest_rates[p.currency]['source']})"
        else:
            d["price_kzt_equivalent"] = None
            d["conversion_note"] = f"Курс {p.currency}→KZT отсутствует (скрытая конвертация запрещена)"
        offers.append(d)
    offers.sort(key=lambda x: (x["price_kzt_equivalent"] is None, x["price_kzt_equivalent"] or 0))
    return {"product_id": product_id, "offers": offers}


# --- XLSX / CSV Import ---
@router.post("/import/preview")
async def import_preview(
    file: UploadFile = File(...),
    supplier_id: str = Form(...),
    default_currency: str = Form(default="KZT"),
    db: Session = Depends(get_db),
):
    safe_name = os.path.basename(file.filename or "prices.csv")
    ext = os.path.splitext(safe_name.lower())[1]
    if ext not in (".csv", ".xlsx"):
        raise HTTPException(status_code=400, detail="Поддерживаются только файлы .csv и .xlsx")
    content = await file.read(MAX_IMPORT_BYTES + 1)
    if len(content) > MAX_IMPORT_BYTES:
        raise HTTPException(status_code=413, detail="Размер файла превышает лимит 10 МБ.")
    return svc.preview_procurement_file(db, safe_name, content, supplier_id, default_currency)


@router.post("/import/commit")
def import_commit(req: ImportCommitReq, db: Session = Depends(get_db)):
    sup = db.query(SupplierModel).filter(SupplierModel.id == req.supplier_id).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Поставщик не найден")
    created = 0
    updated = 0
    skipped = 0
    for row in req.rows:
        payload = {
            **row,
            "supplier_id": req.supplier_id,
            "source_type": "import",
            "source_reference": req.source_reference,
        }
        _, action = svc.upsert_price_item(db, payload, overwrite_existing=req.overwrite_existing)
        if action == "created":
            created += 1
        elif action == "updated":
            updated += 1
        else:
            skipped += 1
    return {"created": created, "updated": updated, "skipped_duplicates": skipped}


# --- Exchange Rates ---
@router.get("/rates")
def list_rates(db: Session = Depends(get_db)):
    history = (
        db.query(ExchangeRateModel)
        .order_by(ExchangeRateModel.fetched_at.desc())
        .limit(30)
        .all()
    )
    return {
        **svc.get_latest_rates(db),
        "history": [
            {
                "id": r.id,
                "target_currency": r.target_currency,
                "rate": float(Decimal(r.rate)),
                "source": r.source,
                "fetched_at": r.fetched_at.isoformat(),
                "is_manual": r.is_manual,
                "note": r.note,
            }
            for r in history
        ],
    }


@router.post("/rates/refresh")
def refresh_rates(db: Session = Depends(get_db)):
    return svc.refresh_rates_from_nbk(db)


@router.post("/rates/manual")
def set_manual_rate(req: ManualRateReq, db: Session = Depends(get_db)):
    row = ExchangeRateModel(
        base_currency="KZT",
        target_currency=req.target_currency,
        rate=str(Decimal(str(req.rate)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)),
        source="Ручной ввод пользователя",
        is_manual=True,
        note=req.note,
    )
    db.add(row)
    db.commit()
    return svc.get_latest_rates(db)


# --- Immutable Estimate Snapshots ---
@router.get("/snapshots")
def list_snapshots(db: Session = Depends(get_db)):
    rows = db.query(EstimateSnapshotModel).order_by(EstimateSnapshotModel.created_at.desc()).limit(50).all()
    return {
        "snapshots": [
            {
                "id": r.id,
                "project_name": r.project_name,
                "currency": r.currency,
                "grand_total": float(Decimal(r.grand_total)),
                "note": r.note,
                "created_at": r.created_at.isoformat(),
                "prices_count": len(json.loads(r.prices_json or "[]")),
            }
            for r in rows
        ]
    }


@router.post("/snapshots")
def create_snapshot(req: SnapshotCreateReq, db: Session = Depends(get_db)):
    return svc.save_estimate_snapshot(
        db, req.project_name, req.currency, req.grand_total, req.prices, req.rates, req.note
    )
