# PERFORMANCE_REPORT — STEELFORM 3D v4.1.0

Дата замера: 2026-12-27

## Среда измерения
- **Браузер:** Microsoft Edge (Playwright `channel="msedge"`)
- **WebGL-рендерер:** **SwiftShader (программная эмуляция WebGL)** — *не отражает реальный FPS дискретной GPU.*
- **Разрешение:** `1440×900`
- **Профиль графики:** `MEDIUM` (`dpr: [1, 1.5]`, `shadow-mapSize: 1024`, `ACESFilmicToneMapping`, `PMREMGenerator` HDRI `256×128 Float`)

## Фактические метрики `gl.info` (базовая сцена v4.1.0)
- **Draw Calls:** `229`
- **Triangles:** `4 640`
- **Geometries:** `241`
- **Textures:** `9`

## Применённые оптимизации
- Отказ от дублирующего `WebGLRenderer`: `HdriEnvironment3D`, `WeatherEffects3D` и `SiteEnvironment3D` работают внутри единого `<Canvas>`.
- Обязательный `.dispose()` для `PMREMGenerator` render targets, equirectangular `DataTexture`, геометрии `TerrainMesh` и загруженных пользовательских `GLTFLoader` моделей.
- 4 графических профиля (`low` / `medium` / `high` / `ultra`) автоматически масштабируют `dpr`, `shadow-mapSize` и число частиц погоды (`light_rain`, `heavy_rain`, `snowfall`).
- `terrain.heightmap` использует сетку `21×21` (441 вершина), что обеспечивает плавный рельеф при минимальном числе треугольников.

## Ограничения
- Измерения FPS на реальных дискретных и интегрированных GPU не проводились в данной среде (используется SwiftShader).
