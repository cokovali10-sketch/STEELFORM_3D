"""REST API endpoints for STEELFORM 3D v4.0 Site & Environment Studio."""

from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.core.site_engine import ASSET_CATALOG, get_scenarios, inspect_site, parse_ai_site_command

router = APIRouter(prefix="/api/v4", tags=["site-studio-v4"])


class AiCommandRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=600)


class SiteInspectRequest(BaseModel):
    site: dict[str, Any]
    building_width_m: float = Field(default=18.0, gt=0)
    building_length_m: float = Field(default=36.0, gt=0)


@router.get("/assets")
def list_assets():
    return {"assets": ASSET_CATALOG}


@router.get("/scenarios")
def list_scenarios():
    return {"scenarios": get_scenarios()}


@router.post("/ai/site-command")
def ai_site_command(req: AiCommandRequest):
    return parse_ai_site_command(req.prompt)


@router.post("/site/inspect")
def site_inspect(req: SiteInspectRequest):
    return inspect_site(req.site, req.building_width_m, req.building_length_m)
