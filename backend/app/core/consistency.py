"""Geometry-BOM Consistency Engine (V3).

Independently cross-checks three manifests derived from a building calculation:
1. GeometryManifest  — unique element registry (IDs, counts, lengths, profiles, masses)
2. CalculationManifest — authoritative SteelCalculator totals
3. BOMManifest        — SpecificationTables steel rows

Any discrepancy above engineering tolerance is reported explicitly.
"""
from dataclasses import asdict, dataclass
from typing import Any, ClassVar

from app.core.profiles import get_profile
from app.schemas.building import (
    BuildingCalculationResult,
    BuildingConfiguration,
)


@dataclass(frozen=True)
class RegisteredElement:
    element_id: str
    member_type: str
    profile_code: str
    length_m: float
    mass_kg: float
    source_row: str


class SteelElementRegistry:
    """Assigns deterministic unique IDs to every steel member in the project."""

    PREFIX_MAP: ClassVar[dict[str, str]] = {
        "column": "COL",
        "wind_column": "WCL",
        "rafter": "RAF",
        "hip_rafter": "HIP",
        "truss_chord": "TRC",
        "truss_web": "TRW",
        "eave_beam": "EVB",
        "purlin": "PUR",
        "girt": "GRT",
        "bracing": "BRC",
        "base_plate": "PLT",
    }

    def __init__(self, result: BuildingCalculationResult) -> None:
        self.elements: list[RegisteredElement] = []
        counters: dict[str, int] = {}
        for row in result.steel.members:
            prefix = self.PREFIX_MAP.get(row.member_type, "ELM")
            unit_mass = round(row.total_mass_kg / max(1, row.quantity), 3)
            for _ in range(row.quantity):
                idx = counters.get(prefix, 0) + 1
                counters[prefix] = idx
                self.elements.append(RegisteredElement(
                    element_id=f"{prefix}-{idx:03d}",
                    member_type=row.member_type,
                    profile_code=row.profile_code,
                    length_m=row.unit_length_m,
                    mass_kg=unit_mass,
                    source_row=row.name,
                ))

    def to_manifest(self) -> dict[str, Any]:
        by_type: dict[str, int] = {}
        total_len = 0.0
        total_mass = 0.0
        for el in self.elements:
            by_type[el.member_type] = by_type.get(el.member_type, 0) + 1
            total_len += el.length_m
            total_mass += el.mass_kg
        return {
            "total_elements": len(self.elements),
            "unique_ids_count": len({e.element_id for e in self.elements}),
            "total_length_m": round(total_len, 2),
            "total_mass_kg": round(total_mass, 1),
            "counts_by_type": by_type,
            "sample_ids": [e.element_id for e in self.elements[:12]],
        }


def build_calculation_manifest(result: BuildingCalculationResult) -> dict[str, Any]:
    by_type: dict[str, int] = {}
    for row in result.steel.members:
        by_type[row.member_type] = by_type.get(row.member_type, 0) + row.quantity
    return {
        "total_elements": sum(r.quantity for r in result.steel.members),
        "total_length_m": round(sum(r.total_length_m for r in result.steel.members), 2),
        "total_mass_kg": round(result.steel.total_steel_mass_net_kg, 1),
        "counts_by_type": by_type,
    }


def build_bom_manifest(result: BuildingCalculationResult) -> dict[str, Any]:
    rows = result.specification.steel
    by_type: dict[str, int] = {}
    for r in rows:
        by_type[r.item_type] = by_type.get(r.item_type, 0) + int(r.quantity)
    return {
        "total_elements": int(sum(r.quantity for r in rows)),
        "total_length_m": round(sum((r.length_m or 0.0) * r.quantity for r in rows), 2),
        "total_mass_kg": round(sum(r.mass_kg or 0.0 for r in rows), 1),
        "counts_by_type": by_type,
    }


def validate_consistency(
    config: BuildingConfiguration,
    result: BuildingCalculationResult,
    mass_tol_kg: float = 2.0,
    len_tol_m: float = 0.2,
) -> dict[str, Any]:
    """Cross-checks GeometryManifest, CalculationManifest, and BOMManifest."""
    registry = SteelElementRegistry(result)
    geo_m = registry.to_manifest()
    calc_m = build_calculation_manifest(result)
    bom_m = build_bom_manifest(result)

    discrepancies: list[dict[str, Any]] = []
    checks_passed: list[str] = []

    # 1. Unique IDs check
    if geo_m["unique_ids_count"] == geo_m["total_elements"]:
        checks_passed.append("Все конструктивные элементы имеют уникальные ID")
    else:
        discrepancies.append({
            "code": "DUPLICATE_ELEMENT_IDS",
            "message": "Обнаружены дубликаты идентификаторов элементов.",
        })

    # 2. Element count agreement
    if geo_m["total_elements"] == calc_m["total_elements"] == bom_m["total_elements"]:
        checks_passed.append(f"Количество элементов согласовано ({geo_m['total_elements']} шт)")
    else:
        discrepancies.append({
            "code": "ELEMENT_COUNT_MISMATCH",
            "message": f"Расхождение количества: Geo={geo_m['total_elements']}, Calc={calc_m['total_elements']}, BOM={bom_m['total_elements']}",
        })

    # 3. Total length agreement
    len_diff_gb = abs(geo_m["total_length_m"] - bom_m["total_length_m"])
    len_diff_cb = abs(calc_m["total_length_m"] - bom_m["total_length_m"])
    if len_diff_gb <= len_tol_m and len_diff_cb <= len_tol_m:
        checks_passed.append(f"Суммарная длина согласована ({calc_m['total_length_m']} м)")
    else:
        discrepancies.append({
            "code": "LENGTH_MISMATCH",
            "message": f"Расхождение суммарной длины: Geo={geo_m['total_length_m']}, Calc={calc_m['total_length_m']}, BOM={bom_m['total_length_m']}",
        })

    # 4. Total mass agreement
    if abs(geo_m["total_mass_kg"] - calc_m["total_mass_kg"]) <= mass_tol_kg and abs(calc_m["total_mass_kg"] - bom_m["total_mass_kg"]) <= mass_tol_kg:
        checks_passed.append(f"Масса нетто согласована ({calc_m['total_mass_kg']} кг)")
    else:
        discrepancies.append({
            "code": "MASS_MISMATCH",
            "message": f"Расхождение массы: Geo={geo_m['total_mass_kg']}, Calc={calc_m['total_mass_kg']}, BOM={bom_m['total_mass_kg']}",
        })

    # 5. Profile catalog validity
    unknown_profiles = [
        r.profile_code for r in result.steel.members
        if r.member_type != "base_plate" and get_profile(r.profile_code).code != r.profile_code
    ]
    if not unknown_profiles:
        checks_passed.append("Все профили подтверждены в каталоге металлопроката")
    else:
        discrepancies.append({
            "code": "UNKNOWN_PROFILE",
            "message": f"Неизвестные профили: {', '.join(sorted(set(unknown_profiles)))}",
        })

    return {
        "is_consistent": len(discrepancies) == 0,
        "checks_passed": checks_passed,
        "discrepancies": discrepancies,
        "manifests": {
            "geometry": geo_m,
            "calculation": calc_m,
            "bom": bom_m,
        },
        "registry_sample": [asdict(e) for e in registry.elements[:25]],
    }
