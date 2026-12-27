"""Structural Engineering Readiness Module (Phase 4).

Provides preliminary load gathering aligned with Kazakhstan Eurocode-based standards:
- СП РК EN 1991-1-3:2004/2011 (Snow loads, s_k kPa, altitude limit 1500 m)
- СП РК EN 1991-1-4:2005/2011 (Wind actions, q_b kPa, terrain categories I-IV)
- НТП РК 01-01-3.1 (4.1)-2017 (Guidance for snow & wind actions)

CRITICAL: This module performs PRELIMINARY LOAD GATHERING ONLY.
It does NOT replace certified FEM structural analysis (ЛИРА-САПР, SCAD Office,
Autodesk Robot, OpenSees) or official National Annex maps.
"""
from typing import Any

from app.schemas.building import (
    BuildingConfiguration,
    RoofCalculationResult,
    SteelCalculationResult,
)

# Indicative reference presets for major Kazakhstan cities (verify with official NA maps & Kazhydromet!)
KZ_CITY_PRESETS: dict[str, dict[str, Any]] = {
    "astana": {"name": "Астана", "snow_zone": "III–IV", "sk_kpa": 1.2, "wind_zone": "IV", "qb_kpa": 0.77, "altitude_m": 350, "terrain": "II"},
    "almaty": {"name": "Алматы (равнина)", "snow_zone": "V–VI", "sk_kpa": 2.5, "wind_zone": "II–III", "qb_kpa": 0.55, "altitude_m": 800, "terrain": "III"},
    "shymkent": {"name": "Шымкент", "snow_zone": "III", "sk_kpa": 1.0, "wind_zone": "IV", "qb_kpa": 0.77, "altitude_m": 506, "terrain": "III"},
    "atyrau": {"name": "Атырау", "snow_zone": "II", "sk_kpa": 0.7, "wind_zone": "V", "qb_kpa": 1.00, "altitude_m": -20, "terrain": "II"},
    "karaganda": {"name": "Караганда", "snow_zone": "IV", "sk_kpa": 1.5, "wind_zone": "IV", "qb_kpa": 0.77, "altitude_m": 546, "terrain": "II"},
    "aktobe": {"name": "Актобе", "snow_zone": "IV", "sk_kpa": 1.5, "wind_zone": "IV", "qb_kpa": 0.77, "altitude_m": 219, "terrain": "II"},
    "pavlodar": {"name": "Павлодар", "snow_zone": "III–IV", "sk_kpa": 1.2, "wind_zone": "IV", "qb_kpa": 0.77, "altitude_m": 123, "terrain": "II"},
    "aktau": {"name": "Актау", "snow_zone": "I–II", "sk_kpa": 0.5, "wind_zone": "VI", "qb_kpa": 1.26, "altitude_m": -8, "terrain": "I"},
}

TERRAIN_EXPOSURE_FACTOR = {
    "0": 1.15,  # Open coastal
    "I": 1.08,  # Open flat terrain
    "II": 1.00, # Low vegetation / scattered obstacles
    "III": 0.85,# Regular vegetation / suburban
    "IV": 0.72, # Urban dense
}


def _snow_shape_coeff_mu1(alpha_deg: float) -> float:
    """EN 1991-1-3 Table 5.2 snow load shape coefficient mu_1 for normal roofs."""
    if alpha_deg <= 30.0:
        return 0.8
    if alpha_deg >= 60.0:
        return 0.0
    return round(0.8 * (60.0 - alpha_deg) / 30.0, 3)


def calculate_structural_readiness(
    config: BuildingConfiguration,
    roof: RoofCalculationResult,
    steel: SteelCalculationResult,
    city_key: str = "astana",
) -> dict[str, Any]:
    city = KZ_CITY_PRESETS.get(city_key, KZ_CITY_PRESETS["astana"])
    g = config.geometry
    footprint = g.width_m * g.length_m

    # Dead load G_k (roof sandwich panel + steel frame + purlins/services allowance)
    roof_panel_kg_m2 = 12.0 + config.panels.roof.thickness_mm * 0.055  # PIR ~55 kg/m3 + 2x0.5mm steel
    if config.panels.roof.insulation_type == "mineral_wool":
        roof_panel_kg_m2 = 14.0 + config.panels.roof.thickness_mm * 0.115
    steel_kg_m2 = steel.steel_per_m2_footprint_kg
    dead_load_kpa = round((roof_panel_kg_m2 + steel_kg_m2 + 10.0) * 9.81 / 1000.0, 3)  # kN/m2

    # Snow load S_k -> s = mu_1 * C_e * C_t * s_k (C_e=1.0, C_t=1.0 default)
    mu1 = _snow_shape_coeff_mu1(roof.slope_angle_deg)
    sk_kpa = float(city["sk_kpa"])
    roof_snow_kpa = round(mu1 * sk_kpa, 3)

    # Wind pressure q_p(z) simplified reference estimate
    terrain_key = str(city["terrain"])
    ce_z = TERRAIN_EXPOSURE_FACTOR.get(terrain_key, 1.0)
    height_factor = 1.0 + max(0.0, (g.eave_height_m - 6.0) * 0.025)
    qb_kpa = float(city["qb_kpa"])
    wind_peak_kpa = round(qb_kpa * ce_z * height_factor, 3)

    # EN 1990 fundamental ULS combination: 1.35*G + 1.5*S (leading snow)
    uls_roof_kpa = round(1.35 * dead_load_kpa + 1.5 * roof_snow_kpa, 3)
    uls_wind_combo_kpa = round(1.35 * dead_load_kpa + 1.5 * roof_snow_kpa + 0.9 * wind_peak_kpa, 3)
    sls_roof_kpa = round(dead_load_kpa + roof_snow_kpa, 3)

    total_roof_uls_kn = round(uls_roof_kpa * footprint, 1)

    altitude_warning = None
    if city["altitude_m"] > 1500:
        altitude_warning = (
            "Площадка выше 1500 м над уровнем моря: базовые карты СП РК EN 1991-1-3 неприменимы, "
            "требуется спец. справка Казгидромета."
        )

    return {
        "region": {
            "city_key": city_key if city_key in KZ_CITY_PRESETS else "astana",
            **city,
        },
        "available_cities": [
            {"key": k, "name": v["name"], "snow_zone": v["snow_zone"], "wind_zone": v["wind_zone"]}
            for k, v in KZ_CITY_PRESETS.items()
        ],
        "standards": [
            "СП РК EN 1991-1-3:2004/2011 (Снеговые нагрузки + Нац. приложение)",
            "СП РК EN 1991-1-4:2005/2011 (Ветровые воздействия + Нац. приложение)",
            "НТП РК 01-01-3.1 (4.1)-2017",
            "СП РК EN 1990 (Сочетания нагрузок ULS / SLS)",
        ],
        "loads": {
            "dead_load_gk_kpa": dead_load_kpa,
            "snow_ground_sk_kpa": sk_kpa,
            "snow_shape_mu1": mu1,
            "snow_roof_kpa": roof_snow_kpa,
            "wind_base_qb_kpa": qb_kpa,
            "wind_peak_qp_kpa": wind_peak_kpa,
            "uls_gravity_kpa": uls_roof_kpa,
            "uls_with_wind_kpa": uls_wind_combo_kpa,
            "sls_characteristic_kpa": sls_roof_kpa,
            "total_roof_uls_kn": total_roof_uls_kn,
        },
        "altitude_warning": altitude_warning,
        "tiers": {
            "geometric_calculations": [
                "Габариты здания, пролёты и шаг рам",
                "Наклонная площадь скатов и вычет проёмов",
                "Координаты колонн, прогонов и связей",
            ],
            "preliminary_estimates": [
                "Ориентировочная масса металлокаркаса и окраски",
                "Предварительный сбор постоянных, снеговых и ветровых нагрузок",
                "Оценка расхода и отходов сэндвич-панелей",
            ],
            "normative_checks_passed": [],
            "engineer_verification_required": [
                "Проверка прочности и общей устойчивости (ULS) в ЛИРА-САПР / SCAD / Robot",
                "Проверка прогибов и перемещений (SLS)",
                "Расчёт узлов, сварных швов, фланцев и анкерных болтов",
                "Учёт точных координат участка, орографии и Казгидромета",
                "Расчёт фундаментов по данным инженерно-геологических изысканий",
            ],
        },
        "recommended_integrations": ["ЛИРА-САПР", "SCAD Office", "Autodesk Robot Structural Analysis", "OpenSees / PyNite"],
    }
