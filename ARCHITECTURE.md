# ARCHITECTURE — STEELFORM 3D

## Общая схема

STEELFORM 3D построен по модульной архитектуре с чётким разделением между 3D-визуализацией (frontend) и авторитетным расчётным ядром (backend).

```
┌──────────────────────────────────────────┐
│            Next.js 15 Frontend           │
│  ┌─────────────┐  ┌───────────────────┐  │
│  │ Zustand     │  │ R3F 3D Viewport   │  │
│  │ Store       │◄►│ SteelFrame3D      │  │
│  │ + Autosave  │  │ SandwichPanels3D  │  │
│  └──────┬──────┘  │ Openings3D        │  │
│         │         │ DimensionLines3D  │  │
│         ▼         └───────────────────┘  │
│  Typed REST API Client (src/lib/api.ts)  │
└─────────┬────────────────────────────────┘
          │ HTTP JSON / Multipart / Blob
          ▼
┌──────────────────────────────────────────┐
│          FastAPI Backend (Python)        │
│  Routers: calculate / projects /         │
│           exports / drawings             │
│                                          │
│  Engineering Core (app/core/):           │
│   ├─ profiles.py   (Каталог профилей)    │
│   ├─ validation.py (ValidationEngine)    │
│   ├─ roof.py       (RoofGeometryEngine)  │
│   ├─ layout.py     (StructuralLayout)    │
│   ├─ steel.py      (SteelCalculator)     │
│   ├─ panels.py     (PanelCalculator)     │
│   ├─ cost.py       (CostCalculator)      │
│   ├─ spec.py       (SpecificationGen.)   │
│   └─ engine.py     (Unified orchestrator)│
│                                          │
│  Services (app/services/):               │
│   ├─ storage.py        (ProjectStorage)  │
│   ├─ export_service.py (PDF/XLSX/CSV/DXF)│
│   └─ drawing_import.py (DrawingImport)   │
│                                          │
│  Persistence: SQLAlchemy 2 (SQLite / PG) │
└──────────────────────────────────────────┘
```

## Соответствие обязательным модулям

| Концептуальный модуль | Файл реализации |
|---|---|
| `BuildingConfiguration` | `backend/app/schemas/building.py`, `frontend/src/types/building.ts` |
| `GeometryEngine` | `backend/app/core/engine.py`, `roof.py`, `layout.py` |
| `StructuralLayoutEngine` | `backend/app/core/layout.py` |
| `RoofGeometryEngine` | `backend/app/core/roof.py` |
| `PanelCalculator` | `backend/app/core/panels.py` |
| `SteelCalculator` | `backend/app/core/steel.py` |
| `MaterialEstimator` | `backend/app/core/panels.py`, `steel.py` |
| `CostCalculator` | `backend/app/core/cost.py` |
| `DrawingImportService` | `backend/app/services/drawing_import.py` |
| `SpecificationGenerator` | `backend/app/core/spec.py` |
| `ProjectStorage` | `backend/app/services/storage.py`, `app/models/project.py` |
| `ValidationEngine` | `backend/app/core/validation.py` |

## Потоки данных

1. Пользователь меняет параметр в левой панели → `useConfigStore.updateConfig` обновляет состояние, сохраняет снимок в `localStorage` и через debounce (120 мс) отправляет `POST /api/calculate`.
2. 3D-сцена перестраивается мгновенно от локального состояния для плавной работы 60 FPS.
3. Ответ `BuildingCalculationResult` обновляет KPI, сводку стоимости, предупреждения, спецификацию и эффективную высоту конька.
4. При экспорте PDF клиент передаёт снимок WebGL canvas (`toDataURL("image/png")`), который встраивается в коммерческое предложение A4.
