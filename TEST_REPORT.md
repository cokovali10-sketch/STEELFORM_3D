# TEST_REPORT — Фактический отчёт о тестировании (v3.0.0)

Дата прогона: 2026-12-27

## 1. Backend

- **Ruff (`python -m ruff check app tests`):** `All checks passed!` (0 ошибок)
- **Pytest (`python -m pytest -v`):** **50 passed, 0 failed, 0 warnings** (2.79 s)
  - `tests/test_engineering_core.py`: 15 passed (V1)
  - `tests/test_v2_audit.py`: 8 passed (аудит ядра, FFD, СП РК, НДС, CSV-импорт)
  - `tests/test_v2_cost_engine.py`: 4 passed (`Decimal`, сценарии, missing price, `EUR`, API `3.0.0`)
  - `tests/test_cost_validation.py`: 9 passed (ручная сверка, сценарии bottom-up, `PDF/XLSX` сквозная консистентность, property-based тесты)
  - `tests/test_v3_verification.py`: 6 passed (`ConsistencyEngine`, раскрой, 8 профилей, `BFD/FFD`, `IFC4`)
  - `tests/test_v21_procurement.py`: 4 passed (freshness 5 статусов, поставщики/история/неизменяемый снимок сметы, XLSX/CSV предпросмотр, ручной курс и сравнение)
  - `tests/test_v30_platform.py`: 4 passed (SVG-чертежи + `geometry_hash`, MBOM + AI Inspector + честные статусы `NOT VERIFIED`, расширенный `IFC4` с `IfcColumn`/`IfcBeam`/`IfcWall`/`IfcSlab`/`IfcPropertySet`)

## 2. Frontend

- **TypeScript (`tsc --noEmit`):** **0 errors**
- **Next.js 15.5.31 production build (`next build`):** **PASSED**
