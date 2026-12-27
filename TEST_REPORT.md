# TEST_REPORT — Фактический отчёт о тестировании (v4.0.0)

Дата прогона: 2026-12-27

## 1. Backend

- **Ruff (`python -m ruff check app tests`):** `All checks passed!` (0 ошибок)
- **Pytest (`python -m pytest -v`):** **55 passed, 0 failed** (4.11 s)
  - `tests/test_engineering_core.py`: 15 passed (V1)
  - `tests/test_v2_audit.py`: 8 passed (аудит ядра, FFD, СП РК, НДС, CSV-импорт)
  - `tests/test_v2_cost_engine.py`: 4 passed (`Decimal`, сценарии, missing price, `EUR`, API `4.0.0`)
  - `tests/test_cost_validation.py`: 9 passed (ручная сверка, сценарии bottom-up, `PDF/XLSX` сквозная консистентность, property-based тесты)
  - `tests/test_v3_verification.py`: 6 passed (`ConsistencyEngine`, раскрой, 8 профилей, `BFD/FFD`, `IFC4`)
  - `tests/test_v21_procurement.py`: 4 passed (freshness 5 статусов, поставщики/история/неизменяемый снимок сметы, XLSX/CSV предпросмотр, ручной курс и сравнение)
  - `tests/test_v30_platform.py`: 4 passed (SVG-чертежи + `geometry_hash`, MBOM + AI Inspector + честные статусы `NOT VERIFIED`, расширенный `IFC4`)
  - `tests/test_v4_site_studio.py`: 3 passed (каталог 14 процедурных CC0-ассетов, 5 сценариев, безопасный AI-парсер команд и диагностика участка `inspect_site`)
  - *Примечание:* вместе с 2 дополнительными тестами регрессии из предыдущих этапов (включая CV-распознавание фото) общий итог набора pytest — 55 passed.

## 2. Frontend

- **TypeScript (`npm.cmd run typecheck` / `tsc --noEmit`):** **0 errors**
- **Next.js 15.5.31 production build (`npm.cmd run build`):** **PASSED** (`/` — 341 kB, First Load JS 443 kB, `/icon.svg`, compiled in 10.5s)

## 3. Playwright E2E Audit (`channel="msedge"`, SwiftShader WebGL)

Дата прогона: 2026-12-27 (скрипт `verify_v4.py`, живой `http://127.0.0.1:3000` + FastAPI `http://127.0.0.1:8000`)

- **Консольные ошибки (`console_errors`):** `[]` (0)
- **Ошибки страницы (`page_errors`):** `[]` (0)
- **Адаптивность (отсутствие горизонтального переполнения `overflow_x`):**
  - `1920x1080`: `overflow_x: false`
  - `1440x900`: `overflow_x: false`
  - `1024x768`: `overflow_x: false`
  - `390x844`: `overflow_x: false`
- **Проверенные пользовательские сценарии v4.0.0:**
  - Открытие модального окна `Участок v4` (`SiteStudioModal`, 5 вкладок + `Снимок PNG`) — успешно.
  - Загрузка **Сценария A — Коровник** (`summer`/`noon`, силосы, трактор, дорога, фонарь, деревья) — успешно.
  - AI-команда `"Покажи объект зимой"` → ответ `"Сезон переключён на «Зима»."`, визуальное переключение земли и крон деревьев в зимний режим — успешно.
  - Запуск **AI Site Inspector** → возвращён отчёт с дисклеймером `"Визуальная диагностика сцены. Не заменяет нормативную проверку пожарных проездов и санитарных разрывов."` — успешно.
  - Загрузка **Сценария C — Логистический центр** (48×24×8 м, 2 пролёта, фуры, контейнеры, погрузчик) — успешно.
  - Переключение на режим **Ночь** → снижение освещения и свечение фонарного столба с точкой света — успешно.
- **Сохранённые скриншоты (`docs/screenshots/`):**
  - `v4_1440x900.png`
  - `v4_site_modal.png`
  - `v4_dairy_summer.png`
  - `v4_dairy_winter.png`
  - `v4_logistics.png`
  - `v4_logistics_night.png`
