"""ORM models for v2.1 Procurement & Cost Intelligence."""

from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class SupplierModel(Base):
    __tablename__ = "suppliers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    contacts: Mapped[str] = mapped_column(Text, default="", nullable=False)
    region: Mapped[str] = mapped_column(String(120), default="Казахстан", nullable=False)
    categories_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    delivery_terms: Mapped[str] = mapped_column(String(300), default="EXW / самовывоз", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    prices: Mapped[list["PriceItemModel"]] = relationship(
        "PriceItemModel", back_populates="supplier", cascade="all, delete-orphan"
    )


class PriceItemModel(Base):
    __tablename__ = "price_items"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    supplier_id: Mapped[str] = mapped_column(String(64), ForeignKey("suppliers.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    product_name: Mapped[str] = mapped_column(String(250), nullable=False)
    category: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    grade: Mapped[str] = mapped_column(String(100), default="", nullable=False)
    unit: Mapped[str] = mapped_column(String(32), nullable=False)
    unit_price: Mapped[str] = mapped_column(String(40), nullable=False)  # Exact Decimal stored as string
    currency: Mapped[str] = mapped_column(String(8), default="KZT", nullable=False)
    vat_included: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    region: Mapped[str] = mapped_column(String(120), default="astana", nullable=False)
    source_type: Mapped[str] = mapped_column(String(40), default="manual", nullable=False)
    source_reference: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    received_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    valid_from: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    valid_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="unverified", nullable=False)

    supplier: Mapped[SupplierModel] = relationship("SupplierModel", back_populates="prices")
    history: Mapped[list["PriceHistoryModel"]] = relationship(
        "PriceHistoryModel",
        back_populates="price_item",
        cascade="all, delete-orphan",
        order_by="PriceHistoryModel.changed_at.desc()",
    )


class PriceHistoryModel(Base):
    __tablename__ = "price_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    price_item_id: Mapped[str] = mapped_column(String(64), ForeignKey("price_items.id", ondelete="CASCADE"), index=True)
    old_price: Mapped[str] = mapped_column(String(40), nullable=False)
    new_price: Mapped[str] = mapped_column(String(40), nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    note: Mapped[str] = mapped_column(String(300), default="", nullable=False)

    price_item: Mapped[PriceItemModel] = relationship("PriceItemModel", back_populates="history")


class ExchangeRateModel(Base):
    __tablename__ = "exchange_rates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    base_currency: Mapped[str] = mapped_column(String(8), default="KZT", index=True, nullable=False)
    target_currency: Mapped[str] = mapped_column(String(8), index=True, nullable=False)
    rate: Mapped[str] = mapped_column(String(40), nullable=False)  # Exact Decimal as string (1 target = rate KZT)
    source: Mapped[str] = mapped_column(String(160), nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    is_manual: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    note: Mapped[str] = mapped_column(String(300), default="", nullable=False)


class EstimateSnapshotModel(Base):
    __tablename__ = "estimate_snapshots"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    project_name: Mapped[str] = mapped_column(String(200), nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False)
    grand_total: Mapped[str] = mapped_column(String(40), nullable=False)
    prices_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    rates_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    note: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
