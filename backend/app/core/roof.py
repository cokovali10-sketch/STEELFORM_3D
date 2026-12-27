"""RoofGeometryEngine: exact inclined slope areas for all 5 roof types.

Supported types:
- mono: single sloped plane
- gable: two symmetrical sloped planes
- hip: four sloped planes (2 main trapezoids + 2 end triangles)
- multi_slope: expandable N-bay saw/multi-gable roof
- flat: low-slope roof with explicit design drainage pitch (1-5 deg)

NOTE: Always computes TRUE inclined area (not horizontal projection).
"""
import math

from app.schemas.building import (
    BuildingConfiguration,
    RoofCalculationResult,
    RoofSlopeResult,
)


def _panel_count(run_length_m: float, effective_width_m: float) -> int:
    return max(1, math.ceil(run_length_m / max(0.3, effective_width_m)))


def calculate_roof(config: BuildingConfiguration) -> RoofCalculationResult:
    g = config.geometry
    r = config.roof
    panel_w = config.panels.roof.effective_width_m
    oh = r.overhang_m

    width = g.width_m
    length = g.length_m
    eave = g.eave_height_m
    requested_rise = max(0.0, g.ridge_height_m - eave)

    slopes: list[RoofSlopeResult] = []
    roof_type = r.roof_type

    if roof_type == "flat":
        angle_deg = max(1.0, min(5.0, r.slope_angle_deg))
        rad = math.radians(angle_deg)
        rise = width * math.tan(rad)
        slope_len = width / math.cos(rad)
        slope_len_oh = (width + 2.0 * oh) / math.cos(rad)
        run_len = length + 2.0 * oh
        area_net = slope_len * length
        area_oh = slope_len_oh * run_len
        p_count = _panel_count(run_len, panel_w)
        slopes.append(RoofSlopeResult(
            name="Плоский скат (с проектным уклоном)",
            horizontal_span_m=round(width, 3),
            slope_length_m=round(slope_len, 3),
            length_with_overhang_m=round(slope_len_oh, 3),
            run_length_m=round(run_len, 3),
            area_net_m2=round(area_net, 2),
            area_with_overhang_m2=round(area_oh, 2),
            panel_count=p_count,
            panel_length_m=round(slope_len_oh, 3),
            angle_deg=round(angle_deg, 2),
        ))
        effective_ridge = eave + rise

    elif roof_type == "mono":
        span = width if r.slope_direction in ("+x", "-x") else length
        run = length if r.slope_direction in ("+x", "-x") else width
        if requested_rise > 0.05:
            rise = requested_rise
            angle_deg = math.degrees(math.atan2(rise, span))
        else:
            angle_deg = max(2.0, min(45.0, r.slope_angle_deg))
            rise = span * math.tan(math.radians(angle_deg))
        rad = math.radians(angle_deg)
        slope_len = math.hypot(span, rise)
        slope_len_oh = (span + 2.0 * oh) / math.cos(rad)
        run_oh = run + 2.0 * oh
        area_net = slope_len * run
        area_oh = slope_len_oh * run_oh
        p_count = _panel_count(run_oh, panel_w)
        slopes.append(RoofSlopeResult(
            name=f"Основной скат ({r.slope_direction})",
            horizontal_span_m=round(span, 3),
            slope_length_m=round(slope_len, 3),
            length_with_overhang_m=round(slope_len_oh, 3),
            run_length_m=round(run_oh, 3),
            area_net_m2=round(area_net, 2),
            area_with_overhang_m2=round(area_oh, 2),
            panel_count=p_count,
            panel_length_m=round(slope_len_oh, 3),
            angle_deg=round(angle_deg, 2),
        ))
        effective_ridge = eave + rise

    elif roof_type == "gable":
        half_w = width / 2.0
        if requested_rise > 0.05:
            rise = requested_rise
            angle_deg = math.degrees(math.atan2(rise, half_w))
        else:
            angle_deg = max(2.0, min(45.0, r.slope_angle_deg))
            rise = half_w * math.tan(math.radians(angle_deg))
        rad = math.radians(angle_deg)
        slope_len = math.hypot(half_w, rise)
        slope_len_oh = (half_w + oh) / math.cos(rad)
        run_oh = length + 2.0 * oh
        area_net = slope_len * length
        area_oh = slope_len_oh * run_oh
        p_count = _panel_count(run_oh, panel_w)
        for name in ("Левый скат (-X)", "Правый скат (+X)"):
            slopes.append(RoofSlopeResult(
                name=name,
                horizontal_span_m=round(half_w, 3),
                slope_length_m=round(slope_len, 3),
                length_with_overhang_m=round(slope_len_oh, 3),
                run_length_m=round(run_oh, 3),
                area_net_m2=round(area_net, 2),
                area_with_overhang_m2=round(area_oh, 2),
                panel_count=p_count,
                panel_length_m=round(slope_len_oh, 3),
                angle_deg=round(angle_deg, 2),
            ))
        effective_ridge = eave + rise

    elif roof_type == "hip":
        # Four-slope hip roof: 2 main trapezoidal slopes + 2 end triangular hip slopes.
        # Ridge runs along the longer axis (Z when length >= width).
        long_dim = max(length, width)
        short_dim = min(length, width)
        half_short = short_dim / 2.0
        ridge_len = max(0.0, long_dim - short_dim)

        if requested_rise > 0.05:
            rise = requested_rise
            angle_deg = math.degrees(math.atan2(rise, half_short))
        else:
            angle_deg = max(5.0, min(45.0, r.slope_angle_deg))
            rise = half_short * math.tan(math.radians(angle_deg))
        rad = math.radians(angle_deg)

        # True slant height for both main and hip faces (symmetrical pitch)
        slant = math.hypot(half_short, rise)
        slant_oh = (half_short + oh) / math.cos(rad)

        # Main trapezoid: base = long_dim, top = ridge_len
        main_area_net = 0.5 * (long_dim + ridge_len) * slant
        main_base_oh = long_dim + 2.0 * oh
        main_area_oh = 0.5 * (main_base_oh + ridge_len) * slant_oh
        main_panels = _panel_count(main_base_oh, panel_w)

        # End triangle: base = short_dim
        hip_area_net = 0.5 * short_dim * slant
        hip_base_oh = short_dim + 2.0 * oh
        hip_area_oh = 0.5 * hip_base_oh * slant_oh
        hip_panels = _panel_count(hip_base_oh, panel_w)

        for name in ("Основной скат 1 (трапеция)", "Основной скат 2 (трапеция)"):
            slopes.append(RoofSlopeResult(
                name=name,
                horizontal_span_m=round(half_short, 3),
                slope_length_m=round(slant, 3),
                length_with_overhang_m=round(slant_oh, 3),
                run_length_m=round(main_base_oh, 3),
                area_net_m2=round(main_area_net, 2),
                area_with_overhang_m2=round(main_area_oh, 2),
                panel_count=main_panels,
                panel_length_m=round(slant_oh, 3),
                angle_deg=round(angle_deg, 2),
            ))
        for name in ("Торцевой скат 1 (треугольник)", "Торцевой скат 2 (треугольник)"):
            slopes.append(RoofSlopeResult(
                name=name,
                horizontal_span_m=round(half_short, 3),
                slope_length_m=round(slant, 3),
                length_with_overhang_m=round(slant_oh, 3),
                run_length_m=round(hip_base_oh, 3),
                area_net_m2=round(hip_area_net, 2),
                area_with_overhang_m2=round(hip_area_oh, 2),
                panel_count=hip_panels,
                panel_length_m=round(slant_oh, 3),
                angle_deg=round(angle_deg, 2),
            ))
        effective_ridge = eave + rise

    else:  # multi_slope
        n_bays = max(2, r.multi_slope_bays)
        bay_w = width / n_bays
        half_bay = bay_w / 2.0
        if requested_rise > 0.05:
            rise = requested_rise
            angle_deg = math.degrees(math.atan2(rise, half_bay))
        else:
            angle_deg = max(5.0, min(40.0, r.slope_angle_deg))
            rise = half_bay * math.tan(math.radians(angle_deg))
        rad = math.radians(angle_deg)
        slope_len = math.hypot(half_bay, rise)
        slope_len_oh = (half_bay + oh / n_bays) / math.cos(rad)
        run_oh = length + 2.0 * oh
        area_net = slope_len * length
        area_oh = slope_len_oh * run_oh
        p_count = _panel_count(run_oh, panel_w)
        for i in range(n_bays):
            for side in ("L", "R"):
                slopes.append(RoofSlopeResult(
                    name=f"Секция {i + 1} ({'левый' if side == 'L' else 'правый'} скат)",
                    horizontal_span_m=round(half_bay, 3),
                    slope_length_m=round(slope_len, 3),
                    length_with_overhang_m=round(slope_len_oh, 3),
                    run_length_m=round(run_oh, 3),
                    area_net_m2=round(area_net, 2),
                    area_with_overhang_m2=round(area_oh, 2),
                    panel_count=p_count,
                    panel_length_m=round(slope_len_oh, 3),
                    angle_deg=round(angle_deg, 2),
                ))
        effective_ridge = eave + rise

    total_net = round(sum(s.area_net_m2 for s in slopes), 2)
    total_oh = round(sum(s.area_with_overhang_m2 for s in slopes), 2)
    total_panels = sum(s.panel_count for s in slopes)

    return RoofCalculationResult(
        roof_type=roof_type,
        effective_ridge_height_m=round(effective_ridge, 3),
        slope_angle_deg=round(angle_deg, 2),
        rise_m=round(rise, 3),
        overhang_m=round(oh, 3),
        total_area_net_m2=total_net,
        total_area_with_overhang_m2=total_oh,
        total_panel_count=total_panels,
        slopes=slopes,
    )
