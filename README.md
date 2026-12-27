# STEELFORM 3D — v2.0.0

**Интерактивная инженерная веб-платформа параметрического 3D-проектирования быстровозводимых зданий из металлоконструкций и сэндвич-панелей.**

- **GitHub репозиторий:** https://github.com/cokovali10-sketch/STEELFORM_3D
- **Релизы:** https://github.com/cokovali10-sketch/STEELFORM_3D/releases

[![CI](https://github.com/cokovali10-sketch/STEELFORM_3D/actions/workflows/ci.yml/badge.svg)](https://github.com/cokovali10-sketch/STEELFORM_3D/actions/workflows/ci.yml)
[![Release](https://img.shields.io/badge/release-v2.0.0-orange.svg)](https://github.com/cokovali10-sketch/STEELFORM_3D/releases/tag/v2.0.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Скриншоты реального приложения

| Общий вид (тёмная тема) | Светлая тема (v2.0) |
|---|---|
| ![Overview Dark](docs/screenshots/overview-desktop.png) | ![Overview Light](docs/screenshots/light-theme-v2.png) |

| Коммерческая смета v2.0 (`Decimal`) | 3D-разрез и ферменный цех 48×24 |
|---|---|
| ![Estimate v2](docs/screenshots/estimate-v2.png) | ![Section Cutaway](docs/screenshots/section-clipping.png) |

| Режим «Каркас» (фермы) | Ведомость материалов (6 таблиц) |
|---|---|
| ![Truss Frame](docs/screenshots/truss-frame.png) | ![Specification Modal](docs/screenshots/specification-modal.png) |

| Командная палитра (`Ctrl+K`) | Мобильная версия (`390×844`) |
|---|---|
| ![Command Palette](docs/screenshots/command-palette-v2.png) | ![Mobile](docs/screenshots/mobile-responsive.png) |

---

## Полная инструкция по запуску проекта

### 1. Системные требования

- **Git**
- **Python 3.11+** (проверено на `3.12.4`)
- **Node.js 20+** и **npm** (проверено на `v24.20.0`)
- Современный браузер с поддержкой **WebGL 2.0** (Chrome, Edge, Firefox)

### 2. Клонирование репозитория

```bash
git clone https://github.com/cokovali10-sketch/STEELFORM_3D.git
cd STEELFORM_3D
```

### 3. Запуск Backend (FastAPI)

Откройте **первый терминал**:

```powershell
# Windows PowerShell
cd backend
copy .env.example .env

# Рекомендуется виртуальное окружение (можно пропустить, если зависимости ставите глобально)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Для **Linux / macOS**:

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Проверка работы backend:
- Health-check: http://127.0.0.1:8000/api/health
- Swagger UI (документация API): http://127.0.0.1:8000/docs

### 4. Запуск Frontend (Next.js)

Откройте **второй терминал**:

```powershell
# Windows PowerShell (на Windows можно использовать npm.cmd, если PowerShell блокирует npm.ps1)
cd frontend
copy .env.example .env.local
npm.cmd ci
npm.cmd run dev
```

Для **Linux / macOS**:

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```

Откройте приложение в браузере: **http://localhost:3000**

### 5. Production-сборка и запуск Frontend

```powershell
cd frontend
npm.cmd run build
npm.cmd run start -- -H 127.0.0.1 -p 3000
```

### 6. Запуск тестов и проверок качества

```powershell
# Backend (Ruff + Pytest)
cd backend
python -m ruff check app tests
python -m pytest -v

# Frontend (TypeScript strict + Next.js build)
cd ../frontend
npm.cmd run typecheck
npm.cmd run build
```

### 7. Переменные окружения

- `backend/.env`:
  - `STEELFORM_DATABASE_URL` — строка подключения SQLAlchemy (по умолчанию `sqlite:///./steelform.db`). Для PostgreSQL: `postgresql+psycopg2://user:password@localhost:5432/steelform`.
- `frontend/.env.local`:
  - `NEXT_PUBLIC_API_URL` — URL backend API (по умолчанию `http://127.0.0.1:8000`).

### 8. Демонстрационный проект и частые проблемы

- Готовый пример конфигурации: [demo/example-warehouse.json](demo/example-warehouse.json).
- **PowerShell `PSSecurityException` при запуске `npm`:** используйте `npm.cmd` вместо `npm`.
- **Нет данных в правой панели / ошибка связи с API:** убедитесь, что backend запущен на порту `8000` и отвечает по адресу `http://127.0.0.1:8000/api/health`.
- **Порт 3000 или 8000 занят:** завершите старый процесс или передайте другой порт (`--port 8001` / `-p 3001`) и обновите `NEXT_PUBLIC_API_URL`.

---

## Основные возможности

- **3D-конструктор (React Three Fiber / Three.js / Drei):** реальные экструдированные сечения 8 семейств профилей (`IPE`, `HEA`, `HEB`, `RHS`, `SHS`, `CHANNEL`, `ANGLE`, `PIPE`), 5 типов крыш (`gable`, `mono`, `hip`, `multi_slope`, `flat`), проёмы с вычетом площади и проверкой пересечений, режимы `Полный` / `Каркас` / `Панели` / `Прозрачный`, **3D-разрез (Clipping Plane)**, взрыв-схема, пресеты камер и слои.
- **Cost Estimation Engine v2.0 (`Decimal`):** точные денежные вычисления `ROUND_HALF_UP`, валюты `KZT` / `RUB` / `USD` / `EUR`, формулы по каждой позиции, источники цен (`user_price` / `demo_placeholder` / `missing`), список исключённых статей, 3 сценария (`min / base / max`), диаграмма структуры стоимости.
- **Инженерное ядро:** `Geometry–BOM Consistency Engine`, производственный раскрой металлопроката `BFD`/`FFD` с пропилом и торцовкой, мульти-стратегическая оптимизация сэндвич-панелей, предварительный сбор нагрузок по нормам РК (`СП РК EN 1991-1-3/1-4`).
- **Экспорт:** `PDF` (с 3D-снимком сцены), `XLSX`, `CSV`, `DXF R2000`, `IFC4` (`IfcProject → IfcBuildingStorey → IfcColumn / IfcSlab`), `JSON`.
- **UX:** светлая и тёмная темы, `Command Palette (Ctrl+K)`, тост-уведомления, `ErrorBoundary`, `Undo/Redo (Ctrl+Z / Ctrl+Shift+Z)`, 4 шаблона зданий, сравнение вариантов, автосохранение и версионирование проектов в SQLite.

## Инженерные ограничения

STEELFORM 3D выполняет **параметрическое моделирование и предварительные расчёты**. Программа **не заменяет** МКЭ-расчёт несущей способности (`ULS`/`SLS`), устойчивости, узлов и фундаментов квалифицированным инженером. Подробнее: [CALCULATION_LIMITATIONS.md](CALCULATION_LIMITATIONS.md).

## Документация

[ARCHITECTURE.md](ARCHITECTURE.md) · [ENGINEERING_METHODS.md](ENGINEERING_METHODS.md) · [CALCULATION_LIMITATIONS.md](CALCULATION_LIMITATIONS.md) · [API_DOCUMENTATION.md](API_DOCUMENTATION.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [TEST_REPORT.md](TEST_REPORT.md) · [CHANGELOG.md](CHANGELOG.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [ROADMAP.md](ROADMAP.md)

## Лицензия

[MIT](LICENSE)
