# TEST_REPORT — Фактический отчёт о тестировании (v4.8.0)

Дата прогона: 2026-12-28

## 1. Prism MCP (`v11.1.0`) — Безопасность и архитектура
- **`backend/app` (43 файла):** **100/100 (Grade A)** — `0 findings` (critical/high/medium/low/info = 0).
- **`frontend/src` (46 файлов):** **100/100 (Grade A)** — `0 findings` (`PRISM-SAST-XSS` в `PlatformV3Modal.tsx` устранён в `cc97189`).
- **Архитектура (`backend/app`):** `43 nodes`, `63 edges`, **`cycles: []`** (0 циклических зависимостей).
- **SCA (`frontend/package-lock.json`):** проинвентаризировано `201` зависимость.

## 2. Backend (Python 3.12 + FastAPI)
- **`python -m ruff check app tests`:** `All checks passed!` (0 ошибок)
- **`python -m pytest -q`:** **61 passed, 0 failed, 0 warnings**

## 3. Frontend (Next.js 15.5.31 + React 19 + Three.js / R3F)
- **`npm.cmd run typecheck` (`tsc --noEmit`):** **0 ошибок**
- **`npm.cmd run build`:** **PASSED** (подтверждено финальной сборкой v4.8.0)
- **ESLint:** не установлен (`eslint` / `eslint-config-next` отсутствуют в `node_modules`).

## 4. Визуальная проверка скриншотов (`docs/screenshots/`)
- `v48_steel_close.png` — крупный план гофрированных сэндвич-панелей, облачного неба (без чёрного круга), фуры, погрузчика, боллардов, козырька, прожекторов, паллет и плит.
- `v48_steel_iso.png` — общий изометрический вид со всеми деталями здания и участка.
- `v47_dark.png` / `v47_light.png` — тёмная и светлая темы, читаемые боковые меню, компас `N/E/S/W`, флагштоки, зенитные фонари и дефлекторы.
- `lt_estimate.png` — светлая тема модального окна `Коммерческая смета v2.0`.

## 5. Честные ограничения
- Конструктивные расчёты носят предварительный характер (`NOT VERIFIED` для нормативной прочности, пожарных и санитарных разрывов).
- Габариты процедурных моделей техники являются ориентировочными (`dimensions_verified: false`).
- Автоматизированный браузерный аудит проводился под **SwiftShader** (программный WebGL).
