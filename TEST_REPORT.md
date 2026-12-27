# TEST_REPORT — Фактический отчёт о тестировании (v2.0.0)

Дата прогона: 2026-12-27

## 1. Backend

- **Ruff (`python -m ruff check app tests`):** `All checks passed!` (0 ошибок)
- **Pytest (`python -m pytest -v`):** **33 passed, 0 failed, 0 warnings** (2.68 s)
  - `tests/test_engineering_core.py`: 15 passed (V1)
  - `tests/test_v2_audit.py`: 8 passed (аудит ядра, FFD, СП РК, НДС, CSV-импорт)
  - `tests/test_v2_cost_engine.py`: 4 passed (`Decimal` инварианты, сценарии, missing price, `EUR`, API `2.0.0`)
  - `tests/test_v3_verification.py`: 6 passed (`ConsistencyEngine`, `steel_fabrication`, 8 профилей, `BFD/FFD`, `IFC4`)

## 2. Frontend

- **TypeScript (`tsc --noEmit`):** **0 errors**
- **Next.js 15.5.31 production build (`next build`):** **PASSED** (`/` — 429 kB First Load JS)

## 3. Playwright E2E (Microsoft Edge Headless + WebGL)

- **6 разрешений без горизонтального переполнения (`overflow_x: false`):**
  - `1920×1080`, `1440×900`, `1024×768`, `768×1024`, `390×844`, `360×800`
- **Консольные ошибки (`console_errors`):** **0**
- **Ошибки страницы (`page_errors`):** **0**
- **Проверенные сценарии v2.0:**
  - Модальное окно «Смета v2.0» (`Decimal(ROUND_HALF_UP)`, диаграмма, 3 сценария, формулы, источники): **OK** (`docs/screenshots/estimate-v2.png`)
  - `Command Palette (Ctrl+K)`: **OK** (`docs/screenshots/command-palette-v2.png`)
  - Светлая тема (`[data-theme="light"]`): **OK** (`docs/screenshots/light-theme-v2.png`)
