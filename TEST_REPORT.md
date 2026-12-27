# TEST_REPORT — Фактический отчёт о тестировании (V3)

Дата прогона: 2026-12-27

## 1. Backend Unit & Integration Tests (`pytest`)

Команда: `python -m pytest -v` (`D:\Portfolio_Projects\STEELFORM_3D\backend`)

Результат: **29 passed, 0 failed, 0 warnings** (2.39 s)

- V1 (`tests/test_engineering_core.py`): 15 passed.
- V2 (`tests/test_v2_audit.py`): 8 passed.
- V3 (`tests/test_v3_verification.py`): 6 passed:
  - `test_consistency_engine_default_and_all_roof_types` (все 5 типов кровли, уникальные ID, Geo == Calc == BOM).
  - `test_consistency_engine_detects_tampered_bom` (намеренное искажение BOM корректно выявляется).
  - `test_steel_fabrication_cutting_stock_invariants_and_determinism` (детерминированность + закон сохранения `parts + reusable + scrap == stock`).
  - `test_all_eight_profile_families_in_catalog` (`IPE`, `HEA`, `HEB`, `RHS`, `SHS`, `ANGLE`, `CHANNEL`, `PIPE`).
  - `test_panel_optimizer_multi_strategy_comparison` (`FFD` vs `BFD`).
  - `test_ifc4_export_valid_step_structure` (`ISO-10303-21`, `IFC4`, последовательная нумерация `#1..#N`).

## 2. Frontend Checks

- `npm.cmd run typecheck` (`tsc --noEmit`): **PASSED (0 errors)**.
- `npm.cmd run build` (Next.js 15.5.31): **PASSED**.

## 3. Ruff Lint (`backend`)

- `python -m ruff check --fix app tests`: автоисправлено суммарно 39 замечаний.
- Оставшиеся 20 замечаний: стандартные FastAPI `B008` (`Depends`/`File`), `RUF012` (`PREFIX_MAP`), `DTZ005` и `BLE001` в сервисах импорта/экспорта.

## 4. Поддерживаемые инженерные интеграции

| Формат / ПО | Статус | Примечание |
|---|---|---|
| **IFC4 (STEP)** | Реализован напрямую | `POST /api/export/ifc` — пространственная иерархия, `IfcColumn`, `IfcSlab` |
| **DXF (R2000)** | Реализован напрямую | `POST /api/export/dxf` — оси рам, колонны, периметр |
| **XLSX / CSV / PDF / JSON** | Реализованы напрямую | Включая 3D-снимок сцены в PDF |
| **STEP (геометрический CAD)** | Требует внешнего ПО | Конвертация через FreeCAD / OpenCASCADE |
| **OpenSees / Robot / SCAD / ЛИРА-САПР** | Требует внешнего ПО | Экспорт расчётных схем запланирован в V4 |
