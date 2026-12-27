"""Automated Engineering Drawing Generator (v3.0).

Generates live SVG technical drawings directly from BuildingConfiguration + BuildingCalculationResult:
- plan: General layout plan (axes, columns, frames, openings, dimensions, title block)
- elevation: Front elevation with true roof silhouette & openings
- section: Transverse frame section with columns, rafters/trusses & foundation piers

Every drawing includes a SHA-256 geometry_hash so stale drawings can be detected
when building geometry changes.
"""

import hashlib
import json
from datetime import UTC, datetime

from app.schemas.building import BuildingCalculationResult, BuildingConfiguration


def compute_geometry_hash(config: BuildingConfiguration) -> str:
    payload = json.dumps(
        {
            "geometry": config.geometry.model_dump(),
            "roof": config.roof.model_dump(),
            "openings": [o.model_dump() for o in config.openings],
            "structural": config.structural.model_dump(),
        },
        sort_keys=True,
    ).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()[:12]


def _svg_header(w: int, h: int, title: str, config: BuildingConfiguration, geom_hash: str) -> list[str]:
    date_str = datetime.now(UTC).strftime("%Y-%m-%d")
    return [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" style="background:#0B0E13;font-family:monospace">',
        f'<rect x="10" y="10" width="{w - 20}" height="{h - 20}" fill="none" stroke="#334155" stroke-width="1.5"/>',
        f'<text x="24" y="34" fill="#F97316" font-size="14" font-weight="bold">STEELFORM 3D — {title}</text>',
        f'<text x="24" y="52" fill="#94A3B8" font-size="10">Проект: {config.project_name} | Hash: {geom_hash} | {date_str}</text>',
        f'<rect x="{w - 310}" y="{h - 62}" width="294" height="46" fill="#11141A" stroke="#475569" stroke-width="1"/>',
        f'<text x="{w - 300}" y="{h - 44}" fill="#E2E8F0" font-size="9.5">ПРЕДВАРИТЕЛЬНЫЙ ЭСКИЗ (не является РД)</text>',
        f'<text x="{w - 300}" y="{h - 28}" fill="#94A3B8" font-size="9">Требуется проверка инженером | v3.0.0</text>',
    ]


def generate_plan_svg(config: BuildingConfiguration, result: BuildingCalculationResult) -> tuple[str, str]:
    geom_hash = compute_geometry_hash(config)
    g = config.geometry
    W, H = 900, 560
    pad_x, pad_y = 110, 95
    draw_w, draw_h = W - 2 * pad_x, H - 2 * pad_y - 40
    scale = min(draw_w / max(1.0, g.length_m), draw_h / max(1.0, g.width_m))

    ox = (W - g.length_m * scale) / 2.0
    oy = pad_y + (draw_h - g.width_m * scale) / 2.0

    def tx(z_m: float) -> float:
        return ox + (z_m + g.length_m / 2.0) * scale

    def ty(x_m: float) -> float:
        return oy + (x_m + g.width_m / 2.0) * scale

    parts = _svg_header(W, H, "ОБЩИЙ ПЛАН (ОСИ И КОЛОННЫ)", config, geom_hash)

    # Perimeter
    parts.append(
        f'<rect x="{ox:.1f}" y="{oy:.1f}" width="{g.length_m * scale:.1f}" height="{g.width_m * scale:.1f}" '
        'fill="#111827" fill-opacity="0.55" stroke="#94A3B8" stroke-width="2"/>'
    )

    # Transverse frame axes (1..N)
    for fi, z in enumerate(result.layout.frame_z_positions, start=1):
        px = tx(z)
        parts.append(f'<line x1="{px:.1f}" y1="{oy - 28:.1f}" x2="{px:.1f}" y2="{oy + g.width_m * scale + 18:.1f}" stroke="#475569" stroke-dasharray="6,4" stroke-width="1"/>')
        parts.append(f'<circle cx="{px:.1f}" cy="{oy - 36:.1f}" r="10" fill="#11141A" stroke="#F97316" stroke-width="1.2"/>')
        parts.append(f'<text x="{px:.1f}" y="{oy - 32.5:.1f}" fill="#F97316" font-size="9" text-anchor="middle">{fi}</text>')

    # Longitudinal axes (A, B, ...)
    for ci, x in enumerate(result.layout.column_x_positions):
        py = ty(x)
        lbl = chr(65 + (ci % 26))
        parts.append(f'<line x1="{ox - 28:.1f}" y1="{py:.1f}" x2="{ox + g.length_m * scale + 18:.1f}" y2="{py:.1f}" stroke="#475569" stroke-dasharray="6,4" stroke-width="1"/>')
        parts.append(f'<circle cx="{ox - 36:.1f}" cy="{py:.1f}" r="10" fill="#11141A" stroke="#38BDF8" stroke-width="1.2"/>')
        parts.append(f'<text x="{ox - 36:.1f}" y="{py + 3.5:.1f}" fill="#38BDF8" font-size="9" text-anchor="middle">{lbl}</text>')

    # Columns
    for z in result.layout.frame_z_positions:
        for x in result.layout.column_x_positions:
            cx, cy = tx(z), ty(x)
            parts.append(f'<rect x="{cx - 4:.1f}" y="{cy - 4:.1f}" width="8" height="8" fill="#E2E8F0" stroke="#F97316" stroke-width="1"/>')

    # Dimension summary line
    parts.append(
        f'<text x="{W / 2:.1f}" y="{oy + g.width_m * scale + 38:.1f}" fill="#F97316" font-size="11" text-anchor="middle">'
        f'Длина {g.length_m:.1f} м × Ширина {g.width_m:.1f} м | Пролётов: {g.transverse_spans} | Шаг рам: {result.layout.actual_bay_spacing_m:.2f} м</text>'
    )
    parts.append("</svg>")
    return "\n".join(parts), geom_hash


def generate_elevation_svg(config: BuildingConfiguration, result: BuildingCalculationResult) -> tuple[str, str]:
    geom_hash = compute_geometry_hash(config)
    g = config.geometry
    rise = result.roof.rise_m
    ridge_h = g.eave_height_m + rise
    W, H = 900, 480
    scale = min((W - 200) / max(1.0, g.width_m), (H - 180) / max(1.0, ridge_h))
    ox = (W - g.width_m * scale) / 2.0
    base_y = H - 96

    def sx(x: float) -> float:
        return ox + x * scale

    def sy(y: float) -> float:
        return base_y - y * scale

    parts = _svg_header(W, H, "ГЛАВНЫЙ ФАСАД (ТОРЦЕВОЙ +Z)", config, geom_hash)
    parts.append(f'<line x1="60" y1="{base_y:.1f}" x2="{W - 60}" y2="{base_y:.1f}" stroke="#64748B" stroke-width="2"/>')

    rt = config.roof.roof_type
    if rt == "mono" or rt == "flat":
        pts = f"{sx(0):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(ridge_h):.1f} {sx(0):.1f},{sy(g.eave_height_m):.1f}"
    elif rt == "hip":
        pts = f"{sx(0):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(g.eave_height_m):.1f} {sx(0):.1f},{sy(g.eave_height_m):.1f}"
    else:
        pts = f"{sx(0):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(0):.1f} {sx(g.width_m):.1f},{sy(g.eave_height_m):.1f} {sx(g.width_m / 2):.1f},{sy(ridge_h):.1f} {sx(0):.1f},{sy(g.eave_height_m):.1f}"
    parts.append(f'<polygon points="{pts}" fill="#1E293B" stroke="#CBD5E1" stroke-width="2"/>')

    # Front wall openings
    for op in config.openings:
        if op.wall != "front":
            continue
        x0 = sx(op.offset_m - op.width_m / 2.0)
        y0 = sy(op.bottom_m + op.height_m)
        ow = op.width_m * scale
        oh = op.height_m * scale
        fill = "#38BDF8" if op.kind == "window" else "#475569"
        parts.append(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{ow:.1f}" height="{oh:.1f}" fill="{fill}" fill-opacity="0.6" stroke="#F97316" stroke-width="1.4"/>')

    parts.append(f'<text x="36" y="{sy(g.eave_height_m):.1f}" fill="#94A3B8" font-size="10">+{g.eave_height_m:.2f} м</text>')
    parts.append(f'<text x="36" y="{sy(ridge_h):.1f}" fill="#F97316" font-size="10">+{ridge_h:.2f} м</text>')
    parts.append("</svg>")
    return "\n".join(parts), geom_hash


def generate_section_svg(config: BuildingConfiguration, result: BuildingCalculationResult) -> tuple[str, str]:
    geom_hash = compute_geometry_hash(config)
    g = config.geometry
    rise = result.roof.rise_m
    ridge_h = g.eave_height_m + rise
    W, H = 900, 480
    scale = min((W - 200) / max(1.0, g.width_m), (H - 180) / max(1.0, ridge_h))
    ox = (W - g.width_m * scale) / 2.0
    base_y = H - 96

    def sx(x: float) -> float:
        return ox + (x + g.width_m / 2.0) * scale

    def sy(y: float) -> float:
        return base_y - y * scale

    parts = _svg_header(W, H, "ПОПЕРЕЧНЫЙ РАЗРЕЗ (РАМА / ФЕРМА)", config, geom_hash)
    parts.append(f'<line x1="60" y1="{base_y:.1f}" x2="{W - 60}" y2="{base_y:.1f}" stroke="#64748B" stroke-width="2"/>')

    # Columns & foundation piers
    for x in result.layout.column_x_positions:
        px = sx(x)
        is_outer = abs(abs(x) - g.width_m / 2.0) < 0.01
        col_top = g.eave_height_m if is_outer else ridge_h * 0.96
        parts.append(f'<rect x="{px - 10:.1f}" y="{base_y:.1f}" width="20" height="14" fill="#475569" stroke="#94A3B8"/>')
        parts.append(f'<line x1="{px:.1f}" y1="{base_y:.1f}" x2="{px:.1f}" y2="{sy(col_top):.1f}" stroke="#E2E8F0" stroke-width="5"/>')

    # Rafters / Truss chord outline
    hw = g.width_m / 2.0
    if config.structural.system_type == "truss":
        bot_y = g.eave_height_m - 0.6
        parts.append(f'<line x1="{sx(-hw):.1f}" y1="{sy(bot_y):.1f}" x2="{sx(hw):.1f}" y2="{sy(bot_y):.1f}" stroke="#38BDF8" stroke-width="3"/>')
    parts.append(f'<line x1="{sx(-hw):.1f}" y1="{sy(g.eave_height_m):.1f}" x2="{sx(0):.1f}" y2="{sy(ridge_h):.1f}" stroke="#F97316" stroke-width="4"/>')
    parts.append(f'<line x1="{sx(0):.1f}" y1="{sy(ridge_h):.1f}" x2="{sx(hw):.1f}" y2="{sy(g.eave_height_m):.1f}" stroke="#F97316" stroke-width="4"/>')
    parts.append(f'<text x="{W / 2:.1f}" y="{base_y + 38:.1f}" fill="#94A3B8" font-size="10" text-anchor="middle">Схема: {config.structural.system_type} | Колонны: {config.structural.column_profile} | Балки: {config.structural.rafter_profile}</text>')
    parts.append("</svg>")
    return "\n".join(parts), geom_hash
