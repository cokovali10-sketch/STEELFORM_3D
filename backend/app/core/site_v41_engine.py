"""STEELFORM 3D v4.1 — Photorealistic Environment & Asset Intelligence Engine.

Provides honest, verifiable backend metadata & logic for:
- Procedural equirectangular HDRI library descriptors (NO fake external URLs; client generates real PMREM
  float textures or loads user-supplied .hdr/.exr files via RGBELoader/EXRLoader).
- Extended Asset Catalog (27 indicative assets across agriculture, industrial, transport, infrastructure,
  vegetation) with explicit `dimensions_verified` flag and CC0 procedural provenance.
- Terrain material library, heightmap preset metadata, and terrain/building validation.
- PBR Material preset library.
- Camera presets for Client Presentation Studio.
- Context-aware AI Scene Intelligence (safe typed operations + preview plans + 3 environment variants).
- Enhanced Site Inspector (bounds, building overlap, asset-to-asset overlap, terrain elevation check).
- Real PDF Presentation Board generator (via PyMuPDF / fitz if available, with clean minimal PDF fallback).
"""

import base64
import datetime
import io
import math
import re
from typing import Any

from app.core.site_engine import ASSET_CATALOG

# ---------------------------------------------------------------------------
# 1. HDRI ENVIRONMENT LIBRARY (no fake external URLs!)
# ---------------------------------------------------------------------------
HDRI_LIBRARY: list[dict[str, Any]] = [
    {
        "id": "clear_sky",
        "name": "Ясное небо (Clear Sky)",
        "category": "sky",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 48,
        "sun_azimuth": 35,
        "zenith_color": "#2563EB",
        "horizon_color": "#DBEAFE",
        "ground_color": "#4B5563",
        "sun_color": "#FFFBEB",
        "sun_intensity": 3.4,
        "default_exposure": 1.05,
    },
    {
        "id": "cloudy_sky",
        "name": "Переменная облачность (Cloudy)",
        "category": "sky",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 38,
        "sun_azimuth": 20,
        "zenith_color": "#475569",
        "horizon_color": "#CBD5E1",
        "ground_color": "#3F464F",
        "sun_color": "#F8FAFC",
        "sun_intensity": 1.9,
        "default_exposure": 1.0,
    },
    {
        "id": "overcast",
        "name": "Пасмурно (Overcast)",
        "category": "sky",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 32,
        "sun_azimuth": 0,
        "zenith_color": "#64748B",
        "horizon_color": "#94A3B8",
        "ground_color": "#334155",
        "sun_color": "#E2E8F0",
        "sun_intensity": 0.9,
        "default_exposure": 1.12,
    },
    {
        "id": "sunset_sky",
        "name": "Закат (Sunset Sky)",
        "category": "sky",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 10,
        "sun_azimuth": -55,
        "zenith_color": "#1E293B",
        "horizon_color": "#FB923C",
        "ground_color": "#292524",
        "sun_color": "#FDBA74",
        "sun_intensity": 4.2,
        "default_exposure": 0.98,
    },
    {
        "id": "golden_hour",
        "name": "Золотой час (Golden Hour)",
        "category": "lighting",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 16,
        "sun_azimuth": -35,
        "zenith_color": "#3B82F6",
        "horizon_color": "#FDE68A",
        "ground_color": "#44403C",
        "sun_color": "#FCD34D",
        "sun_intensity": 3.8,
        "default_exposure": 1.0,
    },
    {
        "id": "blue_hour",
        "name": "Синий час (Blue Hour)",
        "category": "lighting",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": -4,
        "sun_azimuth": -70,
        "zenith_color": "#0F172A",
        "horizon_color": "#3B82F6",
        "ground_color": "#111827",
        "sun_color": "#93C5FD",
        "sun_intensity": 0.8,
        "default_exposure": 1.1,
    },
    {
        "id": "agricultural_field",
        "name": "Агрополе (Agricultural Field)",
        "category": "outdoor",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 42,
        "sun_azimuth": 40,
        "zenith_color": "#38BDF8",
        "horizon_color": "#E0F2FE",
        "ground_color": "#4D7C0F",
        "sun_color": "#FEF9C3",
        "sun_intensity": 3.2,
        "default_exposure": 1.02,
    },
    {
        "id": "industrial_area",
        "name": "Промзона (Industrial Area)",
        "category": "outdoor",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 45,
        "sun_azimuth": 25,
        "zenith_color": "#64748B",
        "horizon_color": "#E2E8F0",
        "ground_color": "#374151",
        "sun_color": "#F8FAFC",
        "sun_intensity": 2.6,
        "default_exposure": 1.04,
    },
    {
        "id": "forest_env",
        "name": "Лесной пояс (Forest)",
        "category": "outdoor",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 36,
        "sun_azimuth": 50,
        "zenith_color": "#0EA5E9",
        "horizon_color": "#BAE6FD",
        "ground_color": "#14532D",
        "sun_color": "#FEF3C7",
        "sun_intensity": 2.7,
        "default_exposure": 1.06,
    },
    {
        "id": "studio_neutral",
        "name": "Студия нейтральная (Studio)",
        "category": "lighting",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": 58,
        "sun_azimuth": 20,
        "zenith_color": "#E2E8F0",
        "horizon_color": "#F1F5F9",
        "ground_color": "#475569",
        "sun_color": "#FFFFFF",
        "sun_intensity": 2.2,
        "default_exposure": 1.0,
    },
    {
        "id": "night_env",
        "name": "Ночь (Night Environment)",
        "category": "lighting",
        "source": "Procedural Equirectangular HDR (STEELFORM v4.1)",
        "license": "MIT / CC0 (Generated locally)",
        "resolution": "512×256 Float",
        "file_type": "procedural-hdr",
        "author": "STEELFORM 3D",
        "sun_elevation": -20,
        "sun_azimuth": 120,
        "zenith_color": "#020617",
        "horizon_color": "#0F172A",
        "ground_color": "#090D16",
        "sun_color": "#60A5FA",
        "sun_intensity": 0.45,
        "default_exposure": 1.15,
    },
]

# ---------------------------------------------------------------------------
# 2. EXTENDED ASSET CATALOG v4.1 (27 procedural CC0 assets + GLB slot)
# ---------------------------------------------------------------------------
_EXTRA_ASSETS: dict[str, dict[str, Any]] = {
    "combine_harvester": {"name": "Зерноуборочный комбайн", "category": "agriculture", "w": 3.8, "l": 8.8, "h": 3.9, "default_color": "#DC2626", "license": "Procedural (CC0)"},
    "sprayer": {"name": "Опрыскиватель", "category": "agriculture", "w": 2.8, "l": 6.8, "h": 3.2, "default_color": "#2563EB", "license": "Procedural (CC0)"},
    "baler": {"name": "Пресс-подборщик", "category": "agriculture", "w": 2.5, "l": 4.4, "h": 2.6, "default_color": "#EA580C", "license": "Procedural (CC0)"},
    "telehandler": {"name": "Телескопический погрузчик", "category": "industrial", "w": 2.3, "l": 5.2, "h": 2.5, "default_color": "#D97706", "license": "Procedural (CC0)"},
    "wheel_loader": {"name": "Фронтальный погрузчик", "category": "industrial", "w": 2.6, "l": 6.6, "h": 3.1, "default_color": "#EAB308", "license": "Procedural (CC0)"},
    "excavator": {"name": "Экскаватор", "category": "industrial", "w": 2.8, "l": 7.4, "h": 3.2, "default_color": "#F59E0B", "license": "Procedural (CC0)"},
    "pickup": {"name": "Пикап", "category": "transport", "w": 1.95, "l": 5.3, "h": 1.85, "default_color": "#334155", "license": "Procedural (CC0)"},
    "van": {"name": "Фургон доставки", "category": "transport", "w": 2.1, "l": 5.9, "h": 2.55, "default_color": "#F8FAFC", "license": "Procedural (CC0)"},
    "bus": {"name": "Автобус служебный", "category": "transport", "w": 2.55, "l": 10.8, "h": 3.2, "default_color": "#E2E8F0", "license": "Procedural (CC0)"},
    "fuel_tank": {"name": "Резервуар ГСМ", "category": "infrastructure", "w": 2.6, "l": 6.2, "h": 2.8, "default_color": "#94A3B8", "license": "Procedural (CC0)"},
    "hvac_unit": {"name": "Наружный блок HVAC", "category": "infrastructure", "w": 2.2, "l": 1.2, "h": 1.6, "default_color": "#CBD5E1", "license": "Procedural (CC0)"},
    "canopy": {"name": "Навес / козырёк", "category": "infrastructure", "w": 8.0, "l": 5.0, "h": 4.2, "default_color": "#475569", "license": "Procedural (CC0)"},
    "gate_barrier": {"name": "Шлагбаум КПП", "category": "infrastructure", "w": 4.8, "l": 0.6, "h": 1.2, "default_color": "#EF4444", "license": "Procedural (CC0)"},
}


def get_extended_assets() -> dict[str, dict[str, Any]]:
    merged: dict[str, dict[str, Any]] = {}
    for k, v in {**ASSET_CATALOG, **_EXTRA_ASSETS}.items():
        merged[k] = {
            **v,
            "id": k,
            "source": "STEELFORM Procedural Asset Library",
            "dimensions_verified": False,  # indicative real-world proportions, not CAD-certified
            "pivot": "ground_center",
            "lod_available": False,
            "glb_replaceable": True,
        }
    return merged


# ---------------------------------------------------------------------------
# 3. PBR MATERIAL LIBRARY
# ---------------------------------------------------------------------------
PBR_MATERIALS: list[dict[str, Any]] = [
    {"id": "painted_steel", "name": "Окрашенная сталь", "category": "building", "base_color": "#3E4654", "metalness": 0.55, "roughness": 0.38, "uv_scale": 1.0},
    {"id": "galvanized_steel", "name": "Оцинкованная сталь", "category": "building", "base_color": "#A3B1C2", "metalness": 0.85, "roughness": 0.32, "uv_scale": 1.5},
    {"id": "corrugated_metal", "name": "Профлист", "category": "building", "base_color": "#29303D", "metalness": 0.72, "roughness": 0.42, "uv_scale": 2.0},
    {"id": "concrete_wall", "name": "Бетон архитектурный", "category": "building", "base_color": "#94A3B8", "metalness": 0.04, "roughness": 0.88, "uv_scale": 1.2},
    {"id": "insulated_panel_white", "name": "Сэндвич-панель (RAL 9003)", "category": "building", "base_color": "#E2E8F0", "metalness": 0.25, "roughness": 0.45, "uv_scale": 1.0},
    {"id": "insulated_panel_blue", "name": "Сэндвич-панель (RAL 5005)", "category": "building", "base_color": "#1E4470", "metalness": 0.3, "roughness": 0.42, "uv_scale": 1.0},
    {"id": "asphalt", "name": "Асфальтобетон", "category": "site", "base_color": "#272A30", "metalness": 0.03, "roughness": 0.92, "uv_scale": 4.0},
    {"id": "concrete_pavement", "name": "Бетонная плита", "category": "site", "base_color": "#94A3B8", "metalness": 0.04, "roughness": 0.86, "uv_scale": 3.0},
    {"id": "gravel", "name": "Щебень / гравий", "category": "site", "base_color": "#78716C", "metalness": 0.02, "roughness": 0.96, "uv_scale": 5.0},
    {"id": "grass", "name": "Газон / трава", "category": "site", "base_color": "#3E6B3E", "metalness": 0.0, "roughness": 0.95, "uv_scale": 6.0},
    {"id": "dry_grass", "name": "Сухая трава (осень)", "category": "site", "base_color": "#8A7A4E", "metalness": 0.0, "roughness": 0.97, "uv_scale": 6.0},
    {"id": "soil", "name": "Грунт / почва", "category": "site", "base_color": "#6B4F3A", "metalness": 0.0, "roughness": 0.98, "uv_scale": 4.0},
    {"id": "sand", "name": "Песок", "category": "site", "base_color": "#C2B280", "metalness": 0.0, "roughness": 0.94, "uv_scale": 5.0},
    {"id": "snow", "name": "Снег", "category": "site", "base_color": "#DCE6F0", "metalness": 0.02, "roughness": 0.82, "uv_scale": 5.0},
    {"id": "mud", "name": "Влажный грунт", "category": "site", "base_color": "#4A3728", "metalness": 0.08, "roughness": 0.65, "uv_scale": 4.0},
    {"id": "rock", "name": "Скальный грунт", "category": "site", "base_color": "#64748B", "metalness": 0.05, "roughness": 0.93, "uv_scale": 3.0},
]

# ---------------------------------------------------------------------------
# 4. CAMERA PRESETS
# ---------------------------------------------------------------------------
CAMERA_PRESETS: list[dict[str, Any]] = [
    {"id": "aerial", "name": "Общий вид сверху (Aerial)", "preset": "top"},
    {"id": "iso", "name": "Изометрия (Overview)", "preset": "iso"},
    {"id": "front_elevation", "name": "Главный фасад", "preset": "front"},
    {"id": "side_elevation", "name": "Боковой фасад", "preset": "right"},
    {"id": "rear_elevation", "name": "Тыльный фасад", "preset": "back"},
    {"id": "human_eye", "name": "Уровень глаз (1.7 м)", "preset": "human_eye"},
    {"id": "road_approach", "name": "Подъезд по дороге", "preset": "road_approach"},
    {"id": "parking_view", "name": "Вид с парковки", "preset": "parking_view"},
]


# ---------------------------------------------------------------------------
# 5. TERRAIN VALIDATION
# ---------------------------------------------------------------------------
def validate_terrain(terrain: dict[str, Any], building_w: float, building_l: float, assets: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    heights: list[float] = [float(h) for h in terrain.get("heightmap", []) if h is not None]
    grid = int(terrain.get("grid_size", 0) or 0)
    findings: list[dict[str, Any]] = []

    if not heights:
        return {
            "status": "ok",
            "min_m": 0.0,
            "max_m": 0.0,
            "max_slope_deg": 0.0,
            "findings": [{"severity": "info", "message": "Рельеф плоский (0.00 м). Пересечений со зданием нет."}],
            "disclaimer": "Визуальная геометрическая проверка. Не заменяет геодезические и геотехнические изыскания.",
        }

    if any(math.isnan(h) or math.isinf(h) for h in heights):
        findings.append({"severity": "error", "message": "В heightmap обнаружены некорректные значения (NaN/Inf)."})
        heights = [0.0 if (math.isnan(h) or math.isinf(h)) else h for h in heights]

    min_h = round(min(heights), 2)
    max_h = round(max(heights), 2)
    span = round(max_h - min_h, 2)

    if span > 6.0:
        findings.append({"severity": "warning", "message": f"Значительный перепад высот участка: {span} м ({min_h}..{max_h} м). Может потребоваться вертикальная планировка."})
    elif span > 1.5:
        findings.append({"severity": "info", "message": f"Умеренный перепад высот: {span} м ({min_h}..{max_h} м)."})

    max_slope = 0.0
    if grid > 1 and len(heights) == grid * grid:
        w = float(terrain.get("width_m", 96.0))
        cell = max(0.5, w / (grid - 1))
        for r in range(grid - 1):
            for c in range(grid - 1):
                dh = max(abs(heights[r * grid + c] - heights[r * grid + c + 1]), abs(heights[r * grid + c] - heights[(r + 1) * grid + c]))
                deg = math.degrees(math.atan2(dh, cell))
                if deg > max_slope:
                    max_slope = deg
        if max_slope > 22.0:
            findings.append({"severity": "warning", "message": f"Обнаружен крутой склон ({max_slope:.1f}°). Возможны визуальные разрывы привязки дорог."})

    # Building footprint approximate check
    if span > 0.6:
        findings.append({
            "severity": "info",
            "message": f"Здание {building_w:.1f}×{building_l:.1f} м размещено на отметке 0.00 м; при перепаде {span} м рекомендуется выравнивание пятна застройки (инструмент Flatten).",
        })

    if assets and len(assets) > 40:
        findings.append({"severity": "info", "message": f"На участке {len(assets)} объектов. Рекомендуется профиль графики Medium/High с мониторингом Draw Calls."})

    if not findings:
        findings.append({"severity": "info", "message": f"Рельеф согласован ({min_h}..{max_h} м, макс. уклон {max_slope:.1f}°)."})

    return {
        "status": "warning" if any(f["severity"] in ("warning", "error") for f in findings) else "ok",
        "min_m": min_h,
        "max_m": max_h,
        "max_slope_deg": round(max_slope, 1),
        "findings": findings,
        "disclaimer": "Визуальная геометрическая проверка. Не заменяет геодезические и геотехнические изыскания.",
    }


# ---------------------------------------------------------------------------
# 6. CONTEXT-AWARE AI SITE COMMAND PARSER v4.1
# ---------------------------------------------------------------------------
def parse_ai_site_command_v41(prompt: str, context: dict[str, Any] | None = None) -> dict[str, Any]:
    text = prompt.lower().strip()
    ctx = context or {}
    bw = float(ctx.get("building_width_m", 18.0))
    bl = float(ctx.get("building_length_m", 36.0))
    sw = float(ctx.get("site_width_m", 96.0))
    sl = float(ctx.get("site_length_m", 108.0))

    ops: list[dict[str, Any]] = []
    notes: list[str] = []

    # Seasons
    if any(w in text for w in ("зим", "снег", "winter", "snow")):
        ops.append({"op": "set_season", "value": "winter"})
        ops.append({"op": "set_weather", "value": "snowfall" if "снегопад" in text else "clear"})
        notes.append("Сезон: Зима.")
    elif any(w in text for w in ("осен", "autumn", "fall")):
        ops.append({"op": "set_season", "value": "autumn"})
        notes.append("Сезон: Осень.")
    elif any(w in text for w in ("весн", "spring")):
        ops.append({"op": "set_season", "value": "spring"})
        notes.append("Сезон: Весна.")
    elif any(w in text for w in ("лет", "summer")):
        ops.append({"op": "set_season", "value": "summer"})
        notes.append("Сезон: Лето.")

    # Weather
    if any(w in text for w in ("ливень", "сильн дождь", "heavy rain")):
        ops.append({"op": "set_weather", "value": "heavy_rain"})
        notes.append("Погода: сильный дождь.")
    elif any(w in text for w in ("дождь", "rain")):
        ops.append({"op": "set_weather", "value": "light_rain"})
        notes.append("Погода: лёгкий дождь.")
    elif any(w in text for w in ("туман", "fog")):
        ops.append({"op": "set_weather", "value": "fog"})
        notes.append("Погода: туман.")
    elif any(w in text for w in ("пасмур", "overcast")):
        ops.append({"op": "set_weather", "value": "overcast"})
        ops.append({"op": "set_hdri", "value": "overcast"})
        notes.append("Погода/HDRI: пасмурно.")

    # HDRI presets
    if "hdri" in text or "неб" in text or "окружен" in text:
        if "лет" in text or "ясн" in text or "clear" in text:
            ops.append({"op": "set_hdri", "value": "clear_sky"})
            notes.append("HDRI: Ясное небо.")
        elif "агро" in text or "поле" in text or "farm" in text:
            ops.append({"op": "set_hdri", "value": "agricultural_field"})
            notes.append("HDRI: Агрополе.")
        elif "пром" in text or "industrial" in text:
            ops.append({"op": "set_hdri", "value": "industrial_area"})
            notes.append("HDRI: Промзона.")
        elif "студ" in text or "studio" in text:
            ops.append({"op": "set_hdri", "value": "studio_neutral"})
            notes.append("HDRI: Студия нейтральная.")
        elif "закат" in text or "sunset" in text:
            ops.append({"op": "set_hdri", "value": "sunset_sky"})
            notes.append("HDRI: Закат.")

    # Time of day
    if any(w in text for w in ("ноч", "night")):
        ops.append({"op": "set_time_of_day", "value": "night"})
        ops.append({"op": "set_hdri", "value": "night_env"})
        notes.append("Время суток: Ночь.")
    elif any(w in text for w in ("синий час", "blue hour")):
        ops.append({"op": "set_time_of_day", "value": "blue_hour"})
        ops.append({"op": "set_hdri", "value": "blue_hour"})
        notes.append("Время суток: Синий час.")
    elif any(w in text for w in ("закат", "sunset")):
        ops.append({"op": "set_time_of_day", "value": "sunset"})
        ops.append({"op": "set_hdri", "value": "sunset_sky"})
        notes.append("Время суток: Закат.")
    elif any(w in text for w in ("золот", "golden")):
        ops.append({"op": "set_time_of_day", "value": "golden"})
        ops.append({"op": "set_hdri", "value": "golden_hour"})
        notes.append("Время суток: Золотой час.")
    elif any(w in text for w in ("вечер", "evening")):
        ops.append({"op": "set_time_of_day", "value": "evening"})
        notes.append("Время суток: Вечер.")
    elif any(w in text for w in ("утр", "morning")):
        ops.append({"op": "set_time_of_day", "value": "morning"})
        notes.append("Время суток: Утро.")
    elif any(w in text for w in ("полдень", "день", "noon", "day")):
        ops.append({"op": "set_time_of_day", "value": "noon"})
        notes.append("Время суток: Полдень.")

    # Roads & parking (placed relative to building footprint!)
    front_z = round(bl / 2.0 + 10.0, 1)
    if any(w in text for w in ("парковк", "parking", "стоянк")):
        m = re.search(r"(\d+)", text)
        stalls = max(4, min(60, int(m.group(1)))) if m else 15
        width_m = round(max(12.0, (stalls / 2.0) * 2.8), 1)
        px = round(min(sw / 2.0 - width_m / 2.0 - 2.0, -(bw / 2.0 + width_m / 2.0 + 4.0)), 1)
        ops.append({"op": "add_parking", "name": f"Парковка ({stalls} авто)", "width_m": width_m, "length_m": 12.0, "stall_type": "car", "x": px, "z": front_z})
        notes.append(f"Добавлена парковка на ~{stalls} автомобилей.")

    if any(w in text for w in ("дорог", "проезд", "road")):
        surface = "gravel" if ("щебен" in text or "грав" in text) else "concrete" if "бетон" in text else "asphalt"
        ops.append({"op": "add_road", "name": "Подъездная дорога", "surface": surface, "width_m": 7.5, "length_m": round(sw * 0.72, 1), "x": 0.0, "z": front_z + 6.0, "rotation_deg": 90})
        notes.append(f"Добавлена дорога ({surface}).")

    # Vehicles & machinery
    if any(w in text for w in ("трактор", "tractor")):
        ops.append({"op": "add_asset", "kind": "tractor", "x": round(-(bw / 2.0 + 6.0), 1), "z": round(front_z - 4.0, 1), "color": "#16A34A"})
        notes.append("Добавлен трактор.")
    if any(w in text for w in ("комбайн", "combine", "harvester")):
        ops.append({"op": "add_asset", "kind": "combine_harvester", "x": round(-(bw / 2.0 + 12.0), 1), "z": round(front_z - 4.0, 1), "color": "#DC2626"})
        notes.append("Добавлен комбайн.")
    if any(w in text for w in ("прицеп", "trailer")):
        ops.append({"op": "add_asset", "kind": "trailer", "x": round(-(bw / 2.0 + 12.0), 1), "z": round(front_z - 2.0, 1), "color": "#CA8A04"})
        notes.append("Добавлен сельхозприцеп.")
    if any(w in text for w in ("грузовик", "фур", "truck", "semi")):
        count = 2 if any(w in text for w in ("два", "нескольк", "2")) else 1
        for i in range(count):
            ops.append({"op": "add_asset", "kind": "semi_truck", "x": round(-5.0 + i * 10.0, 1), "z": front_z + 4.0, "color": "#F1F5F9"})
        notes.append(f"Размещено фур/грузовиков: {count}.")
    if any(w in text for w in ("погрузчик", "forklift")):
        ops.append({"op": "add_asset", "kind": "forklift", "x": round(bw / 2.0 - 2.0, 1), "z": round(front_z - 5.0, 1), "color": "#F59E0B"})
        notes.append("Добавлен вилочный погрузчик.")
    if any(w in text for w in ("экскаватор", "excavator")):
        ops.append({"op": "add_asset", "kind": "excavator", "x": round(bw / 2.0 + 10.0, 1), "z": round(front_z - 6.0, 1), "color": "#F59E0B"})
        notes.append("Добавлен экскаватор.")
    if any(w in text for w in ("периметр", "дерев", "лес", "озелен", "tree")):
        edge_x = round(sw / 2.0 - 6.0, 1)
        edge_z = round(sl / 2.0 - 8.0, 1)
        pts = [(-edge_x, -edge_z), (-edge_x, 0.0), (edge_x, -edge_z), (edge_x, 0.0)]
        for i, (tx, tz) in enumerate(pts):
            ops.append({"op": "add_asset", "kind": "tree_conifer" if i % 2 == 0 else "tree_deciduous", "x": tx, "z": tz, "color": "#1F5E3B"})
        notes.append("Добавлены деревья по периметру участка.")
    if any(w in text for w in ("освещен", "фонар", "lamp", "light")):
        for x in (-14.0, 14.0):
            ops.append({"op": "add_asset", "kind": "lamp_post", "x": x, "z": front_z, "color": "#475569"})
        notes.append("Добавлены опоры освещения.")
    if any(w in text for w in ("контейнер", "container")):
        ops.append({"op": "add_asset", "kind": "container", "x": round(bw / 2.0 + 10.0, 1), "z": 0.0, "color": "#1E40AF"})
        notes.append("Добавлен контейнер 40ft.")

    # Cameras & presentation
    if any(w in text for w in ("человеческ", "глаз", "eye level", "human")):
        ops.append({"op": "set_camera", "preset": "human_eye"})
        notes.append("Камера переведена на уровень глаз человека (1.7 м).")
    elif any(w in text for w in ("высоты", "сверху", "top", "aerial", "overview")):
        ops.append({"op": "set_camera", "preset": "top"})
        notes.append("Камера переведена на общий вид сверху.")
    if any(w in text for w in ("презентац", "presentation", "клиент")):
        ops.append({"op": "open_tab", "tab": "presentation"})
        notes.append("Открыт модуль презентации для клиента.")

    if not ops:
        return {
            "status": "no_match",
            "operations": [],
            "requires_confirmation": False,
            "preview_plan": [],
            "message": "Команда не распознана. Попробуйте: «Покажи объект зимой», «Добавь парковку на 15 автомобилей», «Добавь HDRI летнего неба», «Добавь деревья по периметру», «Покажи здание с уровня человеческого роста».",
        }

    return {
        "status": "ok",
        "operations": ops,
        "requires_confirmation": len(ops) >= 3,
        "preview_plan": notes,
        "message": " ".join(notes),
    }


def get_environment_variants() -> list[dict[str, Any]]:
    return [
        {
            "id": "summer_day",
            "name": "Вариант 1 — Летний день (презентационный)",
            "description": "Ясное небо HDRI, сухое покрытие, полдень, высокая детализация.",
            "patch": {"season": "summer", "weather": "clear", "time_of_day": "noon", "hdri_preset": "clear_sky", "quality": "high"},
        },
        {
            "id": "golden_sunset",
            "name": "Вариант 2 — Золотой час (коммерческий)",
            "description": "Тёплый низкий свет, длинные тени, осенняя палитра, HDRI Golden Hour.",
            "patch": {"season": "autumn", "weather": "clear", "time_of_day": "golden", "hdri_preset": "golden_hour", "quality": "high"},
        },
        {
            "id": "winter_night",
            "name": "Вариант 3 — Зимняя ночь (инженерный)",
            "description": "Снежный покров, лёгкий снегопад, ночное освещение фонарей и фар.",
            "patch": {"season": "winter", "weather": "snowfall", "time_of_day": "night", "hdri_preset": "night_env", "quality": "high"},
        },
    ]


# ---------------------------------------------------------------------------
# 7. ENHANCED SITE INSPECTOR v4.1
# ---------------------------------------------------------------------------
def inspect_site_v41(site: dict[str, Any], building_w: float, building_l: float) -> dict[str, Any]:
    sw = float(site.get("width_m", 90)) / 2.0
    sl = float(site.get("length_m", 100)) / 2.0
    bw = building_w / 2.0
    bl = building_l / 2.0
    assets: list[dict[str, Any]] = site.get("assets", [])
    catalog = get_extended_assets()

    findings: list[dict[str, Any]] = []
    out_of_bounds = 0
    overlaps = 0
    errors = 0

    # Asset bounds & building overlap
    for a in assets:
        aid = str(a.get("id", "?"))
        kind = str(a.get("kind", "unknown"))
        ax = float(a.get("x", 0))
        az = float(a.get("z", 0))
        if math.isnan(ax) or math.isnan(az):
            errors += 1
            findings.append({
                "severity": "error",
                "affected_object": aid,
                "message": f"Некорректные координаты (NaN) у объекта «{kind}».",
                "explanation": "Трансформация объекта повреждена.",
                "evidence": f"x={ax}, z={az}",
                "suggested_action": "Удалить объект или задать числовые координаты.",
                "verification_status": "verified_geometric",
            })
            continue
        if abs(ax) > sw or abs(az) > sl:
            out_of_bounds += 1
            findings.append({
                "severity": "warning",
                "affected_object": aid,
                "message": f"Объект «{kind}» ({ax:.1f}, {az:.1f}) выходит за границы участка.",
                "explanation": f"Превышены пределы участка ±{sw:.1f}×±{sl:.1f} м.",
                "evidence": f"pos=({ax:.1f}, {az:.1f})",
                "suggested_action": "Переместить объект внутрь пунктирной границы участка или увеличить участок.",
                "verification_status": "verified_geometric",
            })
        if abs(ax) < bw and abs(az) < bl and kind not in ("forklift", "sedan", "suv", "hvac_unit"):
            overlaps += 1
            findings.append({
                "severity": "warning",
                "affected_object": aid,
                "message": f"Визуальное пересечение: «{kind}» находится внутри габаритов здания.",
                "explanation": f"Габарит здания: ±{bw:.1f}×±{bl:.1f} м.",
                "evidence": f"pos=({ax:.1f}, {az:.1f})",
                "suggested_action": "Сдвинуть объект за контур здания.",
                "verification_status": "verified_geometric",
            })
        if kind in catalog and not catalog[kind].get("dimensions_verified", False) and kind not in ("lamp_post", "tree_deciduous", "tree_conifer", "fence_segment"):
            # One informational item per unverified asset type will be summarized below
            pass

    # Pairwise asset collisions (simple radius check)
    for i in range(len(assets)):
        for j in range(i + 1, len(assets)):
            a, b = assets[i], assets[j]
            dx = float(a.get("x", 0)) - float(b.get("x", 0))
            dz = float(a.get("z", 0)) - float(b.get("z", 0))
            dist = math.hypot(dx, dz)
            if dist < 2.2 and a.get("kind") != "fence_segment" and b.get("kind") != "fence_segment":
                overlaps += 1
                findings.append({
                    "severity": "warning",
                    "affected_object": f"{a.get('id')} ↔ {b.get('id')}",
                    "message": f"Близкое/пересекающееся расположение «{a.get('kind')}» и «{b.get('kind')}» ({dist:.1f} м).",
                    "explanation": "Расстояние между центрами меньше 2.2 м.",
                    "evidence": f"dist={dist:.2f} м",
                    "suggested_action": "Разнести объекты на безопасный визуальный зазор.",
                    "verification_status": "approximate_visual",
                })

    if assets:
        findings.append({
            "severity": "info",
            "affected_object": "catalog",
            "message": "Габариты процедурных моделей техники являются ориентировочными (dimensions_verified: false).",
            "explanation": "Используются типовые размеры классов техники, не привязанные к паспорту конкретного производителя.",
            "evidence": f"assets_count={len(assets)}",
            "suggested_action": "Для точной логистики замените модели на сертифицированные GLB.",
            "verification_status": "unverified_dimensions",
        })

    if not any(f["severity"] in ("error", "warning") for f in findings):
        findings.append({
            "severity": "info",
            "affected_object": "site",
            "message": "Критичных визуальных пересечений и выходов за границы участка не обнаружено.",
            "explanation": "Все объекты находятся в пределах участка и вне контура здания.",
            "evidence": f"checked={len(assets)}",
            "suggested_action": "Можно переходить к формированию презентации.",
            "verification_status": "verified_geometric",
        })

    return {
        "total_assets": len(assets),
        "errors": errors,
        "out_of_bounds": out_of_bounds,
        "overlaps": overlaps,
        "findings": findings,
        "disclaimer": "Визуальная диагностика сцены. Не заменяет нормативную проверку пожарных проездов, транспортной логистики и санитарных разрывов.",
    }


# ---------------------------------------------------------------------------
# 8. CLIENT PRESENTATION PDF GENERATOR (uses PyMuPDF if available)
# ---------------------------------------------------------------------------
def build_presentation_pdf(payload: dict[str, Any]) -> bytes:
    """Generates a real client-ready A4 landscape PDF presentation sheet."""
    project_name = str(payload.get("project_name", "STEELFORM 3D Project"))
    version = str(payload.get("version", "4.1.0"))
    dims = str(payload.get("dimensions_text", "—"))
    area = str(payload.get("area_text", "—"))
    steel_mass = str(payload.get("steel_mass_text", "—"))
    season = str(payload.get("season", "summer"))
    time_of_day = str(payload.get("time_of_day", "noon"))
    hdri_name = str(payload.get("hdri_name", "Clear Sky"))
    notes = str(payload.get("notes", "Визуализация создана в STEELFORM 3D v4.1 (WebGL rendering snapshot)."))
    image_data_url = payload.get("image_data_url")
    today = datetime.date.today().isoformat()

    try:
        import pymupdf as fitz  # PyMuPDF

        doc = fitz.open()
        page = doc.new_page(width=842, height=595)  # A4 landscape

        # Header band
        page.draw_rect(fitz.Rect(0, 0, 842, 68), color=(0.06, 0.08, 0.12), fill=(0.06, 0.08, 0.12))
        page.insert_text((28, 32), "STEELFORM 3D v4.1 — ПРЕЗЕНТАЦИЯ ОБЪЕКТА", fontsize=15, color=(0.98, 0.45, 0.09))
        page.insert_text((28, 52), f"{project_name}   |   Дата: {today}   |   Версия: {version}", fontsize=10, color=(0.88, 0.91, 0.95))

        # Embedded 3D WebGL screenshot
        img_rect = fitz.Rect(28, 86, 610, 498)
        page.draw_rect(img_rect, color=(0.8, 0.84, 0.88), fill=(0.94, 0.96, 0.98), width=1)
        if isinstance(image_data_url, str) and "," in image_data_url:
            try:
                raw_b64 = image_data_url.split(",", 1)[1]
                img_bytes = base64.b64decode(raw_b64)
                page.insert_image(img_rect, stream=img_bytes, keep_proportion=True)
            except Exception:
                page.insert_text((180, 290), "Снимок 3D-сцены не удалось декодировать", fontsize=11, color=(0.4, 0.4, 0.4))
        else:
            page.insert_text((220, 290), "Снимок 3D-сцены не передан", fontsize=11, color=(0.4, 0.4, 0.4))

        # Right specs card
        card = fitz.Rect(628, 86, 814, 498)
        page.draw_rect(card, color=(0.82, 0.86, 0.9), fill=(0.97, 0.98, 0.99), width=1)
        y = 114
        page.insert_text((642, y), "ПАРАМЕТРЫ ОБЪЕКТА", fontsize=10, color=(0.08, 0.12, 0.2))
        y += 26
        rows = [
            ("Габариты", dims),
            ("Площадь пятна", area),
            ("Масса стали", steel_mass),
            ("Сезон", season),
            ("Время суток", time_of_day),
            ("Окружение", hdri_name),
        ]
        for label, val in rows:
            page.insert_text((642, y), label, fontsize=8, color=(0.42, 0.48, 0.56))
            y += 14
            page.insert_text((642, y), val[:26], fontsize=10, color=(0.06, 0.08, 0.12))
            y += 26

        # Footer disclaimer
        page.insert_text((28, 526), notes[:120], fontsize=9, color=(0.25, 0.3, 0.38))
        page.insert_text(
            (28, 550),
            "Примечание: изображение является WebGL-снимком сцены (не offline path-traced рендером). Предварительная визуальная презентация.",
            fontsize=8,
            color=(0.48, 0.53, 0.6),
        )

        buf = io.BytesIO()
        doc.save(buf)
        doc.close()
        return buf.getvalue()
    except Exception:
        # Minimal valid PDF fallback if PyMuPDF is unavailable
        safe_title = project_name.encode("ascii", "ignore").decode("ascii") or "STEELFORM_3D"
        stream = f"BT /F1 14 Tf 50 750 Td (STEELFORM 3D v4.1 Presentation - {safe_title}) Tj ET".encode("latin-1")
        pdf = (
            b"%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n"
            b"2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n"
            b"3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n"
            + f"4 0 obj<< /Length {len(stream)} >>stream\n".encode("ascii")
            + stream
            + b"\nendstream endobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n"
            b"xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000360 00000 n \n"
            b"trailer<< /Size 6 /Root 1 0 R >>\nstartxref\n430\n%%EOF\n"
        )
        return pdf
