"""REST API endpoints for STEELFORM 3D v4.0 / v4.1 Site & Environment Studio."""

from typing import Any

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.core.site_engine import ASSET_CATALOG, get_scenarios
from app.core.site_v41_engine import (
    CAMERA_PRESETS,
    HDRI_LIBRARY,
    PBR_MATERIALS,
    build_presentation_pdf,
    get_environment_variants,
    get_extended_assets,
    inspect_site_v41,
    parse_ai_site_command_v41,
    validate_terrain,
)

router = APIRouter(prefix="/api/v4", tags=["site-studio-v4"])


class AiCommandRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=600)
    context: dict[str, Any] | None = None


class SiteInspectRequest(BaseModel):
    site: dict[str, Any]
    building_width_m: float = Field(default=18.0, gt=0)
    building_length_m: float = Field(default=36.0, gt=0)


class TerrainValidateRequest(BaseModel):
    terrain: dict[str, Any]
    building_width_m: float = Field(default=18.0, gt=0)
    building_length_m: float = Field(default=36.0, gt=0)
    assets: list[dict[str, Any]] | None = None


class PresentationPdfRequest(BaseModel):
    project_name: str = Field(default="STEELFORM 3D Project", max_length=140)
    version: str = Field(default="4.1.0", max_length=24)
    dimensions_text: str = Field(default="—", max_length=80)
    area_text: str = Field(default="—", max_length=80)
    steel_mass_text: str = Field(default="—", max_length=80)
    season: str = Field(default="summer", max_length=32)
    time_of_day: str = Field(default="noon", max_length=32)
    hdri_name: str = Field(default="Clear Sky", max_length=80)
    notes: str = Field(default="", max_length=400)
    image_data_url: str | None = None


@router.get("/assets")
def list_assets():
    return {"assets": ASSET_CATALOG}


@router.get("/assets/extended")
def list_extended_assets():
    return {"assets": get_extended_assets()}


@router.get("/hdri")
def list_hdri():
    return {"environments": HDRI_LIBRARY}


@router.get("/materials")
def list_materials():
    return {"materials": PBR_MATERIALS}


@router.get("/camera-presets")
def list_camera_presets():
    return {"presets": CAMERA_PRESETS}


@router.get("/scenarios")
def list_scenarios():
    return {"scenarios": get_scenarios()}


@router.post("/ai/site-command")
def ai_site_command(req: AiCommandRequest):
    return parse_ai_site_command_v41(req.prompt, req.context)


@router.get("/ai/environment-variants")
def ai_environment_variants():
    return {"variants": get_environment_variants()}


@router.post("/site/inspect")
def site_inspect(req: SiteInspectRequest):
    return inspect_site_v41(req.site, req.building_width_m, req.building_length_m)


@router.post("/terrain/validate")
def terrain_validate(req: TerrainValidateRequest):
    return validate_terrain(req.terrain, req.building_width_m, req.building_length_m, req.assets)


@router.post("/presentation/pdf")
def presentation_pdf(req: PresentationPdfRequest):
    pdf_bytes = build_presentation_pdf(req.model_dump())
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="steelform_presentation_v41.pdf"'},
    )
