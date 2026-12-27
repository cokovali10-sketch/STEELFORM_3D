"""Unified BuildingCalculationEngine V2 — single source of truth for STEELFORM 3D."""
from app.core.commercial import build_commercial_summary
from app.core.consistency import validate_consistency
from app.core.cost import calculate_cost
from app.core.cost_estimation import build_cost_estimate_v2
from app.core.layout import calculate_layout
from app.core.panel_optimizer import optimize_panels
from app.core.panels import calculate_panels
from app.core.roof import calculate_roof
from app.core.spec import generate_specification
from app.core.steel import calculate_steel
from app.core.steel_fabrication import calculate_steel_cutting_plan
from app.core.structural_readiness import calculate_structural_readiness
from app.core.validation import validate_building
from app.schemas.building import (
    BuildingCalculationResult,
    BuildingConfiguration,
    CalculationSummary,
    EngineeringDisclaimer,
)


def calculate_building(config: BuildingConfiguration) -> BuildingCalculationResult:
    validation = validate_building(config)
    roof = calculate_roof(config)
    layout = calculate_layout(config, roof)
    steel = calculate_steel(config, roof, layout)
    panels = calculate_panels(config, roof)
    cost = calculate_cost(config, layout, steel, panels)
    specification = generate_specification(config, roof, layout, steel, panels, cost)

    panel_opt = optimize_panels(config, roof, panels, config.region.max_transport_length_m)
    readiness = calculate_structural_readiness(config, roof, steel, config.region.city_key)
    commercial = build_commercial_summary(
        config,
        cost,
        vat_pct=config.commercial.vat_pct,
        include_vat=config.commercial.include_vat,
        margin_pct=config.commercial.margin_pct,
    )

    footprint = round(config.geometry.width_m * config.geometry.length_m, 2)
    avg_height = config.geometry.eave_height_m + roof.rise_m * 0.5
    volume = round(footprint * avg_height, 1)

    summary = CalculationSummary(
        footprint_area_m2=footprint,
        gross_wall_area_m2=panels.total_wall_gross_area_m2,
        net_wall_area_m2=panels.total_wall_net_area_m2,
        roof_area_with_overhang_m2=panels.roof_area_with_overhang_m2,
        building_volume_m3=volume,
        steel_mass_tons=steel.total_steel_mass_tons,
        total_panel_count=panels.total_wall_panel_count + panels.roof_panel_count,
        grand_total_cost=cost.grand_total,
        currency=cost.currency,
        is_demo_prices=cost.is_demo_prices,
    )

    disclaimer = EngineeringDisclaimer(
        is_structural_verification_complete=False,
        not_calculated_items=[
            "Расчёт несущей способности и устойчивости каркаса (ULS)",
            "Точные снеговые, ветровые и сейсмические нагрузки по координатам площадки и данным Казгидромета",
            "Сочетания нагрузок и прогибы/перемещения (SLS) в сертифицированном МКЭ-комплексе",
            "Расчёт узлов соединений, сварных швов и анкерных креплений",
            "Геологические изыскания и расчёт фундаментов",
            "Пожарные и теплотехнические проверки (СП РК / EN)",
        ],
        note=(
            "Геометрическое моделирование, сбор нагрузок (СП РК EN 1991-1-3/1-4) и предварительная "
            "оценка массы/стоимости не являются проектным расчётом несущей способности. "
            "Для строительства требуется обязательная проверка квалифицированным инженером-конструктором."
        ),
    )

    result = BuildingCalculationResult(
        summary=summary,
        roof=roof,
        layout=layout,
        steel=steel,
        panels=panels,
        cost=cost,
        specification=specification,
        validation=validation,
        disclaimer=disclaimer,
        panel_optimization=panel_opt,
        structural_readiness=readiness,
        commercial=commercial,
    )
    result.consistency = validate_consistency(config, result)
    result.steel_fabrication = calculate_steel_cutting_plan(result)
    result.cost_estimate_v2 = build_cost_estimate_v2(config, layout, steel, panels)
    return result
