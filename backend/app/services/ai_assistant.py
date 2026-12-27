"""Data-Grounded AI Engineering Assistant (v3.0).

Analyzes live project configuration & calculation results with ZERO fabricated numbers.
Every recommendation directly cites real project metrics and clearly distinguishes
unverified normative checks from geometric checks.
"""

from typing import Any

from app.schemas.building import BuildingCalculationResult, BuildingConfiguration


def analyze_project_assistant(
    config: BuildingConfiguration,
    result: BuildingCalculationResult,
) -> dict[str, Any]:
    findings: list[dict[str, str]] = []

    # 1. Missing or demo prices
    est = result.cost_estimate_v2 or {}
    missing_count = int(est.get("missing_price_count", 0))
    if missing_count > 0:
        findings.append({
            "severity": "error",
            "area": "Смета",
            "message": f"В смете отсутствует цена для {missing_count} позиций.",
            "action": "Заполните ставки во вкладке «Цены» или импортируйте прайс-лист XLSX/CSV.",
        })
    elif est.get("is_demo_prices"):
        findings.append({
            "severity": "warning",
            "area": "Смета",
            "message": "Используются демонстрационные ориентиры цен (не реальное КП).",
            "action": "Замените прайс-лист в модуле «Закупки» перед отправкой клиенту.",
        })

    # 2. Geometry-Calc-BOM consistency
    if not result.consistency.get("is_consistent", False):
        findings.append({
            "severity": "error",
            "area": "Согласованность",
            "message": "Обнаружено расхождение между геометрией, расчётным ядром и BOM.",
            "action": "Проверьте отчёт ConsistencyValidator.",
        })
    else:
        total_el = result.consistency.get("manifests", {}).get("geometry", {}).get("total_elements", 0)
        findings.append({
            "severity": "info",
            "area": "Согласованность",
            "message": f"Все {total_el} конструктивных элементов согласованы (Geometry = Calc = BOM).",
            "action": "Модель готова к предварительному экспорту.",
        })

    # 3. Structural validation warnings
    for vm in result.validation:
        if vm.severity in ("warning", "error"):
            findings.append({
                "severity": vm.severity,
                "area": "Геометрия / Конструкция",
                "message": vm.message,
                "action": "Скорректируйте параметры пролёта, шага рам или положения проёмов.",
            })

    # 4. Steel intensity check
    kg_m2 = result.steel.steel_per_m2_footprint_kg
    if kg_m2 > 60:
        findings.append({
            "severity": "warning",
            "area": "Металлоёмкость",
            "message": f"Высокая предварительная металлоёмкость: {kg_m2:.1f} кг/м² пола.",
            "action": "Рассмотрите ферменную схему, промежуточную колонну или оптимизацию шага рам.",
        })

    # 5. Transport limit warnings
    for tw in result.panel_optimization.get("transport_warnings", []):
        findings.append({
            "severity": "warning",
            "area": "Логистика панелей",
            "message": tw,
            "action": "Предусмотрите стык/нахлёст или увеличьте лимит транспортировки.",
        })

    # 6. Always honest engineering verification reminder
    findings.append({
        "severity": "warning",
        "area": "Инженерная проверка",
        "message": "Расчёты ULS/SLS, устойчивости, узлов и фундаментов имеют статус NOT VERIFIED.",
        "action": "Перед строительством выполните расчёт в ЛИРА-САПР / SCAD Office / Robot / OpenSees.",
    })

    readiness_score = max(
        0,
        min(
            100,
            100
            - sum(20 for f in findings if f["severity"] == "error")
            - sum(8 for f in findings if f["severity"] == "warning" and f["area"] != "Инженерная проверка"),
        ),
    )

    return {
        "assistant_mode": "deterministic_project_inspector",
        "readiness_score_pct": readiness_score,
        "findings": findings,
        "disclaimer": "Подсказки сформированы на основе фактических данных проекта и не являются нормативным расчётом.",
    }
