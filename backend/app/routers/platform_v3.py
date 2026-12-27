"""v3.0 Platform API endpoints: Automated Drawings, Manufacturing BOM, AI Inspector & Checks."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.core.engine import calculate_building
from app.core.manufacturing import build_manufacturing_plan
from app.schemas.building import BuildingConfiguration
from app.services.ai_assistant import analyze_project_assistant
from app.services.drawings_gen import (
    compute_geometry_hash,
    generate_elevation_svg,
    generate_plan_svg,
    generate_section_svg,
)

router = APIRouter(prefix="/api/v3", tags=["platform-v3"])

ENGINEERING_CHECK_BOARD = [
    {"id": "CHK-ULS", "name": "Несущая способность (ULS)", "norm": "СП РК EN 1993-1-1", "status": "NOT VERIFIED"},
    {"id": "CHK-SLS", "name": "Прогибы и перемещения (SLS)", "norm": "СП РК EN 1993-1-1", "status": "NOT VERIFIED"},
    {"id": "CHK-BUCK", "name": "Общая и местная устойчивость", "norm": "СП РК EN 1993-1-1", "status": "NOT VERIFIED"},
    {"id": "CHK-CONN", "name": "Болтовые и сварные узлы", "norm": "СП РК EN 1993-1-8", "status": "NOT VERIFIED"},
    {"id": "CHK-ANCH", "name": "Опорные плиты и анкеры", "norm": "СП РК EN 1993-1-8", "status": "NOT VERIFIED"},
    {"id": "CHK-FND", "name": "Фундаменты и грунты", "norm": "СП РК EN 1997-1", "status": "NOT VERIFIED"},
    {"id": "CHK-SEIS", "name": "Сейсмические воздействия", "norm": "СП РК EN 1998-1", "status": "NOT VERIFIED"},
]


@router.post("/overview")
def v3_overview(config: BuildingConfiguration):
    result = calculate_building(config)
    return {
        "geometry_hash": compute_geometry_hash(config),
        "manufacturing": build_manufacturing_plan(result),
        "assistant": analyze_project_assistant(config, result),
        "engineering_checks": ENGINEERING_CHECK_BOARD,
    }


@router.post("/drawings/{kind}")
def generate_drawing_svg(kind: str, config: BuildingConfiguration):
    result = calculate_building(config)
    if kind == "plan":
        svg, ghash = generate_plan_svg(config, result)
    elif kind == "elevation":
        svg, ghash = generate_elevation_svg(config, result)
    elif kind == "section":
        svg, ghash = generate_section_svg(config, result)
    else:
        raise HTTPException(status_code=400, detail="Допустимые виды чертежа: plan, elevation, section")
    return Response(
        content=svg.encode("utf-8"),
        media_type="image/svg+xml",
        headers={"X-Geometry-Hash": ghash},
    )


@router.post("/manufacturing/plan")
def manufacturing_plan(config: BuildingConfiguration):
    result = calculate_building(config)
    return build_manufacturing_plan(result)


@router.post("/assistant/analyze")
def assistant_analyze(config: BuildingConfiguration):
    result = calculate_building(config)
    return analyze_project_assistant(config, result)
