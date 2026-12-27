# TEST_REPORT — Фактический отчёт о тестировании (v4.1.0)

Дата прогона: 2026-12-27

## 1. Backend

- **Ruff (`python -m ruff check app tests`):** `All checks passed!` (0 ошибок)
- **Pytest (`python -m pytest -v`):** **61 passed, 0 failed, 0 warnings** (3.89 s)
  - `tests/test_engineering_core.py`: 15 passed (V1)
  - `tests/test_v2_audit.py`: 8 passed (аудит ядра, FFD, СП РК, НДС, CSV-импорт)
  - `tests/test_v2_cost_engine.py`: 4 passed (`Decimal`, сценарии, missing price, `EUR`, API `4.1.0`)
  - `tests/test_cost_validation.py`: 9 passed (ручная сверка, сценарии bottom-up, `PDF/XLSX` сквозная консистентность, property-based тесты)
  - `tests/test_v3_verification.py`: 6 passed (`ConsistencyEngine`, раскрой, 8 профилей, `BFD/FFD`, `IFC4`)
  - `tests/test_v21_procurement.py`: 4 passed (freshness 5 статусов, поставщики/история/неизменяемый снимок сметы, XLSX/CSV предпросмотр, ручной курс и сравнение)
  - `tests/test_v30_platform.py`: 4 passed (SVG-чертежи + `geometry_hash`, MBOM + AI Inspector + честные статусы `NOT VERIFIED`, расширенный `IFC4`)
  - `tests/test_drawing_cv.py`: 2 passed (CV-извлечение контура/осей/проёмов, RGBA/шум/освещение)
  - `tests/test_v4_site_studio.py`: 3 passed (v4.0: 14 базовых ассетов, 5 сценариев, AI-команды, инспектор)
  - `tests/test_v41_environment.py`: 6 passed (v4.1: 11 HDRI без фиктивных URL, 27 ассетов с `dimensions_verified=False`, материалы/камеры, валидация рельефа, контекстный AI с подтверждением + 3 варианта окружения + инспектор, реальный PDF-экспорт презентации)

## 2. Frontend

- **TypeScript (`npm.cmd run typecheck` / `tsc --noEmit`):** **0 errors**
- **Next.js 15.5.31 production build (`npm.cmd run build`):** **PASSED** (`/` — 374 kB, First Load JS 477 kB, `/icon.svg`, compiled in 10.0s)

## 3. Playwright E2E Audit (`channel="msedge"`, SwiftShader WebGL)

Дата прогона: 2026-12-27 (живой `http://127.0.0.1:3000` + FastAPI `http://127.0.0.1:8000`)

- **Консольные ошибки (`console_errors`):** `[]` (0)
- **Ошибки страницы (`page_errors`):** `[]` (0)
- **Адаптивность (`overflow_x`):**
  - `1920x1080`: `false`
  - `1440x900`: `false`
  - `1024x768`: `false`
  - `390x844`: `false`
- **Фактические `gl.info` метрики (SwiftShader, Medium):** `Draw Calls: 229 | Triangles: 4 640 | Geometries: 241 | Textures: 9`
- **Проверенные сценарии v4.1.0:**
  - HDRI Clear Sky и Golden Hour с реальным `PMREMGenerator` и `ACESFilmicToneMapping` — успешно.
  - Редактор рельефа (`Холмы` + интерактивная карта высот + backend-валидация `-2.75..2.75 м, 11°`) — успешно.
  - Библиотека ассетов (27 процедурных CC0-ассетов + поиск + категории + загрузка `.glb`/`.gltf`) — успешно.
  - Вкладка `Презентация` (PNG/JPEG/PDF + 4 профиля графики + живые `gl.info` метрики) — успешно.
  - AI-команда с `requires_confirmation: true` и предпросмотром плана (`ai_preview: true`) — успешно.
- **Исправленная при визуальной проверке проблема:** добавлен `key` на `meshStandardMaterial` в `TerrainMesh` для гарантированной перекомпиляции шейдера при переключении режима `Карта высот` (`vertexColors`).

## 4. Сохранённые скриншоты (`docs/screenshots/`)
- `v41_hdri_clear.png`
- `v41_hdri_modal.png`
- `v41_golden_hour.png`
- `v41_terrain_modal.png`
- `v41_terrain_hills.png`
- `v41_assets_modal.png`
- `v41_presentation_modal.png`
