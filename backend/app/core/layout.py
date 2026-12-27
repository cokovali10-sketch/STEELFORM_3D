"""StructuralLayoutEngine: calculates transverse frames, columns, rafters/trusses, purlins, girts, bracing."""
import math

from app.schemas.building import (
    BuildingConfiguration,
    RoofCalculationResult,
    StructuralLayoutResult,
)


def calculate_layout(config: BuildingConfiguration, roof: RoofCalculationResult) -> StructuralLayoutResult:
    g = config.geometry
    s = config.structural

    bay_count = max(1, round(g.length_m / g.longitudinal_bay_spacing_m))
    actual_bay = g.length_m / bay_count
    frame_count = bay_count + 1

    span_count = max(1, g.transverse_spans)
    span_width = g.width_m / span_count

    frame_z = [round(i * actual_bay - g.length_m / 2.0, 3) for i in range(frame_count)]
    col_x = [round(i * span_width - g.width_m / 2.0, 3) for i in range(span_count + 1)]

    outer_cols = frame_count * 2
    inner_cols = frame_count * max(0, span_count - 1)
    # Endwall wind columns placed if span width exceeds 8m (excluding existing inner columns)
    wind_cols_per_end = max(0, math.floor(span_width / 6.0) - 1) * span_count
    endwall_cols = wind_cols_per_end * 2
    total_cols = outer_cols + inner_cols + endwall_cols

    # Foundation piers correspond to primary + endwall columns
    foundation_piers = total_cols

    # One rafter pair / truss assembly per frame per transverse span
    rafter_or_truss_count = frame_count * span_count

    # Purlin lines across the roof slope length
    if config.roof.roof_type == "gable":
        half_slope = roof.slopes[0].slope_length_m
        purlins_per_side = max(2, math.ceil(half_slope / s.purlin_spacing_m) + 1)
        purlin_lines = purlins_per_side * 2
    elif config.roof.roof_type == "hip":
        slant = roof.slopes[0].slope_length_m
        purlin_lines = max(4, math.ceil(slant / s.purlin_spacing_m) * 2 + 2)
    elif config.roof.roof_type == "multi_slope":
        slope_l = roof.slopes[0].slope_length_m
        purlin_lines = max(2, math.ceil(slope_l / s.purlin_spacing_m) + 1) * len(roof.slopes)
    else:
        slope_l = roof.slopes[0].slope_length_m
        purlin_lines = max(2, math.ceil(slope_l / s.purlin_spacing_m) + 1)

    # Wall girt lines (both side walls)
    girts_per_wall = max(2, math.ceil(g.eave_height_m / s.girt_spacing_m))
    girt_lines = girts_per_wall * 2

    # Bracing bays: at least 1, typically 1 at each end when >= 4 bays, plus every 6 bays
    if bay_count <= 2:
        bracing_bays = 1
    elif bay_count <= 7:
        bracing_bays = 2
    else:
        bracing_bays = 2 + (bay_count - 6) // 6

    return StructuralLayoutResult(
        frame_count=frame_count,
        bay_count=bay_count,
        actual_bay_spacing_m=round(actual_bay, 3),
        transverse_span_count=span_count,
        transverse_span_width_m=round(span_width, 3),
        outer_column_count=outer_cols,
        inner_column_count=inner_cols,
        endwall_column_count=endwall_cols,
        total_column_count=total_cols,
        foundation_pier_count=foundation_piers,
        rafter_or_truss_count=rafter_or_truss_count,
        purlin_line_count=purlin_lines,
        girt_line_count=girt_lines,
        bracing_bay_count=bracing_bays,
        frame_z_positions=frame_z,
        column_x_positions=col_x,
    )
