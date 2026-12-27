# STEELFORM 3D — v1.0.0

**Интерактивная инженерная веб-платформа параметрического 3D-проектирования быстровозводимых зданий из металлоконструкций и сэндвич-панелей.**

[![CI](https://github.com/cokovali10-sketch/STEELFORM_3D/actions/workflows/ci.yml/badge.svg)](https://github.com/cokovali10-sketch/STEELFORM_3D/actions/workflows/ci.yml)
[![Release](https://img.shields.io/badge/release-v1.0.0-orange.svg)](https://github.com/cokovali10-sketch/STEELFORM_3D/releases/tag/v1.0.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Скриншоты реального приложения

| Общий вид (1440×900) | 3D-разрез и ферменный цех 48×24 |
|---|---|
| ![Overview](docs/screenshots/overview-desktop.png) | ![Section Cutaway](docs/screenshots/section-clipping.png) |

| Режим «Каркас» (фермы) | Ведомость материалов (6 таблиц) |
|---|---|
| ![Truss Frame](docs/screenshots/truss-frame.png) | ![Specification Modal](docs/screenshots/specification-modal.png) |

## Основные возможности

- **Интерактивный 3D-конструктор (React Three Fiber / Three.js / Drei):**
  - Реальные экструдированные сечения 8 семейств профилей: `IPE`, `HEA`, `HEB`, `RHS`, `SHS`, `CHANNEL`, `ANGLE`, `PIPE`.
  - 5 типов крыш: двускатная (`gable`), односкатная (`mono`), четырёхскатная (`hip` с раздельными трапециями и треугольниками), многоскатная (`multi_slope`), плоская с проектным уклоном (`flat`).
  - Проёмы на всех стенах (ворота, двери, окна, тех. проёмы, вентиляция) с вычетом из площади стен и проверкой пересечений.
  - Режимы `Полный` / `Каркас` / `Панели` / `Прозрачный`, **3D-разрез (Clipping Plane)**, взрыв-схема, пресеты камер, слои видимости и выделение элементов кликом.
- **Инженерное расчётное ядро (Python / FastAPI):**
  - **Geometry–BOM Consistency Engine**: `SteelElementRegistry`, `GeometryManifest`, `CalculationManifest`, `BOMManifest`, `ConsistencyValidator`.
  - **Производственный раскрой металлопроката**: детерминированный 1D `BFD`/`FFD` с учётом пропила (`kerf`), торцовки (`trim`) и деловых остатков.
  - **Оптимизатор сэндвич-панелей**: сравнение стратегий `FFD` vs `BFD`, контроль длины транспортировки.
  - **Сбор нагрузок по нормам РК** (`СП РК EN 1991-1-3/1-4`) для 8 городов Казахстана с честным разделением уровней точности.
- **Коммерческий модуль и экспорт:**
  - Валюты `KZT` / `RUB` / `USD`, НДС, маржа менеджера, сравнение демонстрационных поставщиков и импорт CSV прайс-листов.
  - Экспорт: `PDF` (с 3D-снимком сцены), `XLSX` (многостраничный), `CSV`, `DXF R2000`, `IFC4` (пространственная иерархия + `IfcColumn` + `IfcSlab`), `JSON`.
- **Проекты и UX:**
  - Сохранение/загрузка/дублирование/версионирование в SQLite/SQLAlchemy (PostgreSQL-ready), автосохранение в `localStorage`, Undo/Redo, 4 быстрых шаблона зданий и сравнение вариантов.

## Быстрый старт (Windows PowerShell)

```powershell
# 1. Backend (http://127.0.0.1:8000/docs)
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Frontend (http://127.0.0.1:3000)
cd frontend
npm.cmd ci
npm.cmd run dev
```

Демонстрационная конфигурация: [demo/example-warehouse.json](demo/example-warehouse.json).

## Тестирование

```powershell
# Backend
cd backend
python -m ruff check app tests
python -m pytest -v

# Frontend
cd frontend
npm.cmd run typecheck
npm.cmd run build
```

## Инженерные ограничения

STEELFORM 3D выполняет **параметрическое моделирование и предварительные расчёты** (геометрия, масса, раскрой, ориентировочная стоимость и предварительный сбор нагрузок). Программа **не заменяет** полноценный МКЭ-расчёт несущей способности (`ULS`/`SLS`) и проверку узлов квалифицированным инженером. Подробнее: [CALCULATION_LIMITATIONS.md](CALCULATION_LIMITATIONS.md).

- Демонстрационные цены и поставщики по умолчанию являются условными (`is_demo_prices: true`).
- Экспорт **IFC4** включает пространственную иерархию (`IfcProject` → `IfcBuildingStorey`), колонны (`IfcColumn`) и базовую плиту (`IfcSlab`); стены, кровля и проёмы пока не экспортируются как отдельные IFC-сущности.

## Документация

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [ENGINEERING_METHODS.md](ENGINEERING_METHODS.md)
- [CALCULATION_LIMITATIONS.md](CALCULATION_LIMITATIONS.md)
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [TEST_REPORT.md](TEST_REPORT.md)
- [CHANGELOG.md](CHANGELOG.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [SECURITY.md](SECURITY.md)
- [ROADMAP.md](ROADMAP.md)

## Лицензия

[MIT](LICENSE)
