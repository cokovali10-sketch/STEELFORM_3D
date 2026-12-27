"""ValidationEngine: checks geometry, structural layout, roof, and opening conflicts."""
import math

from app.schemas.building import BuildingConfiguration, ValidationMessage


def _wall_dimensions(config: BuildingConfiguration, wall: str) -> tuple[float, float]:
    g = config.geometry
    if wall in ("front", "back"):
        return g.width_m, g.eave_height_m
    return g.length_m, g.eave_height_m


def validate_building(config: BuildingConfiguration) -> list[ValidationMessage]:
    messages: list[ValidationMessage] = []
    g = config.geometry
    r = config.roof
    s = config.structural

    # Ridge vs eave consistency
    if r.roof_type == "flat":
        slope_deg = min(max(r.slope_angle_deg, 1.0), 5.0)
        if r.slope_angle_deg > 5.0:
            messages.append(ValidationMessage(
                severity="warning",
                code="FLAT_ROOF_SLOPE_CLAMPED",
                field="roof.slope_angle_deg",
                message="Для плоской кровли с проектным уклоном угол обычно 1–5°. В расчёте принят проектный уклон 2–5°.",
            ))
        min_ridge = g.eave_height_m + (g.width_m / 2.0) * math.tan(math.radians(slope_deg))
        if g.ridge_height_m < g.eave_height_m + 0.05:
            messages.append(ValidationMessage(
                severity="info",
                code="FLAT_ROOF_AUTO_RIDGE",
                field="geometry.ridge_height_m",
                message=f"Высота конька автоматически скорректирована для обеспечения уклона кровли ({min_ridge:.2f} м).",
            ))
    elif g.ridge_height_m <= g.eave_height_m:
        messages.append(ValidationMessage(
            severity="warning",
            code="RIDGE_BELOW_EAVE",
            field="geometry.ridge_height_m",
            message="Высота конька должна быть больше высоты карниза. Расчёт выполнен по углу наклона кровли.",
        ))

    # Transverse span sanity
    span_w = g.width_m / g.transverse_spans
    if span_w > 30.0 and s.system_type == "portal_frame":
        messages.append(ValidationMessage(
            severity="warning",
            code="LARGE_PORTAL_SPAN",
            field="geometry.transverse_spans",
            message=f"Пролёт {span_w:.1f} м велик для сплошной рамной балки. Рекомендуется добавить пролёт или выбрать ферменную систему.",
        ))
    if span_w < 4.0:
        messages.append(ValidationMessage(
            severity="warning",
            code="NARROW_SPAN",
            field="geometry.transverse_spans",
            message=f"Очень узкий поперечный пролёт ({span_w:.1f} м). Проверьте экономическую целесообразность числа колонн.",
        ))

    # Bay spacing check
    bay_count = max(1, round(g.length_m / g.longitudinal_bay_spacing_m))
    actual_bay = g.length_m / bay_count
    if actual_bay > 9.0:
        messages.append(ValidationMessage(
            severity="warning",
            code="WIDE_BAY_SPACING",
            field="geometry.longitudinal_bay_spacing_m",
            message=f"Фактический шаг рам {actual_bay:.2f} м превышает типовые 6–9 м. Требуется усиленный расчёт прогонов и связей.",
        ))

    # Aspect ratio & height warning
    if g.eave_height_m > 12.0:
        messages.append(ValidationMessage(
            severity="info",
            code="TALL_BUILDING",
            field="geometry.eave_height_m",
            message="Высота карниза свыше 12 м: обязательно учтите повышенные ветровые нагрузки и связи по колоннам.",
        ))

    # Openings validation & conflict detection with structural columns
    frame_z = [i * actual_bay for i in range(bay_count + 1)]
    col_x = [i * span_w for i in range(g.transverse_spans + 1)]

    seen_bounds: dict[str, list[tuple[float, float, float, float, str]]] = {
        "front": [], "back": [], "left": [], "right": []
    }

    for op in config.openings:
        wall_w, wall_h = _wall_dimensions(config, op.wall)
        half_w = op.width_m / 2.0
        left_edge = op.offset_m - half_w
        right_edge = op.offset_m + half_w
        top_edge = op.bottom_m + op.height_m

        if left_edge < 0.05 or right_edge > wall_w - 0.05:
            messages.append(ValidationMessage(
                severity="error",
                code="OPENING_OUT_OF_WALL",
                field="openings",
                message=f"Проём «{op.label or op.id}» выходит за пределы стены '{op.wall}' ({wall_w:.1f} м).",
            ))
        if top_edge > wall_h - 0.1:
            messages.append(ValidationMessage(
                severity="warning",
                code="OPENING_NEAR_EAVE",
                field="openings",
                message=f"Проём «{op.label or op.id}» достигает высоты карниза ({top_edge:.2f} м / {wall_h:.1f} м). Проверьте узел опирания балки/ригеля.",
            ))

        # Check conflict with intermediate columns (not wall corners)
        grid_positions = col_x[1:-1] if op.wall in ("front", "back") else frame_z[1:-1]
        for pos in grid_positions:
            if left_edge + 0.08 < pos < right_edge - 0.08:
                messages.append(ValidationMessage(
                    severity="warning",
                    code="OPENING_COLUMN_CLASH",
                    field="openings",
                    message=f"Конфликт: проём «{op.label or op.id}» пересекает ось колонны на отметке {pos:.1f} м.",
                ))
                break

        # Check overlap between openings on the same wall
        for (l2, r2, b2, t2, name2) in seen_bounds[op.wall]:
            overlap_x = left_edge < r2 and right_edge > l2
            overlap_y = op.bottom_m < t2 and top_edge > b2
            if overlap_x and overlap_y:
                messages.append(ValidationMessage(
                    severity="error",
                    code="OPENING_OVERLAP",
                    field="openings",
                    message=f"Пересечение проёмов «{op.label or op.id}» и «{name2}» на стене '{op.wall}'.",
                ))
        seen_bounds[op.wall].append((left_edge, right_edge, op.bottom_m, top_edge, op.label or op.id))

    if not messages:
        messages.append(ValidationMessage(
            severity="info",
            code="VALID_GEOMETRY",
            message="Геометрическая конфигурация корректна. Предварительные проверки пройдены без конфликтов.",
        ))

    return messages
