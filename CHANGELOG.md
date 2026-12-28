# Changelog

## [4.0.0] — 2026-12-27

**STEELFORM 3D v4.0 — Site & Environment Studio.**

### Added
- **Site & Environment Engine (`backend/app/core/site_engine.py`, `backend/app/routers/site_v4.py`):** каталог из 14 процедурных 3D-ассетов (`CC0`, реальные габариты), **5 реалистичных сценариев** (`Коровник`, `Склад сельхозтехники`, `Логистический центр`, `Автомойка / СТО`, `Производственный цех зима/ночь`).
- **3D-рендер участка (`SiteEnvironment3D.tsx`)** внутри единого WebGL `<Canvas>`: границы участка, сезонная земля (`Лето`/`Осень`/`Зима`/`Весна`), дороги (`асфальт`/`бетон`/`щебень`) с разметкой, парковки с полосами машиномест, сезонные деревья, техника (трактор, прицеп, силосы, погрузчик, автокран, фура 16.5м, грузовик, седан, SUV, контейнер 40ft, опоры освещения со светом ночью, забор).
- **Время суток и освещение:** `morning`, `noon`, `evening`, `golden`, `sunset`, `night` — независимо от сезона!
- **AI Site Design Assistant (`POST /api/v4/ai/site-command`)**: безопасное преобразование естественных команд на русском/английском в типизированные операции (без `eval`).
- **AI Site Inspector (`POST /api/v4/site/inspect`)**: проверка выходов за границы участка и визуальных пересечений со зданием.
- **Site Studio v4.0 UI (`SiteStudioModal.tsx`)** + экспорт презентационного **PNG-снимка**.
- **3 новых теста (`tests/test_v4_site_studio.py`)** + регрессия всех предыдущих: **55 passed, 0 failed**.
- `ASSET_LICENSES.md`.

## [3.0.0] — 2026-12-27

**STEELFORM 3D v3.0 — Complete Engineering, BIM, Manufacturing & Commercial Platform.**

### Added
- **Automated Engineering Drawing Generator (`backend/app/services/drawings_gen.py`):** генерация живых SVG-чертежей прямо из текущей модели — `Общий план` (оси 1..N / A..M, колонны, основная надпись), `Фасад (+Z)` и `Поперечный разрез` (колонны, рама/ферма, фундаментные опоры) с SHA-256 `geometry_hash` для отслеживания устаревших чертежей.
- **Manufacturing BOM & Workflow (`backend/app/core/manufacturing.py`):** ведомость заготовок с марками, операциями (`Резка`, `Сверление`, `Сварка`, `АКЗ`), партиями и 7 этапами жизненного цикла (`Planned → Approved → In Production → Quality Control → Ready → Shipped → Installed`).
- **Data-Grounded AI Engineering Inspector (`backend/app/services/ai_assistant.py`):** детерминированный анализ проекта по фактическим данным (проверка цен, `Geometry–Calc–BOM`, предупреждения пролётов/проёмов, металлоёмкость, лимиты доставки, индекс готовности).
- **Extended IFC4 BIM Export (`backend/app/services/ifc_export.py`):** добавлены `IfcBeam`, 4 периметральные стены `IfcWall` и `IfcPropertySet` (`STEELFORM_Structural`) в дополнение к `IfcColumn` и `IfcSlab`.
- **Доска статуса инженерных проверок (`engineering_checks`):** все проверки ULS/SLS/устойчивости/узлов/фундаментов/сейсмики честно помечены как `NOT VERIFIED` (ни одного ложного `PASS`).
- **Единый интерфейс «Инженерный центр v3.0» (`PlatformV3Modal.tsx`):** вкладки `Аналитика` (график массы по типам), `Чертежи SVG`, `Производство (MBOM)`, `AI-Инспектор`, `Статус проверок`.
- **4 новых теста** (`tests/test_v30_platform.py`) — всего **50 passed, 0 failed**.

## [2.1.0] — 2026-12-27

**STEELFORM 3D v2.1 — Real Procurement & Cost Intelligence.**

### Added
- **База закупочных цен (`backend/app/models/procurement.py`):** `SupplierModel`, `PriceItemModel` (`received_at`, `valid_from`, `valid_until`, `verification_status`, `source_type`, `source_reference`, `vat_included`), `PriceHistoryModel`, `ExchangeRateModel`, `EstimateSnapshotModel`.
- **Система актуальности цен (`compute_freshness`):** `fresh`, `expiring_soon`, `expired`, `unknown_date`, `unverified` — дата получения цены **никогда** не перезаписывается при пересчёте.
- **Импорт XLSX и CSV прайс-листов:** предпросмотр, авто-определение колонок, проверка дубликатов и битых строк, обязательное подтверждение перед записью и сохранение истории изменений.
- **Currency Intelligence:** реальный запрос курсов с `nationalbank.kz/rss/rates_all.xml` с кэшированием в БД, честным предупреждением при недоступности API (без скрытой подстановки выдуманных курсов), ручным вводом и историей.
- **Неизменяемые снимки смет (`estimate_snapshots`):** изменение прайса или курса не меняет ранее зафиксированную смету.
- **Сравнение поставщиков** (`/api/procurement/compare`) с явной конвертацией в KZT только при наличии сохранённого курса.
- **UI «Закупки, поставщики и курсы валют»** (`ProcurementModal.tsx`) в единой тёмной/светлой дизайн-системе.
- **4 новых теста** (`tests/test_v21_procurement.py`) + полный регрессионный прогон: **46 passed, 0 failed**.

## [2.0.0] — 2026-12-27

Масштабное продуктовое обновление **STEELFORM 3D v2.0** — точное сметное ядро на `Decimal`, полноценная светлая/тёмная темы, `Command Palette (Ctrl+K)` и улучшенный UX.

### Added
- **Cost Estimation Engine v2.0** (`backend/app/core/cost_estimation.py`): денежные вычисления на `decimal.Decimal (ROUND_HALF_UP)`, трассируемость формул (`formula`), статус источника каждой цены (`user_price` / `demo_placeholder` / `missing`), список исключённых статей, сценарии `min / base / max`, стоимость на `1 м²` и на `1 т` металла.
- Поддержка валюты **`EUR`** (теперь `KZT`, `RUB`, `USD`, `EUR`).
- Интерактивное модальное окно **«Коммерческая смета v2.0»** (`EstimateModal.tsx`) с диаграммой структуры стоимости, 3 сценариями, бейджами источников и таблицей с формулами.
- **Светлая и тёмная темы** (`[data-theme="light"]`, сохранение в `localStorage`).
- **Command Palette (`Ctrl+K`)** для мгновенного поиска и запуска команд, шаблонов и видов камеры.
- **Тост-уведомления (`ToastHost.tsx`)**, **React Error Boundary (`ErrorBoundary.tsx`)** и горячие клавиши (`Ctrl+Z` / `Ctrl+Shift+Z` Undo/Redo, `Ctrl+K`, `Esc`).
- **Детектор несоответствия названия проекта и габаритов** (например, если проект называется «36×18», а размеры изменены — предлагает обновление в 1 клик).
- 4 новых unit-теста `tests/test_v2_cost_engine.py` (всего **33 passed**).
- Расширенный Playwright E2E-аудит на 6 разрешениях (`1920×1080` → `360×800`).

## [1.0.0] — 2026-12-27

Первый стабильный публичный релиз **STEELFORM 3D** (объединяет этапы V1, V2, V3 и финальный релизный аудит).

### Added
- Интерактивный 3D-конструктор на Next.js 15 / React 19 / React Three Fiber / Three.js / Drei.
- Реальные экструдированные сечения всех 8 семейств профилей: `IPE`, `HEA`, `HEB`, `RHS`, `SHS`, `CHANNEL`, `ANGLE`, `PIPE`.
- Секущая плоскость 3D-разреза (`Clipping Plane`), взрыв-схема, пресеты камер, слои видимости и выделение элементов кликом.
- 5 типов крыш (`gable`, `mono`, `hip`, `multi_slope`, `flat`) с точным расчётом фактической наклонной площади скатов.
- Проёмы (`gate`, `door`, `window`, `tech`, `vent`) с вычетом из площади стен и обнаружением пересечений с колоннами и между собой.
- **Geometry–BOM Consistency Engine**: `SteelElementRegistry`, `GeometryManifest`, `CalculationManifest`, `BOMManifest`, `ConsistencyValidator`.
- **Производственный раскрой металлопроката**: детерминированный 1D `BFD`/`FFD` с пропилом (`kerf`), торцовкой (`trim`) и деловыми остатками.
- **Оптимизатор сэндвич-панелей**: сравнение `FFD` vs `BFD`, учёт лимитов транспортировки.
- **Сбор нагрузок по нормам РК** (`СП РК EN 1991-1-3/1-4`) для 8 городов Казахстана с честным разделением уровней точности.
- **Коммерческий модуль**: валюты `KZT`/`RUB`/`USD`, НДС, маржа менеджера, сравнение демо-поставщиков и импорт CSV прайс-листов.
- **Экспорт**: `PDF` (с 3D-снимком сцены), `XLSX`, `CSV`, `DXF R2000`, `IFC4` (базовая иерархия + `IfcColumn` + `IfcSlab`), `JSON`.
- Сохранение и версионирование проектов в SQLite/SQLAlchemy, автосохранение в `localStorage`, Undo/Redo, 4 шаблона зданий и сравнение вариантов.
- Ограничения размера загружаемых файлов (15 МБ чертежи, 2 МБ CSV), защита от path traversal (`os.path.basename`).
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), `.env.example`, `demo/example-warehouse.json`, полная документация.

### Fixed
- Расчёт числа/длины стропил для многоскатной крыши (`multi_slope`).
- Вальмовые угловые стропила и высота торцевых фахверковых стоек для `hip`.
- Полный подъём стропильной балки для `flat`.
- Корректный подсчёт `0` панелей при полностью открытой стене (`net_area == 0`).
- Перекрытие модальных окон 3D-метками Drei `<Html>` и ошибка `removeChild` при размонтировании порталов.


## [4.1.0] — 2026-12-27 — Photorealistic Environment & Asset Intelligence

- **Real HDRI / EXR Pipeline (`hdriEngine.ts`, `HdriEnvironment3D.tsx`):** 11 локально генерируемых floating-point equirectangular HDR-окружений через `PMREMGenerator` (без фиктивных внешних URL), поддержка загрузки пользовательских `.hdr`/`.exr` (`RGBELoader`/`EXRLoader`), поворот/интенсивность/экспозиция/размытие фона и корректный `.dispose()` GPU-ресурсов.
- **Extended Asset Library (27 CC0-ассетов + `.glb`/`.gltf`):** добавлены комбайн, опрыскиватель, пресс-подборщик, телескопический и фронтальный погрузчики, экскаватор, пикап, фургон, автобус, резервуар ГСМ, HVAC, навес, шлагбаум; честная пометка `dimensions_verified: false` и реальный `CustomGlbAsset` (`GLTFLoader` с нормализацией pivot, проверкой `Box3`/`NaN` и fallback).
- **Advanced Terrain Editor (`terrainEngine.ts`):** настоящий `PlaneGeometry` `heightmap` (`21×21`), пресеты (`flat`, `gentle_slope`, `hills`, `basin`), кисть (`raise`, `lower`, `flatten`, `smooth`), загрузка PNG heightmap, 10 покрытий, посадка объектов/дорог/парковок на высоту рельефа, hypsometric карта высот и `POST /api/v4/terrain/validate`.
- **Weather & Day/Night Engine:** 7 режимов погоды (частицы дождя/снега с масштабированием по `quality`), 8 режимов времени суток, фары техники ночью.
- **Rendering Pipeline & Performance:** `ACESFilmicToneMapping`, `SRGBColorSpace`, 4 графических профиля (`low`/`medium`/`high`/`ultra`), живые метрики `gl.info` и [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).
- **Client Presentation Studio:** 8 пресетов камер (вкл. `human_eye`, `road_approach`, `parking_view`), сохранение/восстановление камер, экспорт PNG/JPEG и реальный A4 landscape PDF (`POST /api/v4/presentation/pdf`).
- **Context-Aware AI & Inspector v4.1:** команды с контекстом здания/участка, `preview_plan` + подтверждение, 3 варианта окружения, расширенный инспектор с фильтрами `error`/`warning`/`info` и рекомендациями.
- **Schema Migration:** `steelform_site_v4` мигрирует на `schema_version: 2` без потери проектов v3.0/v4.0.


## [4.2.0] — 2026-12-28 — Visual Realism Upgrade

- **Procedural Seamless PBR Textures (`proceduralTextures.ts`):** генерация бесшовных `CanvasTexture` (`map` + `bumpMap` + `RepeatWrapping` + `anisotropy`) для травы, осенней/сухой травы, снега, асфальта, бетонных плит со швами, щебня и грунтов. Без внешних битых URL.
- **Infinite Horizon & Tree Belt (`SiteEnvironment3D.tsx`):** бесконечный ландшафт `620×620 м` и дальняя лесополоса по периметру участка — участок больше не висит в пустоте.
- **Detailed 3D Assets:** у фур/грузовиков/тракторов/машин добавлены колёса с дисками, отдельная кабина со спойлером, зеркала, решётки, бамперы, выхлоп, фары и стоп-сигналы; у силосов — фундамент, кольца жёсткости и лестница; у контейнеров — вертикальные гофры; у деревьев — 4-ярусная хвоя и пышные лиственные кроны; у дорог — бетонные бордюры и прерывистая разметка.
- **Quick Environment Bar (`BuildingScene.tsx`):** плавающая мини-панель прямо поверх 3D-сцены (`Лето/Осень/Зима/Весна` · `День/Закат/Ночь` · `Ясно/Снег/Дождь` · `Глаз/Изо/Верх`), скрытие чертёжной сетки при активном участке.
- **Verified Screenshots (`docs/screenshots/v42_*.png`):** `default`, `dairy_summer`, `dairy_winter_snow`, `autumn_sunset`, `night_lights`, `human_eye` — 0 ошибок консоли и страницы.


## [4.3.0] — 2026-12-28 — Direct 3D Site Editing & Cloud Sky Dome

- **GLSL Sky Dome (`SkyDome3D.tsx`):** процедурный шейдер купола неба с движущимися облаками (FBM noise), солнечным диском, закатным свечением и звёздами ночью (офлайн, без внешних битых URL). При загрузке собственного `.hdr`/`.exr` он отображается напрямую как фон.
- **Direct 3D Editing (`SiteEnvironment3D.tsx`, `useSiteStore.ts`, `BuildingScene.tsx`):** клик по любому объекту на участке выделяет его оранжевым кольцом; перетаскивание мышью двигает по земле с автоматической посадкой на высоту рельефа (отключая `OrbitControls` на время перетаскивания); добавлена плавающая мини-панель (`↺ -45°`, `↻ +45°`, `Дублировать`, `Удалить`, координаты).
- **Contact Shadows & Wide Eye-Level Camera:** мягкие контактные тени под техникой/контейнерами; отодвинута камера `human_eye` для широкого показа всего здания, техники и облачного неба.


## [4.5.0 – 4.8.0] — 2026-12-28 — Production Realism & Final Polish

- **Corrugated Steel PBR (`SandwichPanels3D.tsx`):** парные `map` + `bumpMap` текстуры трапециевидного профлиста с глубоким гофром, замковыми стыками панелей, саморезами и реалистичным металлическим блеском.
- **Architectural & Industrial Details (`BuildingDetails3D.tsx`):** бетонная отмостка, фундаментный цоколь, угловые доборные планки (нащельники), водосточные жёлоба и трубы, козырёк с прожекторами, болларды, пожарная лестница, блоки HVAC, штабели паллет, сезонные кустарники, будка КПП, зенитные световые фонари, 3 коньковых дефлектора и 2 флагштока.
- **Sky Dome Fix (`SkyDome3D.tsx`, `BuildingScene.tsx`):** устранён чёрный круг в небе при вращении/отдалении (`camera.far = 2500`, сфера неба привязана к камере, `frustumCulled={false}`, `fog={false}`).
- **Perimeter Fence & Site Actions (`SiteEnvironment3D.tsx`, `useSiteStore.ts`):** забор по периметру с 14-метровым въездным проёмом и столбами, `Авто-участок`, `▶ Тур` камеры и быстрый `PNG`-снимок.
- **UI/UX & Themes (`LeftSidebar.tsx`, `RightSidebar.tsx`, `FieldControls.tsx`, `globals.css`):** расширен левый rail (`84px`) без обрезания русских подписей, единая система микро-анимаций с `prefers-reduced-motion`, исправлен контраст кнопок в светлой теме (`text-sky-200`, `text-white`, `bg-white/20`), компас `N/E/S/W`.
- **Security & Performance:** исправлен `PRISM-SAST-XSS` в `PlatformV3Modal.tsx` (замена `dangerouslySetInnerHTML` на безопасный SVG data-URI `<img>`), запекание `ContactShadows` (`frames={1}`) и отключение тяжёлых эффектов на `LOW`.
- **Version Sync:** `backend/pyproject.toml`, `backend/app/main.py` (`/api/health`), `frontend/package.json` синхронизированы на **`4.8.0`**.
