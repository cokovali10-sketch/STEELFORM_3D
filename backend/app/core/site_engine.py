"""STEELFORM 3D v4.0 Site & Environment Engine.

Provides:
- Real-world indicative asset dimensions catalog (own procedural Three.js geometry — CC0, no external copyrighted assets).
- 5 reproducible realistic site scenarios:
  A: Dairy Farm / Cow Barn
  B: Agricultural Machinery Warehouse
  C: Logistics Warehouse
  D: Car Wash / Automotive Service
  E: Industrial Workshop
- Safe typed AI Site Command parser (natural language Russian/English -> validated scene ops, NO eval/code execution).
- Site Inspector spatial diagnostics (out-of-bounds, overlaps, gate clearance).
"""

import re
from typing import Any

ASSET_CATALOG: dict[str, dict[str, Any]] = {
    "tractor": {"name": "Трактор", "category": "agriculture", "w": 2.4, "l": 4.6, "h": 3.0, "default_color": "#16A34A", "license": "Procedural (CC0)"},
    "trailer": {"name": "Сельхозприцеп", "category": "agriculture", "w": 2.5, "l": 6.2, "h": 2.6, "default_color": "#CA8A04", "license": "Procedural (CC0)"},
    "silo": {"name": "Зерно/кормосилос", "category": "agriculture", "w": 4.2, "l": 4.2, "h": 8.5, "default_color": "#CBD5E1", "license": "Procedural (CC0)"},
    "forklift": {"name": "Вилочный погрузчик", "category": "industrial", "w": 1.3, "l": 3.0, "h": 2.2, "default_color": "#F59E0B", "license": "Procedural (CC0)"},
    "crane_truck": {"name": "Автокран", "category": "industrial", "w": 2.5, "l": 8.5, "h": 3.6, "default_color": "#EAB308", "license": "Procedural (CC0)"},
    "sedan": {"name": "Легковой седан", "category": "transport", "w": 1.8, "l": 4.5, "h": 1.45, "default_color": "#64748B", "license": "Procedural (CC0)"},
    "suv": {"name": "Внедорожник / SUV", "category": "transport", "w": 2.0, "l": 4.8, "h": 1.85, "default_color": "#334155", "license": "Procedural (CC0)"},
    "cargo_truck": {"name": "Грузовик", "category": "transport", "w": 2.5, "l": 7.6, "h": 3.2, "default_color": "#E2E8F0", "license": "Procedural (CC0)"},
    "semi_truck": {"name": "Фура с полуприцепом", "category": "transport", "w": 2.55, "l": 16.5, "h": 3.9, "default_color": "#F1F5F9", "license": "Procedural (CC0)"},
    "container": {"name": "Морской контейнер 40ft", "category": "infrastructure", "w": 2.44, "l": 12.19, "h": 2.59, "default_color": "#1E40AF", "license": "Procedural (CC0)"},
    "lamp_post": {"name": "Опора освещения", "category": "infrastructure", "w": 0.4, "l": 0.4, "h": 7.5, "default_color": "#475569", "license": "Procedural (CC0)"},
    "tree_deciduous": {"name": "Лиственное дерево", "category": "vegetation", "w": 4.0, "l": 4.0, "h": 6.8, "default_color": "#2F855A", "license": "Procedural (CC0)"},
    "tree_conifer": {"name": "Хвойное дерево", "category": "vegetation", "w": 3.2, "l": 3.2, "h": 7.8, "default_color": "#1F5E3B", "license": "Procedural (CC0)"},
    "fence_segment": {"name": "Секция ограждения", "category": "infrastructure", "w": 12.0, "l": 0.2, "h": 2.2, "default_color": "#64748B", "license": "Procedural (CC0)"},
}


def get_scenarios() -> list[dict[str, Any]]:
    return [
        {
            "id": "dairy_farm",
            "name": "Сценарий A — Коровник",
            "description": "Металлический коровник, трактор, прицеп, силосы, подъездная дорога и летнее/зимнее окружение.",
            "building_preset": "warehouse",
            "building_override": {"project_name": "Коровник 42×18", "length_m": 42, "width_m": 18, "eave_height_m": 5.5, "ridge_height_m": 8.0, "wall_color": "#475569", "roof_color": "#7F1D1D"},
            "site": {
                "enabled": True, "width_m": 92, "length_m": 100, "terrain_mode": "agricultural",
                "season": "summer", "time_of_day": "noon", "sky_preset": "clear",
                "roads": [{"id": "rd-farm-1", "name": "Подъездная дорога", "surface": "gravel", "x": 0, "z": 34, "width_m": 6.5, "length_m": 56, "rotation_deg": 0}],
                "parking": [{"id": "pk-farm-1", "name": "Площадка техники", "x": -22, "z": 26, "width_m": 16, "length_m": 18, "stall_type": "truck", "rotation_deg": 0}],
                "assets": [
                    {"id": "a-tr1", "kind": "tractor", "x": -20, "z": 25, "rot_y": 0.2, "color": "#16A34A"},
                    {"id": "a-tl1", "kind": "trailer", "x": -26, "z": 25, "rot_y": 0.2, "color": "#CA8A04"},
                    {"id": "a-si1", "kind": "silo", "x": 16, "z": -12, "rot_y": 0, "color": "#CBD5E1"},
                    {"id": "a-si2", "kind": "silo", "x": 16, "z": -4, "rot_y": 0, "color": "#CBD5E1"},
                    {"id": "a-lp1", "kind": "lamp_post", "x": -13, "z": 28, "rot_y": 0, "color": "#475569"},
                    {"id": "a-lp2", "kind": "lamp_post", "x": 13, "z": 28, "rot_y": 0, "color": "#475569"},
                    {"id": "a-t1", "kind": "tree_deciduous", "x": -34, "z": -20, "rot_y": 0, "color": "#2F855A"},
                    {"id": "a-t2", "kind": "tree_deciduous", "x": -36, "z": 4, "rot_y": 1.1, "color": "#2F855A"},
                    {"id": "a-t3", "kind": "tree_conifer", "x": 34, "z": -22, "rot_y": 0.5, "color": "#1F5E3B"},
                    {"id": "a-t4", "kind": "tree_conifer", "x": 32, "z": 12, "rot_y": 2.0, "color": "#1F5E3B"},
                ],
            },
        },
        {
            "id": "ag_warehouse",
            "name": "Сценарий B — Склад сельхозтехники",
            "description": "Ангар для хранения техники, разворотная площадка, тракторы, погрузчик и подъездной путь.",
            "building_preset": "hangar",
            "building_override": {"project_name": "Склад сельхозтехники 36×18", "length_m": 36, "width_m": 18, "eave_height_m": 6.0, "ridge_height_m": 7.6, "wall_color": "#224635", "roof_color": "#29303D"},
            "site": {
                "enabled": True, "width_m": 84, "length_m": 92, "terrain_mode": "agricultural",
                "season": "autumn", "time_of_day": "golden", "sky_preset": "sunset",
                "roads": [{"id": "rd-ag-1", "name": "Грейдерный подъезд", "surface": "gravel", "x": 0, "z": 31, "width_m": 7, "length_m": 48, "rotation_deg": 0}],
                "parking": [{"id": "pk-ag-1", "name": "Стоянка техники", "x": 20, "z": 24, "width_m": 14, "length_m": 16, "stall_type": "truck", "rotation_deg": 0}],
                "assets": [
                    {"id": "b-tr1", "kind": "tractor", "x": 18, "z": 24, "rot_y": -0.3, "color": "#15803D"},
                    {"id": "b-tr2", "kind": "tractor", "x": 24, "z": 24, "rot_y": -0.3, "color": "#DC2626"},
                    {"id": "b-fk1", "kind": "forklift", "x": -6, "z": 23, "rot_y": 0.4, "color": "#F59E0B"},
                    {"id": "b-tl1", "kind": "trailer", "x": -20, "z": 8, "rot_y": 0, "color": "#CA8A04"},
                    {"id": "b-lp1", "kind": "lamp_post", "x": -12, "z": 22, "rot_y": 0, "color": "#475569"},
                    {"id": "b-t1", "kind": "tree_deciduous", "x": -30, "z": -16, "rot_y": 0, "color": "#B45309"},
                    {"id": "b-t2", "kind": "tree_deciduous", "x": 30, "z": -12, "rot_y": 0.8, "color": "#D97706"},
                ],
            },
        },
        {
            "id": "logistics",
            "name": "Сценарий C — Логистический центр",
            "description": "Крупный склад с фурами, погрузчиками, контейнерами, асфальтированной парковкой и освещением.",
            "building_preset": "factory",
            "building_override": {"project_name": "Логистический центр 48×24", "length_m": 48, "width_m": 24, "eave_height_m": 8.0, "ridge_height_m": 10.2, "wall_color": "#1E4470", "roof_color": "#29303D"},
            "site": {
                "enabled": True, "width_m": 110, "length_m": 120, "terrain_mode": "industrial",
                "season": "summer", "time_of_day": "evening", "sky_preset": "cloudy",
                "roads": [
                    {"id": "rd-log-1", "name": "Магистральный подъезд", "surface": "asphalt", "x": 0, "z": 38, "width_m": 9, "length_m": 90, "rotation_deg": 90},
                    {"id": "rd-log-2", "name": "Рампа разгрузки", "surface": "concrete", "x": 0, "z": 31, "width_m": 28, "length_m": 14, "rotation_deg": 0},
                ],
                "parking": [{"id": "pk-log-1", "name": "Парковка сотрудников", "x": -30, "z": 28, "width_m": 18, "length_m": 12, "stall_type": "car", "rotation_deg": 0}],
                "assets": [
                    {"id": "c-sm1", "kind": "semi_truck", "x": -5, "z": 34, "rot_y": 0, "color": "#F1F5F9"},
                    {"id": "c-sm2", "kind": "semi_truck", "x": 5, "z": 34, "rot_y": 0, "color": "#E2E8F0"},
                    {"id": "c-ct1", "kind": "container", "x": 26, "z": 0, "rot_y": 0, "color": "#1E40AF"},
                    {"id": "c-ct2", "kind": "container", "x": 30, "z": 0, "rot_y": 0, "color": "#B91C1C"},
                    {"id": "c-fk1", "kind": "forklift", "x": 14, "z": 28, "rot_y": -1.2, "color": "#F59E0B"},
                    {"id": "c-sd1", "kind": "sedan", "x": -27, "z": 28, "rot_y": 0, "color": "#475569"},
                    {"id": "c-sd2", "kind": "suv", "x": -33, "z": 28, "rot_y": 0, "color": "#1E293B"},
                    {"id": "c-lp1", "kind": "lamp_post", "x": -18, "z": 34, "rot_y": 0, "color": "#475569"},
                    {"id": "c-lp2", "kind": "lamp_post", "x": 18, "z": 34, "rot_y": 0, "color": "#475569"},
                    {"id": "c-t1", "kind": "tree_conifer", "x": -44, "z": -18, "rot_y": 0, "color": "#1F5E3B"},
                    {"id": "c-t2", "kind": "tree_conifer", "x": 44, "z": -20, "rot_y": 0.6, "color": "#1F5E3B"},
                ],
            },
        },
        {
            "id": "carwash",
            "name": "Сценарий D — Автомойка / СТО",
            "description": "Коммерческий павильон автосервиса с клиентской парковкой, автомобилями, асфальтом и озеленением.",
            "building_preset": "retail",
            "building_override": {"project_name": "Автосервис / Мойка 30×18", "length_m": 30, "width_m": 18, "eave_height_m": 5.5, "ridge_height_m": 6.1, "wall_color": "#A7B0BE", "roof_color": "#29303D"},
            "site": {
                "enabled": True, "width_m": 76, "length_m": 82, "terrain_mode": "industrial",
                "season": "spring", "time_of_day": "morning", "sky_preset": "clear",
                "roads": [{"id": "rd-cw-1", "name": "Клиентский проезд", "surface": "asphalt", "x": 0, "z": 27, "width_m": 8, "length_m": 64, "rotation_deg": 90}],
                "parking": [{"id": "pk-cw-1", "name": "Клиентская парковка", "x": 0, "z": 34, "width_m": 24, "length_m": 8, "stall_type": "car", "rotation_deg": 0}],
                "assets": [
                    {"id": "d-s1", "kind": "sedan", "x": -6, "z": 34, "rot_y": 0, "color": "#2563EB"},
                    {"id": "d-s2", "kind": "suv", "x": 0, "z": 34, "rot_y": 0, "color": "#0F172A"},
                    {"id": "d-s3", "kind": "sedan", "x": 6, "z": 34, "rot_y": 0, "color": "#DC2626"},
                    {"id": "d-lp1", "kind": "lamp_post", "x": -14, "z": 28, "rot_y": 0, "color": "#475569"},
                    {"id": "d-lp2", "kind": "lamp_post", "x": 14, "z": 28, "rot_y": 0, "color": "#475569"},
                    {"id": "d-t1", "kind": "tree_deciduous", "x": -24, "z": 16, "rot_y": 0, "color": "#4ADE80"},
                    {"id": "d-t2", "kind": "tree_deciduous", "x": 24, "z": 16, "rot_y": 1.2, "color": "#4ADE80"},
                ],
            },
        },
        {
            "id": "workshop",
            "name": "Сценарий E — Производственный цех (зима)",
            "description": "Цех металлоконструкций в зимнем окружении с автокраном, грузовиком, контейнерами и освещением.",
            "building_preset": "factory",
            "building_override": {"project_name": "Производственный цех 48×24", "length_m": 48, "width_m": 24, "eave_height_m": 8.0, "ridge_height_m": 10.2, "wall_color": "#3E4654", "roof_color": "#29303D"},
            "site": {
                "enabled": True, "width_m": 104, "length_m": 110, "terrain_mode": "industrial",
                "season": "winter", "time_of_day": "night", "sky_preset": "night",
                "roads": [{"id": "rd-ws-1", "name": "Бетонный проезд", "surface": "concrete", "x": 0, "z": 36, "width_m": 8, "length_m": 84, "rotation_deg": 90}],
                "parking": [{"id": "pk-ws-1", "name": "Площадка погрузки", "x": 22, "z": 32, "width_m": 14, "length_m": 12, "stall_type": "truck", "rotation_deg": 0}],
                "assets": [
                    {"id": "e-cr1", "kind": "crane_truck", "x": -18, "z": 34, "rot_y": 0.4, "color": "#EAB308"},
                    {"id": "e-cg1", "kind": "cargo_truck", "x": 22, "z": 32, "rot_y": 0, "color": "#CBD5E1"},
                    {"id": "e-fk1", "kind": "forklift", "x": 8, "z": 30, "rot_y": -0.7, "color": "#F59E0B"},
                    {"id": "e-ct1", "kind": "container", "x": -26, "z": -6, "rot_y": 0, "color": "#334155"},
                    {"id": "e-lp1", "kind": "lamp_post", "x": -16, "z": 32, "rot_y": 0, "color": "#475569"},
                    {"id": "e-lp2", "kind": "lamp_post", "x": 16, "z": 32, "rot_y": 0, "color": "#475569"},
                    {"id": "e-t1", "kind": "tree_conifer", "x": -40, "z": -24, "rot_y": 0, "color": "#1F5E3B"},
                    {"id": "e-t2", "kind": "tree_conifer", "x": 40, "z": -22, "rot_y": 1.4, "color": "#1F5E3B"},
                ],
            },
        },
    ]


def parse_ai_site_command(prompt: str) -> dict[str, Any]:
    """Safely translates Russian/English natural language into typed validated scene operations."""
    text = prompt.lower().strip()
    ops: list[dict[str, Any]] = []
    notes: list[str] = []

    if any(w in text for w in ("зим", "снег", "winter", "snow")):
        ops.append({"op": "set_season", "value": "winter"})
        notes.append("Сезон переключён на «Зима».")
    elif any(w in text for w in ("осен", "autumn", "fall")):
        ops.append({"op": "set_season", "value": "autumn"})
        notes.append("Сезон переключён на «Осень».")
    elif any(w in text for w in ("весн", "spring")):
        ops.append({"op": "set_season", "value": "spring"})
        notes.append("Сезон переключён на «Весна».")
    elif any(w in text for w in ("лет", "summer")):
        ops.append({"op": "set_season", "value": "summer"})
        notes.append("Сезон переключён на «Лето».")

    if any(w in text for w in ("ноч", "night")):
        ops.append({"op": "set_time_of_day", "value": "night"})
        notes.append("Время суток: Ночь.")
    elif any(w in text for w in ("закат", "sunset")):
        ops.append({"op": "set_time_of_day", "value": "sunset"})
        notes.append("Время суток: Закат.")
    elif any(w in text for w in ("вечер", "evening")):
        ops.append({"op": "set_time_of_day", "value": "evening"})
        notes.append("Время суток: Вечер.")
    elif any(w in text for w in ("утр", "morning")):
        ops.append({"op": "set_time_of_day", "value": "morning"})
        notes.append("Время суток: Утро.")
    elif any(w in text for w in ("полдень", "день", "noon", "day")):
        ops.append({"op": "set_time_of_day", "value": "noon"})
        notes.append("Время суток: Полдень.")

    if any(w in text for w in ("парковк", "parking", "стоянк")):
        m = re.search(r"(\d+)", text)
        stalls = max(4, min(60, int(m.group(1)))) if m else 12
        width_m = round(max(10.0, (stalls / 2) * 2.8), 1)
        ops.append({"op": "add_parking", "name": f"Парковка ({stalls} м.)", "width_m": width_m, "length_m": 12.0, "stall_type": "car", "x": -22.0, "z": 28.0})
        notes.append(f"Добавлена парковка примерно на {stalls} автомобилей.")

    if any(w in text for w in ("дорог", "проезд", "road")):
        surface = "gravel" if "щебен" in text or "грав" in text else "concrete" if "бетон" in text else "asphalt"
        ops.append({"op": "add_road", "name": "Подъездная дорога", "surface": surface, "width_m": 7.0, "length_m": 58.0, "x": 0.0, "z": 32.0, "rotation_deg": 90})
        notes.append(f"Добавлена дорога ({surface}).")

    if any(w in text for w in ("трактор", "tractor")):
        ops.append({"op": "add_asset", "kind": "tractor", "x": -18.0, "z": 26.0, "color": "#16A34A"})
        notes.append("Добавлен трактор.")
    if any(w in text for w in ("прицеп", "trailer")):
        ops.append({"op": "add_asset", "kind": "trailer", "x": -24.0, "z": 26.0, "color": "#CA8A04"})
        notes.append("Добавлен сельхозприцеп.")
    if any(w in text for w in ("грузовик", "фур", "truck", "semi")):
        count = 2 if ("два" in text or "2" in text) else 1
        for i in range(count):
            ops.append({"op": "add_asset", "kind": "semi_truck", "x": -5.0 + i * 10.0, "z": 32.0, "color": "#F1F5F9"})
        notes.append(f"Добавлено грузовиков/фур: {count}.")
    if any(w in text for w in ("погрузчик", "forklift")):
        ops.append({"op": "add_asset", "kind": "forklift", "x": 10.0, "z": 24.0, "color": "#F59E0B"})
        notes.append("Добавлен погрузчик.")
    if any(w in text for w in ("дерев", "лес", "озелен", "tree")):
        for i, x in enumerate((-30, -34, 30, 34)):
            ops.append({"op": "add_asset", "kind": "tree_conifer" if i % 2 == 0 else "tree_deciduous", "x": float(x), "z": float(-18 + i * 10), "color": "#1F5E3B"})
        notes.append("Добавлена группа деревьев вдоль границ участка.")
    if any(w in text for w in ("освещен", "фонар", "lamp", "light")):
        for x in (-14, 14):
            ops.append({"op": "add_asset", "kind": "lamp_post", "x": float(x), "z": 26.0, "color": "#475569"})
        notes.append("Добавлены опоры наружного освещения.")
    if any(w in text for w in ("контейнер", "container")):
        ops.append({"op": "add_asset", "kind": "container", "x": 24.0, "z": 4.0, "color": "#1E40AF"})
        notes.append("Добавлен морской контейнер.")
    if any(w in text for w in ("высоты", "сверху", "top", "overview")):
        ops.append({"op": "set_camera", "preset": "top"})
        notes.append("Камера переведена на вид сверху.")

    if not ops:
        return {
            "status": "no_match",
            "operations": [],
            "message": "Команда не распознана. Попробуйте: «Покажи объект зимой», «Добавь парковку на 20 автомобилей», «Проложи дорогу», «Добавь трактор и прицеп», «Добавь два грузовика», «Добавь деревья», «Добавь освещение».",
        }
    return {"status": "ok", "operations": ops, "message": " ".join(notes)}


def inspect_site(site: dict[str, Any], building_w: float, building_l: float) -> dict[str, Any]:
    """Spatial visual diagnostics for the site layout (NOT a fire/traffic normative check)."""
    sw = float(site.get("width_m", 90)) / 2.0
    sl = float(site.get("length_m", 100)) / 2.0
    bw = building_w / 2.0
    bl = building_l / 2.0
    assets = site.get("assets", [])

    findings: list[dict[str, str]] = []
    out_of_bounds = 0
    overlaps = 0

    for a in assets:
        ax = float(a.get("x", 0))
        az = float(a.get("z", 0))
        if abs(ax) > sw or abs(az) > sl:
            out_of_bounds += 1
            findings.append({
                "severity": "warning",
                "message": f"Объект «{a.get('kind')}» ({ax:.1f}, {az:.1f}) выходит за границы участка.",
            })
        if abs(ax) < bw and abs(az) < bl and a.get("kind") not in ("forklift", "sedan", "suv"):
            overlaps += 1
            findings.append({
                "severity": "warning",
                "message": f"Визуальное пересечение: «{a.get('kind')}» находится внутри габаритов здания.",
            })

    if not findings:
        findings.append({
            "severity": "info",
            "message": "Критичных визуальных пересечений и выходов за границы участка не обнаружено.",
        })

    return {
        "total_assets": len(assets),
        "out_of_bounds": out_of_bounds,
        "overlaps": overlaps,
        "findings": findings,
        "disclaimer": "Визуальная диагностика сцены. Не заменяет нормативную проверку пожарных проездов и санитарных разрывов.",
    }
