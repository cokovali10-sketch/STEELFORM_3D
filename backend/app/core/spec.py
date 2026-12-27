"""SpecificationGenerator: produces 6 structured bill-of-materials tables."""
from app.schemas.building import (
    BuildingConfiguration,
    CostCalculationResult,
    PanelCalculationResult,
    RoofCalculationResult,
    SpecificationTables,
    SpecRow,
    SteelCalculationResult,
    StructuralLayoutResult,
)


def generate_specification(
    config: BuildingConfiguration,
    roof: RoofCalculationResult,
    layout: StructuralLayoutResult,
    steel: SteelCalculationResult,
    panels: PanelCalculationResult,
    cost: CostCalculationResult,
) -> SpecificationTables:
    steel_price_per_kg = config.pricing.steel_per_ton / 1000.0
    steel_rows = [
        SpecRow(
            name=m.name,
            item_type=m.member_type,
            specification=m.profile_code,
            quantity=m.quantity,
            unit="шт",
            length_m=m.unit_length_m,
            area_m2=m.surface_area_m2,
            mass_kg=m.total_mass_kg,
            unit_price=round(steel_price_per_kg, 2),
            total_price=round(m.total_mass_kg * steel_price_per_kg, 2),
        )
        for m in steel.members
    ]

    wall_cost_item = next((i for i in cost.items if i.category == "wall_panels"), None)
    wall_unit_price = wall_cost_item.unit_price if wall_cost_item else config.pricing.wall_panel_per_m2
    wp = config.panels.wall
    wall_rows = [
        SpecRow(
            name=f"Стеновая панель — {b.label}",
            item_type="wall_panel",
            specification=f"{wp.insulation_type} {wp.thickness_mm} мм, шир. {wp.effective_width_m} м, {wp.coating_type}",
            quantity=b.panel_count,
            unit="шт",
            area_m2=b.net_area_m2,
            unit_price=wall_unit_price,
            total_price=round(b.net_area_m2 * wall_unit_price, 2),
        )
        for b in panels.wall_breakdown
    ]

    roof_cost_item = next((i for i in cost.items if i.category == "roof_panels"), None)
    roof_unit_price = roof_cost_item.unit_price if roof_cost_item else config.pricing.roof_panel_per_m2
    rp = config.panels.roof
    roof_rows = [
        SpecRow(
            name=f"Кровельная панель — {sl.name}",
            item_type="roof_panel",
            specification=f"{rp.insulation_type} {rp.thickness_mm} мм, шир. {rp.effective_width_m} м, {rp.coating_type}",
            quantity=sl.panel_count,
            unit="шт",
            length_m=sl.panel_length_m,
            area_m2=sl.area_with_overhang_m2,
            unit_price=roof_unit_price,
            total_price=round(sl.area_with_overhang_m2 * roof_unit_price, 2),
        )
        for sl in roof.slopes
    ]

    fp = config.pricing.flashing_per_m
    flashing_rows = [
        SpecRow(name="Угловой доборный элемент", item_type="flashing", specification="Сталь 0.5 мм", quantity=panels.flashing_corner_m, unit="м.п.", length_m=panels.flashing_corner_m, unit_price=fp, total_price=round(panels.flashing_corner_m * fp, 2)),
        SpecRow(name="Коньковый элемент", item_type="flashing", specification="Сталь 0.5 мм", quantity=panels.flashing_ridge_m, unit="м.п.", length_m=panels.flashing_ridge_m, unit_price=fp, total_price=round(panels.flashing_ridge_m * fp, 2)),
        SpecRow(name="Карнизный элемент / отлив", item_type="flashing", specification="Сталь 0.5 мм", quantity=panels.flashing_eave_m, unit="м.п.", length_m=panels.flashing_eave_m, unit_price=fp, total_price=round(panels.flashing_eave_m * fp, 2)),
        SpecRow(name="Торцевой / фронтонный элемент", item_type="flashing", specification="Сталь 0.5 мм", quantity=panels.flashing_gable_m, unit="м.п.", length_m=panels.flashing_gable_m, unit_price=fp, total_price=round(panels.flashing_gable_m * fp, 2)),
        SpecRow(name="Обрамление проёмов (нащельники)", item_type="flashing", specification="Сталь 0.5 мм", quantity=panels.flashing_opening_trim_m, unit="м.п.", length_m=panels.flashing_opening_trim_m, unit_price=fp, total_price=round(panels.flashing_opening_trim_m * fp, 2)),
    ]

    fasteners_rows = [
        SpecRow(name="Болты конструкционные (оценка)", item_type="fastener", specification="Высокопрочные М16–М20", quantity=steel.estimated_bolt_count, unit="шт", unit_price=0, total_price=0),
        SpecRow(name="Анкерные болты (оценка)", item_type="fastener", specification="М24 (фундаментные)", quantity=steel.estimated_anchor_bolt_count, unit="шт", unit_price=0, total_price=0),
        SpecRow(name="Саморезы для сэндвич-панелей", item_type="fastener", specification="Оцинк. с EPDM-шайбой", quantity=panels.self_drilling_screws_count, unit="шт", unit_price=0, total_price=0),
        SpecRow(name="Уплотнительная лента", item_type="sealant", specification="ПСУЛ / бутиловая", quantity=panels.sealant_tape_m, unit="м.п.", length_m=panels.sealant_tape_m, unit_price=0, total_price=0),
    ]

    extras_rows: list[SpecRow] = []
    if config.structural.include_foundations:
        extras_rows.append(SpecRow(
            name="Фундаментные опоры (визуальная оценка)",
            item_type="foundation",
            specification="Столбчатые бетонные опоры",
            quantity=layout.foundation_pier_count,
            unit="шт",
            unit_price=config.pricing.foundation_per_pier,
            total_price=round(layout.foundation_pier_count * config.pricing.foundation_per_pier, 2),
        ))
    price_map = {
        "gate": config.pricing.gate_each,
        "door": config.pricing.door_each,
        "window": config.pricing.window_each,
        "tech": config.pricing.tech_opening_each,
        "vent": config.pricing.vent_each,
    }
    for op in config.openings:
        up = price_map.get(op.kind, 0.0)
        extras_rows.append(SpecRow(
            name=op.label or f"Проём ({op.kind})",
            item_type=op.kind,
            specification=f"{op.width_m:.1f}×{op.height_m:.1f} м, стена: {op.wall}",
            quantity=op.quantity,
            unit="шт",
            area_m2=round(op.width_m * op.height_m * op.quantity, 2),
            unit_price=up,
            total_price=round(op.quantity * up, 2),
        ))

    return SpecificationTables(
        steel=steel_rows,
        wall_panels=wall_rows,
        roof_panels=roof_rows,
        flashing=flashing_rows,
        fasteners=fasteners_rows,
        extras=extras_rows,
    )
