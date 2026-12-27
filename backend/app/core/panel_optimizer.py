"""Advanced Panel Optimization Engine (Phase 3).

Implements 1D/2D cutting-stock optimization with First-Fit-Decreasing (FFD) offcut reuse,
transport length limits (e.g. 12.0 m / 13.6 m truck), effective width, and opening segmentation.
"""
import math
from typing import Any

from app.schemas.building import (
    BuildingConfiguration,
    PanelCalculationResult,
    RoofCalculationResult,
)


def _ffd_cut_stock(
    required_lengths: list[float],
    stock_length: float,
    min_reusable_offcut: float = 0.8,
) -> dict[str, Any]:
    """First-Fit-Decreasing bin packing of panel cuts into supplier stock sheets."""
    if not required_lengths:
        return {
            "stock_bars_used": 0,
            "full_panels": 0,
            "custom_panels": 0,
            "reused_offcuts": 0,
            "total_required_m": 0.0,
            "total_stock_m": 0.0,
            "offcut_m": 0.0,
            "waste_pct": 0.0,
        }

    # Split any piece exceeding stock_length into full stock + remainder
    normalized: list[float] = []
    full_count = 0
    for L in required_lengths:
        rem = L
        while rem > stock_length + 1e-6:
            normalized.append(stock_length)
            full_count += 1
            rem -= stock_length
        if rem > 0.05:
            normalized.append(round(rem, 3))

    # Separate exact full stock matches from custom cuts
    custom_cuts = [x for x in normalized if x < stock_length - 0.05]
    exact_full = len(normalized) - len(custom_cuts)
    custom_cuts.sort(reverse=True)

    # Bins track remaining usable length on each stock panel
    bins: list[float] = []
    reused = 0
    for cut in custom_cuts:
        placed = False
        # First fit into an existing offcut bin
        for idx, avail in enumerate(bins):
            if avail + 1e-6 >= cut:
                bins[idx] = round(avail - cut, 3)
                reused += 1
                placed = True
                break
        if not placed:
            bins.append(round(stock_length - cut, 3))

    stock_used = exact_full + len(bins)
    total_required = round(sum(normalized), 2)
    total_stock = round(stock_used * stock_length, 2)
    offcut_m = round(max(0.0, total_stock - total_required), 2)
    waste_pct = round((offcut_m / total_stock * 100.0) if total_stock > 0 else 0.0, 2)

    return {
        "stock_bars_used": stock_used,
        "full_panels": exact_full,
        "custom_panels": len(custom_cuts),
        "reused_offcuts": reused,
        "total_required_m": total_required,
        "total_stock_m": total_stock,
        "offcut_m": offcut_m,
        "waste_pct": waste_pct,
        "min_reusable_offcut_m": min_reusable_offcut,
    }


def _bfd_cut_stock(required_lengths: list[float], stock_length: float) -> dict[str, Any]:
    """Best-Fit-Decreasing bin packing for strategy comparison."""
    if not required_lengths:
        return {"stock_bars_used": 0, "offcut_m": 0.0, "waste_pct": 0.0, "reused_offcuts": 0}
    normalized: list[float] = []
    for L in required_lengths:
        rem = L
        while rem > stock_length + 1e-6:
            normalized.append(stock_length)
            rem -= stock_length
        if rem > 0.05:
            normalized.append(round(rem, 3))
    custom = sorted((x for x in normalized if x < stock_length - 0.05), reverse=True)
    exact_full = len(normalized) - len(custom)
    bins: list[float] = []
    reused = 0
    for cut in custom:
        best_idx = -1
        best_left = float("inf")
        for idx, avail in enumerate(bins):
            if avail + 1e-6 >= cut and (avail - cut) < best_left:
                best_left = avail - cut
                best_idx = idx
        if best_idx >= 0:
            bins[best_idx] = round(bins[best_idx] - cut, 3)
            reused += 1
        else:
            bins.append(round(stock_length - cut, 3))
    stock_used = exact_full + len(bins)
    total_stock = round(stock_used * stock_length, 2)
    offcut_m = round(max(0.0, total_stock - sum(normalized)), 2)
    return {
        "stock_bars_used": stock_used,
        "offcut_m": offcut_m,
        "waste_pct": round((offcut_m / total_stock * 100.0) if total_stock > 0 else 0.0, 2),
        "reused_offcuts": reused,
    }


def optimize_panels(
    config: BuildingConfiguration,
    roof: RoofCalculationResult,
    panels: PanelCalculationResult,
    max_transport_length_m: float = 12.0,
) -> dict[str, Any]:
    g = config.geometry
    wp = config.panels.wall
    rp = config.panels.roof

    # 1. Wall panel cuts (vertical strips across each wall, simplified opening split)
    wall_cuts: list[float] = []
    wall_segments_3d: list[dict[str, Any]] = []
    wall_defs = [
        ("front", g.width_m, g.eave_height_m),
        ("back", g.width_m, g.eave_height_m),
        ("left", g.length_m, g.eave_height_m),
        ("right", g.length_m, g.eave_height_m),
    ]
    for wall_id, wall_len, wall_h in wall_defs:
        eff_w = max(0.4, wp.effective_width_m)
        n_cols = max(1, math.ceil(wall_len / eff_w))
        ops = [o for o in config.openings if o.wall == wall_id]
        for i in range(n_cols):
            x_center = (i + 0.5) * (wall_len / n_cols)
            # Check if column hits an opening vertically
            hit = None
            for o in ops:
                if (o.offset_m - o.width_m / 2.0) < x_center < (o.offset_m + o.width_m / 2.0):
                    hit = o
                    break
            if hit:
                if hit.bottom_m > 0.15:
                    wall_cuts.append(round(hit.bottom_m, 3))
                top_rem = wall_h - (hit.bottom_m + hit.height_m)
                if top_rem > 0.15:
                    wall_cuts.append(round(top_rem, 3))
            else:
                wall_cuts.append(round(wall_h, 3))
            wall_segments_3d.append({
                "wall": wall_id,
                "offset_m": round(x_center, 3),
                "width_m": round(wall_len / n_cols, 3),
                "has_opening_cut": hit is not None,
            })

    wall_stock_len = min(max_transport_length_m, max(g.eave_height_m, 6.0))
    wall_opt = _ffd_cut_stock(wall_cuts, stock_length=wall_stock_len)
    wall_offcut_m2 = round(wall_opt["offcut_m"] * wp.effective_width_m, 2)
    wall_waste_cost = round(wall_offcut_m2 * config.pricing.wall_panel_per_m2, 2)

    # 2. Roof panel cuts
    roof_cuts: list[float] = []
    for sl in roof.slopes:
        for _ in range(sl.panel_count):
            roof_cuts.append(round(sl.panel_length_m, 3))
    max_roof_len = max((sl.panel_length_m for sl in roof.slopes), default=6.0)
    roof_stock_len = min(max_transport_length_m, max(max_roof_len, 6.0))
    roof_opt = _ffd_cut_stock(roof_cuts, stock_length=roof_stock_len)
    roof_offcut_m2 = round(roof_opt["offcut_m"] * rp.effective_width_m, 2)
    roof_waste_cost = round(roof_offcut_m2 * config.pricing.roof_panel_per_m2, 2)

    transport_warnings: list[str] = []
    if max_roof_len > max_transport_length_m:
        transport_warnings.append(
            f"Длина кровельной панели ({max_roof_len:.2f} м) превышает лимит транспортировки ({max_transport_length_m:.1f} м). "
            "Предусмотрен нахлёст/стык по длине."
        )
    if g.eave_height_m > max_transport_length_m:
        transport_warnings.append(
            f"Высота стены ({g.eave_height_m:.2f} м) превышает лимит транспортировки ({max_transport_length_m:.1f} м). "
            "Необходима горизонтальная разрезка стеновых панелей."
        )

    wall_bfd = _bfd_cut_stock(wall_cuts, wall_stock_len)
    roof_bfd = _bfd_cut_stock(roof_cuts, roof_stock_len)
    strategy_comparison = [
        {"strategy": "FFD (First-Fit Decreasing)", "total_bars": wall_opt["stock_bars_used"] + roof_opt["stock_bars_used"], "offcut_m": round(wall_opt["offcut_m"] + roof_opt["offcut_m"], 2)},
        {"strategy": "BFD (Best-Fit Decreasing)", "total_bars": wall_bfd["stock_bars_used"] + roof_bfd["stock_bars_used"], "offcut_m": round(wall_bfd["offcut_m"] + roof_bfd["offcut_m"], 2)},
    ]

    return {
        "max_transport_length_m": max_transport_length_m,
        "wall": {
            **wall_opt,
            "stock_length_m": round(wall_stock_len, 2),
            "offcut_m2": wall_offcut_m2,
            "waste_cost": wall_waste_cost,
        },
        "roof": {
            **roof_opt,
            "stock_length_m": round(roof_stock_len, 2),
            "offcut_m2": roof_offcut_m2,
            "waste_cost": roof_waste_cost,
        },
        "total_full_panels": wall_opt["full_panels"] + roof_opt["full_panels"],
        "total_custom_panels": wall_opt["custom_panels"] + roof_opt["custom_panels"],
        "total_reused_offcuts": wall_opt["reused_offcuts"] + roof_opt["reused_offcuts"],
        "total_offcut_m": round(wall_opt["offcut_m"] + roof_opt["offcut_m"], 2),
        "total_offcut_m2": round(wall_offcut_m2 + roof_offcut_m2, 2),
        "total_waste_cost": round(wall_waste_cost + roof_waste_cost, 2),
        "overall_waste_pct": round(
            ((wall_opt["offcut_m"] + roof_opt["offcut_m"])
             / max(0.01, wall_opt["total_stock_m"] + roof_opt["total_stock_m"])) * 100.0,
            2,
        ),
        "transport_warnings": transport_warnings,
        "wall_seam_count": len(wall_segments_3d),
        "strategy_comparison": strategy_comparison,
    }
