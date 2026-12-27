"""PanelCalculator: wall & roof sandwich panels, opening deductions, flashing & fasteners."""
import math

from app.schemas.building import (
    BuildingConfiguration,
    PanelCalculationResult,
    RoofCalculationResult,
    WallBreakdown,
)


def _gable_extra_area(config: BuildingConfiguration, roof: RoofCalculationResult) -> float:
    """Additional vertical triangular/trapezoid gable wall area above eave height."""
    rt = config.roof.roof_type
    w = config.geometry.width_m
    rise = roof.rise_m
    if rt == "gable":
        return 0.5 * w * rise
    if rt == "mono":
        if config.roof.slope_direction in ("+x", "-x"):
            return 0.5 * w * rise
        return 0.0
    if rt == "flat":
        return 0.5 * w * rise
    if rt == "multi_slope":
        n = max(2, config.roof.multi_slope_bays)
        return n * (0.5 * (w / n) * rise)
    # Hip roof has no vertical gable triangles
    return 0.0


def calculate_panels(
    config: BuildingConfiguration,
    roof: RoofCalculationResult,
) -> PanelCalculationResult:
    g = config.geometry
    wp = config.panels.wall
    rp = config.panels.roof

    gable_extra = _gable_extra_area(config, roof)
    mono_side_extra = 0.0
    if config.roof.roof_type == "mono" and config.roof.slope_direction in ("+z", "-z"):
        mono_side_extra = 0.5 * g.length_m * roof.rise_m

    wall_gross = {
        "front": g.width_m * g.eave_height_m + gable_extra,
        "back": g.width_m * g.eave_height_m + gable_extra,
        "left": g.length_m * g.eave_height_m + mono_side_extra,
        "right": g.length_m * g.eave_height_m + mono_side_extra,
    }
    wall_labels = {
        "front": "Передний торец (+Z)",
        "back": "Задний торец (-Z)",
        "left": "Левый фасад (-X)",
        "right": "Правый фасад (+X)",
    }

    opening_area_by_wall = {"front": 0.0, "back": 0.0, "left": 0.0, "right": 0.0}
    opening_perimeter = 0.0
    for op in config.openings:
        area = op.width_m * op.height_m * op.quantity
        opening_area_by_wall[op.wall] += area
        opening_perimeter += (2.0 * op.height_m + op.width_m) * op.quantity

    breakdown: list[WallBreakdown] = []
    for wall_id in ("front", "back", "left", "right"):
        gross = round(wall_gross[wall_id], 2)
        op_area = round(opening_area_by_wall[wall_id], 2)
        net = round(max(0.0, gross - op_area), 2)
        wall_len = g.width_m if wall_id in ("front", "back") else g.length_m
        # Vertical panel layout count based on effective width (0 if wall completely open)
        if net <= 0.01:
            p_count = 0
        else:
            p_count = max(1, math.ceil((net / max(1.0, g.eave_height_m)) / max(0.3, wp.effective_width_m)))
            if op_area == 0:
                p_count = max(p_count, math.ceil(wall_len / max(0.3, wp.effective_width_m)))
        breakdown.append(WallBreakdown(
            wall=wall_id,  # type: ignore[arg-type]
            label=wall_labels[wall_id],
            gross_area_m2=gross,
            openings_area_m2=op_area,
            net_area_m2=net,
            panel_count=p_count,
        ))

    total_wall_gross = round(sum(b.gross_area_m2 for b in breakdown), 2)
    total_openings = round(sum(b.openings_area_m2 for b in breakdown), 2)
    total_wall_net = round(sum(b.net_area_m2 for b in breakdown), 2)
    total_wall_purchase = round(total_wall_net * (1.0 + wp.waste_factor_pct / 100.0), 2)
    total_wall_panels = sum(b.panel_count for b in breakdown)

    roof_net = roof.total_area_net_m2
    roof_oh = roof.total_area_with_overhang_m2
    roof_purchase = round(roof_oh * (1.0 + rp.waste_factor_pct / 100.0), 2)

    # Flashing & trims (meters)
    flashing_corner = round(4.0 * g.eave_height_m, 2)
    if config.roof.roof_type == "gable":
        flashing_ridge = round(g.length_m + 2.0 * config.roof.overhang_m, 2)
        flashing_eave = round(2.0 * (g.length_m + 2.0 * config.roof.overhang_m), 2)
        flashing_gable = round(4.0 * roof.slopes[0].length_with_overhang_m, 2)
    elif config.roof.roof_type == "hip":
        flashing_ridge = round(max(0.0, max(g.length_m, g.width_m) - min(g.length_m, g.width_m)), 2)
        flashing_eave = round(2.0 * (g.length_m + g.width_m + 4.0 * config.roof.overhang_m), 2)
        hip_len = math.hypot(min(g.length_m, g.width_m) / 2.0, roof.slopes[0].length_with_overhang_m)
        flashing_gable = round(4.0 * hip_len, 2)
    elif config.roof.roof_type == "multi_slope":
        n_bays = max(2, config.roof.multi_slope_bays)
        flashing_ridge = round(n_bays * (g.length_m + 2.0 * config.roof.overhang_m), 2)
        flashing_eave = round(2.0 * (g.length_m + 2.0 * config.roof.overhang_m), 2)
        flashing_gable = round(2.0 * n_bays * 2.0 * roof.slopes[0].length_with_overhang_m, 2)
    else:
        flashing_ridge = round(g.length_m + 2.0 * config.roof.overhang_m, 2)
        flashing_eave = round(2.0 * (g.length_m + 2.0 * config.roof.overhang_m), 2)
        flashing_gable = round(2.0 * roof.slopes[0].length_with_overhang_m, 2)

    flashing_opening = round(opening_perimeter, 2)
    total_flashing = round(flashing_corner + flashing_ridge + flashing_eave + flashing_gable + flashing_opening, 2)
    sealant_tape = round(total_wall_panels * g.eave_height_m * 0.5 + roof.total_panel_count * 4.0, 1)
    # Typical fastener density: ~5.5 self-drilling screws per m² of sandwich panel
    screws = math.ceil((total_wall_net + roof_oh) * 5.5)

    return PanelCalculationResult(
        wall_breakdown=breakdown,
        total_wall_gross_area_m2=total_wall_gross,
        total_openings_area_m2=total_openings,
        total_wall_net_area_m2=total_wall_net,
        total_wall_purchase_area_m2=total_wall_purchase,
        total_wall_panel_count=total_wall_panels,
        roof_net_area_m2=roof_net,
        roof_area_with_overhang_m2=roof_oh,
        roof_purchase_area_m2=roof_purchase,
        roof_panel_count=roof.total_panel_count,
        flashing_corner_m=flashing_corner,
        flashing_ridge_m=flashing_ridge,
        flashing_eave_m=flashing_eave,
        flashing_gable_m=flashing_gable,
        flashing_opening_trim_m=flashing_opening,
        total_flashing_m=total_flashing,
        sealant_tape_m=sealant_tape,
        self_drilling_screws_count=screws,
    )
