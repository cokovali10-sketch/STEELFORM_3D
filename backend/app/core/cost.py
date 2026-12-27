"""CostCalculator: editable cost estimation for materials, openings, foundations, and works."""
from app.schemas.building import (
    BuildingConfiguration,
    CostCalculationResult,
    CostLineItem,
    PanelCalculationResult,
    SteelCalculationResult,
    StructuralLayoutResult,
)

# Indicative insulation cost multipliers relative to PIR baseline
INSULATION_FACTOR = {
    "PIR": 1.0,
    "PUR": 0.94,
    "mineral_wool": 1.12,
}


def calculate_cost(
    config: BuildingConfiguration,
    layout: StructuralLayoutResult,
    steel: SteelCalculationResult,
    panels: PanelCalculationResult,
) -> CostCalculationResult:
    p = config.pricing
    items: list[CostLineItem] = []

    wall_factor = INSULATION_FACTOR.get(config.panels.wall.insulation_type, 1.0)
    roof_factor = INSULATION_FACTOR.get(config.panels.roof.insulation_type, 1.0)

    # Thickness adjustment relative to 100mm baseline
    wall_thick_factor = 0.78 + (config.panels.wall.thickness_mm / 100.0) * 0.22
    roof_thick_factor = 0.78 + (config.panels.roof.thickness_mm / 100.0) * 0.22

    wall_unit = round(p.wall_panel_per_m2 * wall_factor * wall_thick_factor, 2)
    roof_unit = round(p.roof_panel_per_m2 * roof_factor * roof_thick_factor, 2)

    def add(cat: str, label: str, group: str, qty: float, unit: str, unit_price: float) -> None:
        if qty <= 0 and unit_price <= 0:
            return
        total = round(qty * unit_price, 2)
        items.append(CostLineItem(
            category=cat,
            label=label,
            group=group,  # type: ignore[arg-type]
            quantity=round(qty, 3),
            unit=unit,
            unit_price=round(unit_price, 2),
            total=total,
        ))

    add("steel", "Металлоконструкции каркаса", "material", steel.total_steel_mass_tons, "т", p.steel_per_ton)
    add("wall_panels", f"Стеновые сэндвич-панели ({config.panels.wall.insulation_type}, {config.panels.wall.thickness_mm} мм)", "material", panels.total_wall_purchase_area_m2, "м²", wall_unit)
    add("roof_panels", f"Кровельные сэндвич-панели ({config.panels.roof.insulation_type}, {config.panels.roof.thickness_mm} мм)", "material", panels.roof_purchase_area_m2, "м²", roof_unit)
    add("flashing", "Доборные элементы (углы, конёк, карниз, нащельники)", "material", panels.total_flashing_m, "м.п.", p.flashing_per_m)
    add("fasteners", "Крепёж и уплотнители", "material", panels.total_wall_net_area_m2 + panels.roof_area_with_overhang_m2, "м²", p.fasteners_per_m2)

    if config.structural.include_foundations:
        add("foundations", "Фундаментные опоры (предварительно)", "material", layout.foundation_pier_count, "шт", p.foundation_per_pier)

    # Openings
    kind_meta = {
        "gate": ("Ворота промышленные", p.gate_each),
        "door": ("Двери входные/технические", p.door_each),
        "window": ("Окна", p.window_each),
        "tech": ("Технические проёмы", p.tech_opening_each),
        "vent": ("Вентиляционные отверстия", p.vent_each),
    }
    counts: dict[str, int] = {}
    for op in config.openings:
        counts[op.kind] = counts.get(op.kind, 0) + op.quantity
    for kind, qty in counts.items():
        lbl, price = kind_meta[kind]
        add(f"opening_{kind}", lbl, "material", qty, "шт", price)

    # Works
    footprint = config.geometry.width_m * config.geometry.length_m
    add("fabrication", "Изготовление металлоконструкций", "work", steel.total_steel_mass_tons, "т", p.fabrication_per_ton)
    add("delivery", "Доставка комплекта здания", "work", 1.0, "рейс", p.delivery_flat)
    add("erection", "Монтаж каркаса и сэндвич-панелей", "work", footprint, "м²", p.erection_per_m2)
    if p.extra_works_flat > 0:
        add("extra_works", "Дополнительные работы", "work", 1.0, "компл.", p.extra_works_flat)

    mat_total = round(sum(i.total for i in items if i.group == "material"), 2)
    work_total = round(sum(i.total for i in items if i.group == "work"), 2)
    grand = round(mat_total + work_total, 2)

    return CostCalculationResult(
        currency=p.currency,
        is_demo_prices=p.is_demo_prices,
        items=items,
        materials_total=mat_total,
        works_total=work_total,
        grand_total=grand,
        cost_per_m2_footprint=round(grand / max(1.0, footprint), 2),
    )
