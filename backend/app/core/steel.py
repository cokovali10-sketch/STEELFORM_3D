"""SteelCalculator: preliminary member quantities, lengths, surface areas, theoretical mass & connectors."""
import math

from app.core.profiles import get_profile
from app.schemas.building import (
    BuildingConfiguration,
    RoofCalculationResult,
    SteelCalculationResult,
    SteelMemberRow,
    StructuralLayoutResult,
)


def _add_row(
    rows: list[SteelMemberRow],
    name: str,
    member_type: str,
    profile_code: str,
    qty: int,
    unit_len_m: float,
) -> None:
    if qty <= 0 or unit_len_m <= 0:
        return
    p = get_profile(profile_code)
    total_len = round(qty * unit_len_m, 2)
    surface = round(total_len * p.perimeter_m, 2)
    mass = round(total_len * p.mass_kg_per_m, 1)
    rows.append(SteelMemberRow(
        name=name,
        member_type=member_type,
        profile_code=p.code,
        quantity=qty,
        unit_length_m=round(unit_len_m, 3),
        total_length_m=total_len,
        surface_area_m2=surface,
        mass_per_m_kg=p.mass_kg_per_m,
        total_mass_kg=mass,
    ))


def calculate_steel(
    config: BuildingConfiguration,
    roof: RoofCalculationResult,
    layout: StructuralLayoutResult,
) -> SteelCalculationResult:
    g = config.geometry
    s = config.structural
    rows: list[SteelMemberRow] = []

    # 1. Outer columns
    _add_row(rows, "Колонны крайние", "column", s.column_profile, layout.outer_column_count, g.eave_height_m)

    # 2. Inner columns (reach average ridge height)
    if layout.inner_column_count > 0:
        inner_h = g.eave_height_m + roof.rise_m * 0.85
        _add_row(rows, "Колонны средние", "column", s.column_profile, layout.inner_column_count, inner_h)

    # 3. Endwall wind columns (lighter profile; no gable rise for hip roof)
    if layout.endwall_column_count > 0:
        end_h = g.eave_height_m if config.roof.roof_type == "hip" else (g.eave_height_m + roof.rise_m * 0.55)
        _add_row(rows, "Стойки фахверка торцевые", "wind_column", "SHS120x120x6", layout.endwall_column_count, end_h)

    # 4. Rafters or Trusses
    span_w = layout.transverse_span_width_m
    if s.system_type == "portal_frame":
        if config.roof.roof_type in ("mono", "flat"):
            full_len = math.hypot(span_w, roof.rise_m)
            lbl = "Стропильные балки (односкат)" if config.roof.roof_type == "mono" else "Стропильные балки (плоская с уклоном)"
            _add_row(rows, lbl, "rafter", s.rafter_profile, layout.rafter_or_truss_count, full_len)
        elif config.roof.roof_type == "multi_slope":
            n_bays = max(2, config.roof.multi_slope_bays)
            seg_half = (g.width_m / n_bays) / 2.0
            seg_len = math.hypot(seg_half, roof.rise_m)
            _add_row(rows, "Стропильные балки (многоскат)", "rafter", s.rafter_profile, layout.frame_count * n_bays * 2, seg_len)
        else:
            half_span = span_w / 2.0
            rafter_len = math.hypot(half_span, roof.rise_m)
            _add_row(rows, "Стропильные балки (ригели)", "rafter", s.rafter_profile, layout.rafter_or_truss_count * 2, rafter_len)
            if config.roof.roof_type == "hip":
                short_half = min(g.width_m, g.length_m) / 2.0
                hip_rafter_len = math.sqrt(short_half ** 2 + short_half ** 2 + roof.rise_m ** 2)
                _add_row(rows, "Вальмовые угловые стропила", "hip_rafter", s.rafter_profile, 4, hip_rafter_len)
    else:
        # Truss: top chord + bottom chord + web diagonals/verticals
        truss_depth = max(0.8, min(2.4, span_w / 12.0))
        top_chord_len = math.hypot(span_w / 2.0, roof.rise_m) * 2.0
        bot_chord_len = span_w
        n_panels = max(4, math.ceil(span_w / 2.5))
        diag_len = math.hypot(span_w / n_panels, truss_depth)
        total_web_len = (n_panels * diag_len) + ((n_panels + 1) * truss_depth * 0.75)

        _add_row(rows, "Фермы — верхний пояс", "truss_chord", s.truss_chord_profile, layout.rafter_or_truss_count, top_chord_len)
        _add_row(rows, "Фермы — нижний пояс", "truss_chord", s.truss_chord_profile, layout.rafter_or_truss_count, bot_chord_len)
        _add_row(rows, "Фермы — решётка (раскосы и стойки)", "truss_web", s.truss_web_profile, layout.rafter_or_truss_count, total_web_len)

    # 5. Eave beams (tie beams running longitudinally along both eaves)
    _add_row(rows, "Продольные карнизные балки", "eave_beam", s.purlin_profile, 2, g.length_m)

    # 6. Roof purlins
    _add_row(rows, "Кровельные прогоны", "purlin", s.purlin_profile, layout.purlin_line_count, g.length_m)

    # 7. Wall girts (longitudinal + endwall girts)
    _add_row(rows, "Стеновые ригели (продольные)", "girt", s.girt_profile, layout.girt_line_count, g.length_m)
    end_girt_lines = max(2, math.ceil(g.eave_height_m / s.girt_spacing_m)) * 2
    _add_row(rows, "Стеновые ригели (торцевые)", "girt", s.girt_profile, end_girt_lines, g.width_m)

    # 8. Vertical and roof bracing
    vert_diag_len = math.hypot(layout.actual_bay_spacing_m, g.eave_height_m)
    _add_row(rows, "Вертикальные связи по колоннам", "bracing", s.bracing_profile, layout.bracing_bay_count * 4, vert_diag_len)
    roof_diag_len = math.hypot(layout.actual_bay_spacing_m, min(6.0, span_w / 2.0))
    _add_row(rows, "Горизонтальные связи по кровле", "bracing", s.bracing_profile, layout.bracing_bay_count * 4, roof_diag_len)

    # 9. Base plates (estimated steel mass added as plate row)
    plate_qty = layout.total_column_count
    plate_mass_each = 18.5  # Typical preliminary 400x400x16mm base plate (~20kg w/ stiffeners)
    rows.append(SteelMemberRow(
        name="Опорные плиты колонн (ориентировочно)",
        member_type="base_plate",
        profile_code="PL16x400x400",
        quantity=plate_qty,
        unit_length_m=0.4,
        total_length_m=round(plate_qty * 0.4, 2),
        surface_area_m2=round(plate_qty * 0.36, 2),
        mass_per_m_kg=round(plate_mass_each / 0.4, 2),
        total_mass_kg=round(plate_qty * plate_mass_each, 1),
    ))

    net_mass = round(sum(r.total_mass_kg for r in rows), 1)
    mass_with_waste = round(net_mass * (1.0 + s.waste_factor_pct / 100.0), 1)
    surface_total = round(sum(r.surface_area_m2 for r in rows), 2)
    footprint = g.width_m * g.length_m
    kg_per_m2 = round(mass_with_waste / max(1.0, footprint), 2)

    # Connectors estimate (preliminary)
    connection_plates = layout.rafter_or_truss_count * 4 + layout.total_column_count
    bolts = layout.rafter_or_truss_count * 32 + layout.purlin_line_count * layout.frame_count * 4 + layout.girt_line_count * layout.frame_count * 4
    anchors = layout.total_column_count * 4

    return SteelCalculationResult(
        members=rows,
        total_steel_mass_net_kg=net_mass,
        total_steel_mass_with_waste_kg=mass_with_waste,
        total_steel_mass_tons=round(mass_with_waste / 1000.0, 3),
        total_surface_area_m2=surface_total,
        steel_per_m2_footprint_kg=kg_per_m2,
        estimated_bolt_count=bolts,
        estimated_anchor_bolt_count=anchors,
        estimated_connection_plate_count=connection_plates,
    )
