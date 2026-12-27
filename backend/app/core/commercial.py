"""Commercial Engine (Phase 6): supplier comparison, VAT, margin & CSV/XLSX price import."""
import csv
import io
from typing import Any

from app.schemas.building import BuildingConfiguration, CostCalculationResult

# Indicative demo supplier multipliers (explicitly marked as demo!)
SUPPLIERS: list[dict[str, Any]] = [
    {
        "id": "sup-standard",
        "name": "Базовый поставщик (демо)",
        "is_demo": True,
        "lead_time_days": 28,
        "steel_factor": 1.00,
        "panel_factor": 1.00,
        "erection_factor": 1.00,
        "note": "Условный ориентир прайс-листа.",
    },
    {
        "id": "sup-economy",
        "name": "Эконом-Металл (демо)",
        "is_demo": True,
        "lead_time_days": 42,
        "steel_factor": 0.94,
        "panel_factor": 0.96,
        "erection_factor": 1.04,
        "note": "Сниженная цена материалов, увеличенный срок поставки.",
    },
    {
        "id": "sup-express",
        "name": "Экспресс-ПромСтрой (демо)",
        "is_demo": True,
        "lead_time_days": 16,
        "steel_factor": 1.08,
        "panel_factor": 1.05,
        "erection_factor": 0.98,
        "note": "Ускоренная отгрузка со склада и монтаж.",
    },
]


def build_commercial_summary(
    config: BuildingConfiguration,
    cost: CostCalculationResult,
    vat_pct: float = 12.0,
    include_vat: bool = True,
    margin_pct: float = 12.0,
) -> dict[str, Any]:
    subtotal = cost.grand_total
    margin_amount = round(subtotal * (margin_pct / 100.0), 2)
    net_offer = round(subtotal + margin_amount, 2)
    vat_amount = round(net_offer * (vat_pct / 100.0), 2) if include_vat else 0.0
    total_with_vat = round(net_offer + vat_amount, 2)

    steel_sum = sum(i.total for i in cost.items if i.category == "steel")
    panels_sum = sum(i.total for i in cost.items if i.category in ("wall_panels", "roof_panels"))
    erection_sum = sum(i.total for i in cost.items if i.category == "erection")
    other_sum = max(0.0, subtotal - steel_sum - panels_sum - erection_sum)

    comparisons = []
    for sup in SUPPLIERS:
        sup_sub = round(
            steel_sum * sup["steel_factor"]
            + panels_sum * sup["panel_factor"]
            + erection_sum * sup["erection_factor"]
            + other_sum,
            2,
        )
        sup_offer = round(sup_sub * (1.0 + margin_pct / 100.0), 2)
        sup_total = round(sup_offer * (1.0 + vat_pct / 100.0), 2) if include_vat else sup_offer
        comparisons.append({
            "id": sup["id"],
            "name": sup["name"],
            "is_demo": sup["is_demo"],
            "lead_time_days": sup["lead_time_days"],
            "materials_and_works": sup_sub,
            "total_with_vat": sup_total,
            "delta_vs_base": round(sup_total - total_with_vat, 2),
            "note": sup["note"],
        })

    return {
        "currency": cost.currency,
        "is_demo_prices": cost.is_demo_prices,
        "cost_base": subtotal,
        "margin_pct": margin_pct,
        "margin_amount": margin_amount,
        "net_offer_before_vat": net_offer,
        "include_vat": include_vat,
        "vat_pct": vat_pct,
        "vat_amount": vat_amount,
        "total_with_vat": total_with_vat,
        "supplier_comparison": comparisons,
    }


def parse_price_csv(content: bytes) -> dict[str, float]:
    """Parses a simple `key;value` or `key,value` CSV price list into updatable PriceListConfig fields."""
    allowed = {
        "steel_per_ton", "wall_panel_per_m2", "roof_panel_per_m2", "flashing_per_m",
        "fasteners_per_m2", "foundation_per_pier", "gate_each", "door_each",
        "window_each", "fabrication_per_ton", "delivery_flat", "erection_per_m2", "extra_works_flat",
    }
    text = content.decode("utf-8-sig", errors="ignore")
    delim = ";" if ";" in text else ","
    reader = csv.reader(io.StringIO(text), delimiter=delim)
    updates: dict[str, float] = {}
    for row in reader:
        if len(row) < 2:
            continue
        key = row[0].strip()
        if key in allowed:
            try:
                val = float(row[1].strip().replace(" ", "").replace(",", "."))
                if val >= 0:
                    updates[key] = val
            except ValueError:
                continue
    return updates
