# API Documentation — STEELFORM 3D

Базовый URL (локально): `http://127.0.0.1:8000`  
Интерактивная документация Swagger UI: `http://127.0.0.1:8000/docs`

## Служебные и расчётные эндпоинты

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/health` | Health-check сервиса (`status`, `version`). |
| `POST` | `/api/calculate` | Полный расчёт здания (`BuildingConfiguration` → `BuildingCalculationResult`, включая `consistency`, `steel_fabrication`, `panel_optimization`, `structural_readiness`, `commercial`). |
| `GET` | `/api/catalog/profiles` | Каталог стальных профилей (8 семейств). |
| `GET` | `/api/catalog/prices` | Базовый демонстрационный прайс-лист. |
| `GET` | `/api/catalog/kz-cities` | Справочные пресеты городов РК (снеговые/ветровые районы). |
| `GET` | `/api/defaults/config` | Базовая конфигурация промышленного здания. |
| `POST` | `/api/commercial/import-prices` | Загрузка `CSV (key;value)` прайс-листа (лимит 2 МБ). |

## Управление проектами

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/projects` | Список сохранённых проектов. |
| `POST` | `/api/projects` | Создание нового проекта (версия 1). |
| `GET` | `/api/projects/{id}` | Получение проекта. |
| `PUT` | `/api/projects/{id}` | Обновление проекта с записью новой версии в историю. |
| `POST` | `/api/projects/{id}/duplicate` | Дублирование проекта. |
| `DELETE` | `/api/projects/{id}` | Удаление проекта и истории версий. |
| `GET` | `/api/projects/{id}/versions` | История версий проекта. |

## Импорт чертежей

| Метод | Путь | Описание |
|---|---|---|
| `POST` | `/api/drawings/analyze` | Анализ `PNG`, `JPG`, `WEBP`, `PDF`, `SVG`, `DXF` (лимит 15 МБ) с опциональным параметром `known_length_m`. |

## Экспорт

| Метод | Путь | Формат |
|---|---|---|
| `POST` | `/api/export/pdf` | `application/pdf` (принимает `{ config, snapshot_base64 }`). |
| `POST` | `/api/export/xlsx` | Многостраничный Excel (`OpenXML`). |
| `POST` | `/api/export/csv` | CSV (`UTF-8 with BOM`, разделитель `;`). |
| `POST` | `/api/export/dxf` | DXF `R2000` (оси рам, колонны, периметр). |
| `POST` | `/api/export/ifc` | IFC4 STEP (`IfcProject` → `IfcBuildingStorey` → `IfcColumn`, `IfcSlab`). |
| `POST` | `/api/export/json` | Полный JSON-дамп конфигурации и расчёта. |
