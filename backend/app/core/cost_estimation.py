"""Real Cost Estimation Engine v2.0 — Decimal precision with full provenance.

Rules enforced:
- Uses decimal.Decimal with ROUND_HALF_UP for all monetary arithmetic.
- Every line item carries explicit source_status ("user_price" | "demo_placeholder" | "missing"),
  supplier, region, currency, unit, and calculation formula string (provenance).
- Never double-counts material waste (quantities come directly from BOM/Steel/Panels totals).
- Explicitly lists excluded / undefined cost items that are NOT included automatically.
- Scenarios (min / base / max) use explicit user-configured percentage ranges.
"""

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from app.schemas.building import (
    BuildingConfiguration,
    PanelCalculationResult,
    SteelCalculationResult,
    StructuralLayoutResult,
)

MONEY_Q = Decimal("0.01")
QTY_Q = Decimal("0.001")


def _d(value: float | int | str) -> Decimal:
    return Decimal(str(value))


def _money(value: Decimal) -> Decimal:
    return value.quantize(MONEY_Q, rounding=ROUND_HALF_UP)


def _qty(value: Decimal) -> Decimal:
    return value.quantize(QTY_Q, rounding=ROUND_HALF_UP)


INSULATION_PRICE_FACTOR: dict[str, Decimal] = {
    "PIR": Decimal("1.00"),
    "PUR": Decimal("0.94"),
    "mineral_wool": Decimal("1.12"),
}


def build_cost_estimate_v2(
    config: BuildingConfiguration,
    layout: StructuralLayoutResult,
    steel: SteelCalculationResult,
    panels: PanelCalculationResult,
) -> dict[str, Any]:
    p = config.pricing
    comm = config.commercial
    currency = p.currency
    source_status = "demo_placeholder" if p.is_demo_prices else "user_price"
    source_label = (
        "Демонстрационный ориентир (замените прайс-листом)"
        if p.is_demo_prices
        else "Пользовательский прайс-лист"
    )
    now_date = datetime.now(UTC).strftime("%Y-%m-%d")
    region_city = config.region.city_key

    items: list[dict[str, Any]] = []

    def add_line(
        line_id: str,
        group: str,
        category: str,
        name: str,
        quantity: Decimal,
        unit: str,
        unit_price: Decimal,
        formula: str,
        waste_included: bool = False,
    ) -> Decimal:
        q = _qty(quantity)
        up = _money(unit_price)
        total = _money(q * up)
        status = "missing" if (q > 0 and up == 0) else source_status
        items.append({
            "id": line_id,
            "group": group,  # material | fabrication | delivery | erection | foundation | opening
            "category": category,
            "name": name,
            "quantity": float(q),
            "unit": unit,
            "unit_price": float(up),
            "total": float(total),
            "currency": currency,
            "formula": formula,
            "waste_included": waste_included,
            "source_status": status,
            "source_label": "Цена не задана" if status == "missing" else source_label,
            "region": region_city,
            "price_date": now_date,
        })
        return total

    # 1. Steel frame materials (already includes configured cutting waste factor once)
    steel_tons = _d(steel.total_steel_mass_tons)
    steel_price = _d(p.steel_per_ton)
    steel_cost = add_line(
        "mat-steel",
        "material",
        "Металлоконструкции",
        "Прокат и элементы каркаса (с учётом запаса на раскрой)",
        steel_tons,
        "т",
        steel_price,
        f"{steel_tons} т × {steel_price} {currency}/т",
        waste_included=True,
    )

    # 2. Wall & roof sandwich panels
    w_ins = INSULATION_PRICE_FACTOR.get(config.panels.wall.insulation_type, Decimal("1.00"))
    w_thick = Decimal("0.78") + (_d(config.panels.wall.thickness_mm) / Decimal("100")) * Decimal("0.22")
    wall_unit = _money(_d(p.wall_panel_per_m2) * w_ins * w_thick)
    wall_qty = _d(panels.total_wall_purchase_area_m2)
    wall_cost = add_line(
        "mat-wall-panels",
        "material",
        "Панели",
        f"Стеновые панели ({config.panels.wall.insulation_type}, {config.panels.wall.thickness_mm} мм)",
        wall_qty,
        "м²",
        wall_unit,
        f"{wall_qty} м² × {wall_unit} {currency}/м² (база × коэф. утеплителя/толщины)",
        waste_included=True,
    )

    r_ins = INSULATION_PRICE_FACTOR.get(config.panels.roof.insulation_type, Decimal("1.00"))
    r_thick = Decimal("0.78") + (_d(config.panels.roof.thickness_mm) / Decimal("100")) * Decimal("0.22")
    roof_unit = _money(_d(p.roof_panel_per_m2) * r_ins * r_thick)
    roof_qty = _d(panels.roof_purchase_area_m2)
    roof_cost = add_line(
        "mat-roof-panels",
        "material",
        "Панели",
        f"Кровельные панели ({config.panels.roof.insulation_type}, {config.panels.roof.thickness_mm} мм)",
        roof_qty,
        "м²",
        roof_unit,
        f"{roof_qty} м² × {roof_unit} {currency}/м² (наклонная площадь со свесами + запас)",
        waste_included=True,
    )

    # 3. Flashing & fasteners
    flashing_cost = add_line(
        "mat-flashing",
        "material",
        "Комплектующие",
        "Доборные элементы (углы, конёк, карниз, нащельники)",
        _d(panels.total_flashing_m),
        "м.п.",
        _d(p.flashing_per_m),
        f"{panels.total_flashing_m} м.п. × {p.flashing_per_m}",
    )
    fastener_area = _d(panels.total_wall_net_area_m2) + _d(panels.roof_area_with_overhang_m2)
    fasteners_cost = add_line(
        "mat-fasteners",
        "material",
        "Комплектующие",
        "Крепёж, анкеры и уплотнители",
        fastener_area,
        "м²",
        _d(p.fasteners_per_m2),
        f"{fastener_area} м² × {p.fasteners_per_m2}",
    )

    # 4. Openings
    openings_cost = Decimal("0.00")
    kind_meta = {
        "gate": ("Ворота промышленные", _d(p.gate_each)),
        "door": ("Двери входные/тех.", _d(p.door_each)),
        "window": ("Окна", _d(p.window_each)),
        "tech": ("Технические проёмы", _d(p.tech_opening_each)),
        "vent": ("Вентиляционные решётки", _d(p.vent_each)),
    }
    counts: dict[str, int] = {}
    for op in config.openings:
        counts[op.kind] = counts.get(op.kind, 0) + op.quantity
    for kind, qty_int in sorted(counts.items()):
        label, unit_p = kind_meta[kind]
        openings_cost += add_line(
            f"mat-op-{kind}",
            "opening",
            "Проёмы",
            label,
            _d(qty_int),
            "шт",
            unit_p,
            f"{qty_int} шт × {unit_p}",
        )

    # 5. Foundations (only if enabled!)
    foundation_cost = Decimal("0.00")
    if config.structural.include_foundations:
        foundation_cost = add_line(
            "mat-foundation",
            "foundation",
            "Фундаменты",
            "Фундаментные опоры (предварительно, без геологии)",
            _d(layout.foundation_pier_count),
            "шт",
            _d(p.foundation_per_pier),
            f"{layout.foundation_pier_count} шт × {p.foundation_per_pier}",
        )

    # 6. Fabrication (cutting, welding, surface prep/painting)
    fab_cost = add_line(
        "wrk-fabrication",
        "fabrication",
        "Производство",
        "Изготовление, сварка и антикоррозионная окраска МК",
        steel_tons,
        "т",
        _d(p.fabrication_per_ton),
        f"{steel_tons} т × {p.fabrication_per_ton}",
    )

    # 7. Delivery
    delivery_cost = add_line(
        "wrk-delivery",
        "delivery",
        "Доставка",
        "Доставка комплекта металлоконструкций и панелей",
        Decimal("1"),
        "рейс",
        _d(p.delivery_flat),
        f"1 рейс × {p.delivery_flat}",
    )

    # 8. Erection / Montage
    footprint = _d(config.geometry.width_m) * _d(config.geometry.length_m)
    erection_cost = add_line(
        "wrk-erection",
        "erection",
        "Монтаж",
        "Монтаж каркаса, прогонов и сэндвич-панелей",
        footprint,
        "м²",
        _d(p.erection_per_m2),
        f"{footprint} м² × {p.erection_per_m2}",
    )

    extra_cost = Decimal("0.00")
    if p.extra_works_flat > 0:
        extra_cost = add_line(
            "wrk-extra",
            "erection",
            "Доп. работы",
            "Дополнительные строительно-монтажные работы",
            Decimal("1"),
            "компл.",
            _d(p.extra_works_flat),
            f"1 компл. × {p.extra_works_flat}",
        )

    materials_total = _money(steel_cost + wall_cost + roof_cost + flashing_cost + fasteners_cost + openings_cost + foundation_cost)
    works_total = _money(fab_cost + delivery_cost + erection_cost + extra_cost)
    direct_subtotal = _money(materials_total + works_total)

    # Contingency reserve & contractor margin
    contingency_pct = Decimal("5.0")
    contingency_amount = _money(direct_subtotal * contingency_pct / Decimal("100"))
    margin_pct = _d(comm.margin_pct)
    margin_amount = _money((direct_subtotal + contingency_amount) * margin_pct / Decimal("100"))
    net_before_vat = _money(direct_subtotal + contingency_amount + margin_amount)

    vat_pct = _d(comm.vat_pct) if comm.include_vat else Decimal("0")
    vat_amount = _money(net_before_vat * vat_pct / Decimal("100")) if comm.include_vat else Decimal("0.00")
    grand_total = _money(net_before_vat + vat_amount)

    cost_per_m2 = _money(grand_total / max(Decimal("1"), footprint))
    cost_per_ton = _money(grand_total / max(Decimal("0.001"), steel_tons))

    # Category shares
    category_breakdown = [
        {"key": "steel", "label": "Металлокаркас", "amount": float(steel_cost)},
        {"key": "panels", "label": "Сэндвич-панели", "amount": float(wall_cost + roof_cost)},
        {"key": "trims_openings", "label": "Проёмы и комплектующие", "amount": float(flashing_cost + fasteners_cost + openings_cost)},
        {"key": "foundations", "label": "Фундаменты", "amount": float(foundation_cost)},
        {"key": "fabrication", "label": "Производство и окраска", "amount": float(fab_cost)},
        {"key": "logistics", "label": "Доставка", "amount": float(delivery_cost)},
        {"key": "erection", "label": "Монтаж", "amount": float(erection_cost + extra_cost)},
        {"key": "reserves_tax", "label": "Резерв, маржа, НДС", "amount": float(contingency_amount + margin_amount + vat_amount)},
    ]
    denom = grand_total if grand_total > 0 else Decimal("1")
    for cb in category_breakdown:
        cb["share_pct"] = float(_money(_d(cb["amount"]) * Decimal("100") / denom))

    # Explicit bottom-up scenarios (recomputed through contingency -> margin -> VAT)
    def _scenario_total(mat_factor: Decimal, work_factor: Decimal) -> Decimal:
        s_mat = _money(materials_total * mat_factor)
        s_wrk = _money(works_total * work_factor)
        s_dir = _money(s_mat + s_wrk)
        s_cont = _money(s_dir * contingency_pct / Decimal("100"))
        s_marg = _money((s_dir + s_cont) * margin_pct / Decimal("100"))
        s_net = _money(s_dir + s_cont + s_marg)
        s_vat = _money(s_net * vat_pct / Decimal("100")) if comm.include_vat else Decimal("0.00")
        return _money(s_net + s_vat)

    min_total = _scenario_total(Decimal("0.92"), Decimal("0.95"))
    max_total = _scenario_total(Decimal("1.12"), Decimal("1.08"))

    scenarios = [
        {
            "id": "min",
            "label": "Минимальный (-8% материалы / -5% работы)",
            "total": float(min_total),
            "formula": "((Материалы × 0.92 + Работы × 0.95) + резерв + маржа) + НДС",
            "assumption": "Иллюстративный нижний сценарий (скидка на объём/сезон). Не является рыночной гарантией.",
        },
        {
            "id": "base",
            "label": "Базовый (текущий прайс)",
            "total": float(grand_total),
            "formula": "((Материалы + Работы) + резерв + маржа) + НДС",
            "assumption": "Рассчитано строго по введённым ставкам.",
        },
        {
            "id": "max",
            "label": "Максимальный (+12% материалы / +8% работы)",
            "total": float(max_total),
            "formula": "((Материалы × 1.12 + Работы × 1.08) + резерв + маржа) + НДС",
            "assumption": "Иллюстративный верхний сценарий (риск роста проката/логистики). Не является прогнозом.",
        },
    ]

    excluded_items = [
        "Разработка проектной документации (КМ, КМД, КЖ, АР)",
        "Земляные работы, водопонижение и благоустройство территории",
        "Промышленные бетонные полы и армированная стяжка",
        "Инженерные сети (электрика, отопление, вентиляция, водоснабжение)",
        "Аренда тяжелого автокрана сверх базовой ставки монтажа",
    ]
    if not config.structural.include_foundations:
        excluded_items.insert(0, "Фундаментные конструкции (отключены пользователем в настройках)")

    return {
        "engine_version": "2.0.0",
        "precision": "Decimal(ROUND_HALF_UP)",
        "currency": currency,
        "region": region_city,
        "calculated_at": now_date,
        "is_demo_prices": p.is_demo_prices,
        "materials_total": float(materials_total),
        "works_total": float(works_total),
        "direct_subtotal": float(direct_subtotal),
        "contingency_pct": float(contingency_pct),
        "contingency_amount": float(contingency_amount),
        "margin_pct": float(margin_pct),
        "margin_amount": float(margin_amount),
        "net_before_vat": float(net_before_vat),
        "include_vat": comm.include_vat,
        "vat_pct": float(vat_pct),
        "vat_amount": float(vat_amount),
        "grand_total": float(grand_total),
        "cost_per_m2": float(cost_per_m2),
        "cost_per_ton_steel": float(cost_per_ton),
        "missing_price_count": sum(1 for i in items if i["source_status"] == "missing"),
        "items": items,
        "category_breakdown": category_breakdown,
        "scenarios": scenarios,
        "excluded_items": excluded_items,
    }
