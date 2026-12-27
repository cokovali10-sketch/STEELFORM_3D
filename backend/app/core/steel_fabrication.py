"""Advanced Steel Fabrication Cutting-Stock Engine (V3).

Deterministic 1D bin-packing per steel profile with:
- Available rolling-mill stock lengths (default [6.0, 9.0, 12.0] m)
- Blade kerf width (default 3.0 mm)
- Technological end-trim allowance (default 15.0 mm per stock bar)
- Minimum reusable offcut threshold (default 0.8 m)
- Automatic comparison of First-Fit-Decreasing (FFD) vs Best-Fit-Decreasing (BFD)
"""
from typing import Any

from app.schemas.building import BuildingCalculationResult


def _pack_profile(
    pieces: list[tuple[str, float]],
    stock_length: float,
    kerf_m: float,
    trim_m: float,
    min_reusable_m: float,
    strategy: str = "BFD",
) -> dict[str, Any]:
    usable_stock = stock_length - trim_m
    ordered = sorted(pieces, key=lambda x: (-x[1], x[0]))

    bars: list[dict[str, Any]] = []
    # Each bar tracks cuts, kerf loss, remaining length
    for elem_id, raw_len in ordered:
        # Split oversized pieces longer than usable_stock
        rem_len = raw_len
        segments: list[tuple[str, float]] = []
        part_idx = 1
        while rem_len > usable_stock + 1e-6:
            segments.append((f"{elem_id}.p{part_idx}", round(usable_stock, 4)))
            rem_len -= usable_stock
            part_idx += 1
        if rem_len > 0.01:
            seg_label = elem_id if part_idx == 1 else f"{elem_id}.p{part_idx}"
            segments.append((seg_label, round(rem_len, 4)))

        for seg_id, seg_len in segments:
            chosen_idx = -1
            best_leftover = float("inf")
            for idx, bar in enumerate(bars):
                extra_kerf = kerf_m if bar["cuts"] else 0.0
                needed = seg_len + extra_kerf
                if bar["remaining"] + 1e-6 >= needed:
                    leftover = bar["remaining"] - needed
                    if strategy == "FFD":
                        chosen_idx = idx
                        break
                    if leftover < best_leftover:
                        best_leftover = leftover
                        chosen_idx = idx
            if chosen_idx >= 0:
                b = bars[chosen_idx]
                extra_kerf = kerf_m if b["cuts"] else 0.0
                b["cuts"].append({"id": seg_id, "length_m": round(seg_len, 3)})
                b["kerf_loss_m"] = round(b["kerf_loss_m"] + extra_kerf, 4)
                b["remaining"] = round(max(0.0, b["remaining"] - seg_len - extra_kerf), 4)
            else:
                bars.append({
                    "stock_length_m": stock_length,
                    "trim_m": trim_m,
                    "cuts": [{"id": seg_id, "length_m": round(seg_len, 3)}],
                    "kerf_loss_m": 0.0,
                    "remaining": round(max(0.0, usable_stock - seg_len), 4),
                })

    total_stock_m = round(len(bars) * stock_length, 3)
    total_part_m = round(sum(c["length_m"] for b in bars for c in b["cuts"]), 3)
    total_kerf_m = round(sum(b["kerf_loss_m"] for b in bars), 4)
    total_trim_m = round(len(bars) * trim_m, 4)
    total_offcut_m = round(sum(b["remaining"] for b in bars), 3)
    reusable_offcut_m = round(sum(b["remaining"] for b in bars if b["remaining"] >= min_reusable_m), 3)
    scrap_m = round(max(0.0, total_stock_m - total_part_m - reusable_offcut_m), 3)
    waste_pct = round((scrap_m / total_stock_m * 100.0) if total_stock_m > 0 else 0.0, 2)
    cut_count = sum(len(b["cuts"]) for b in bars)

    for i, b in enumerate(bars, start=1):
        b["bar_index"] = i
        b["reusable"] = b["remaining"] >= min_reusable_m

    return {
        "strategy": strategy,
        "stock_length_m": stock_length,
        "bars_used": len(bars),
        "cut_count": cut_count,
        "total_stock_m": total_stock_m,
        "total_parts_m": total_part_m,
        "total_kerf_m": total_kerf_m,
        "total_trim_m": total_trim_m,
        "total_offcut_m": total_offcut_m,
        "reusable_offcut_m": reusable_offcut_m,
        "scrap_m": scrap_m,
        "waste_pct": waste_pct,
        "bars": bars[:12],  # Compact sample for API response; full stats preserved above
    }


def calculate_steel_cutting_plan(
    result: BuildingCalculationResult,
    stock_lengths_m: list[float] | None = None,
    kerf_mm: float = 3.0,
    trim_mm: float = 15.0,
    min_reusable_offcut_m: float = 0.8,
) -> dict[str, Any]:
    available_stocks = sorted(stock_lengths_m or [6.0, 9.0, 12.0])
    kerf_m = max(0.0, kerf_mm) / 1000.0
    trim_m = max(0.0, trim_mm) / 1000.0

    # Group pieces by profile (exclude base plates which are cut from sheet steel)
    grouped: dict[str, list[tuple[str, float]]] = {}
    for row in result.steel.members:
        if row.member_type == "base_plate":
            continue
        code = row.profile_code
        bucket = grouped.setdefault(code, [])
        for i in range(1, row.quantity + 1):
            bucket.append((f"{code}-{len(bucket) + 1:03d}", row.unit_length_m))

    profile_plans: list[dict[str, Any]] = []
    for code, pieces in sorted(grouped.items()):
        best: dict[str, Any] | None = None
        for stock_len in available_stocks:
            for strat in ("BFD", "FFD"):
                cand = _pack_profile(pieces, stock_len, kerf_m, trim_m, min_reusable_offcut_m, strat)
                if best is None or (cand["waste_pct"], cand["bars_used"]) < (best["waste_pct"], best["bars_used"]):
                    best = cand
        if best is not None:
            profile_plans.append({"profile_code": code, "piece_count": len(pieces), **best})

    total_stock_all = round(sum(p["total_stock_m"] for p in profile_plans), 2)
    total_parts_all = round(sum(p["total_parts_m"] for p in profile_plans), 2)
    total_reusable_all = round(sum(p["reusable_offcut_m"] for p in profile_plans), 2)
    total_scrap_all = round(sum(p["scrap_m"] for p in profile_plans), 2)
    total_cuts_all = sum(p["cut_count"] for p in profile_plans)
    total_bars_all = sum(p["bars_used"] for p in profile_plans)

    return {
        "kerf_mm": kerf_mm,
        "trim_mm": trim_mm,
        "min_reusable_offcut_m": min_reusable_offcut_m,
        "available_stock_lengths_m": available_stocks,
        "total_bars_used": total_bars_all,
        "total_cuts": total_cuts_all,
        "total_stock_m": total_stock_all,
        "total_parts_m": total_parts_all,
        "total_reusable_offcut_m": total_reusable_all,
        "total_scrap_m": total_scrap_all,
        "overall_waste_pct": round((total_scrap_all / total_stock_all * 100.0) if total_stock_all > 0 else 0.0, 2),
        "profiles": profile_plans,
    }
