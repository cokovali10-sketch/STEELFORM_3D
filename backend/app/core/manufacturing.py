"""Manufacturing BOM & Production Workflow Module (v3.0)."""

from typing import Any

from app.schemas.building import BuildingCalculationResult

WORKFLOW_STAGES = [
    "Planned",
    "Approved",
    "In Production",
    "Quality Control",
    "Ready",
    "Shipped",
    "Installed",
]

OPERATIONS_BY_TYPE: dict[str, list[str]] = {
    "column": ["Резка", "Сверление", "Сварка базы/ребер", "Дробеструй/АКЗ"],
    "wind_column": ["Резка", "Сверление", "АКЗ"],
    "rafter": ["Резка", "Сверление фланцев", "Сварка", "АКЗ"],
    "hip_rafter": ["Резка (косой рез)", "Сварка", "АКЗ"],
    "truss_chord": ["Резка", "Сборка в кондукторе", "Сварка", "АКЗ"],
    "truss_web": ["Резка", "Подгонка", "Сварка"],
    "eave_beam": ["Резка", "Сверление", "АКЗ"],
    "purlin": ["Резка", "Сверление", "Грунт"],
    "girt": ["Резка", "Сверление", "Грунт"],
    "bracing": ["Резка", "Сверление фасонок", "Грунт"],
    "base_plate": ["Плазменная резка", "Сверление анкеров"],
}


def build_manufacturing_plan(result: BuildingCalculationResult) -> dict[str, Any]:
    mbom_rows: list[dict[str, Any]] = []
    mass_by_type: dict[str, float] = {}
    batch_idx = 1

    for row in result.steel.members:
        ops = OPERATIONS_BY_TYPE.get(row.member_type, ["Резка", "Контроль"])
        batch = f"B-{batch_idx:02d}"
        if row.quantity >= 12:
            batch_idx += 1
        mass_by_type[row.member_type] = round(mass_by_type.get(row.member_type, 0.0) + row.total_mass_kg, 1)
        mbom_rows.append({
            "mark": f"{row.member_type.upper()[:4]}-{batch}",
            "name": row.name,
            "member_type": row.member_type,
            "profile_code": row.profile_code,
            "quantity": row.quantity,
            "unit_length_m": row.unit_length_m,
            "total_mass_kg": row.total_mass_kg,
            "operations": ops,
            "coating": "Грунт-эмаль ПУ (предварительно)",
            "batch": batch,
            "status": "Planned",
        })

    return {
        "workflow_stages": WORKFLOW_STAGES,
        "total_items": sum(r["quantity"] for r in mbom_rows),
        "total_mass_kg": round(sum(r["total_mass_kg"] for r in mbom_rows), 1),
        "mass_by_type": [
            {"type": k, "mass_kg": v} for k, v in sorted(mass_by_type.items(), key=lambda x: -x[1])
        ],
        "mbom": mbom_rows,
        "note": "Автоматическая ведомость заготовок. Не управляет станками ЧПУ напрямую.",
    }
