"""Export endpoints for PDF, XLSX, CSV, JSON, and DXF."""

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel

from app.core.engine import calculate_building
from app.schemas.building import BuildingConfiguration
from app.services.export_service import (
    export_csv,
    export_dxf,
    export_json,
    export_pdf,
    export_xlsx,
)
from app.services.ifc_export import export_ifc4

router = APIRouter(prefix="/api/export", tags=["export"])


class PdfExportRequest(BaseModel):
    config: BuildingConfiguration
    snapshot_base64: str | None = None
    company_name: str = ""
    client_name: str = ""
    contact_info: str = ""
    valid_days: int = 14


@router.post("/json")
def export_json_endpoint(config: BuildingConfiguration):
    result = calculate_building(config)
    data = export_json(config, result)
    return Response(
        content=data,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="steelform-project.json"'},
    )


@router.post("/csv")
def export_csv_endpoint(config: BuildingConfiguration):
    result = calculate_building(config)
    data = export_csv(result)
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="steelform-spec.csv"'},
    )


@router.post("/xlsx")
def export_xlsx_endpoint(config: BuildingConfiguration):
    result = calculate_building(config)
    data = export_xlsx(config, result)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="steelform-spec.xlsx"'},
    )


@router.post("/pdf")
def export_pdf_endpoint(req: PdfExportRequest):
    result = calculate_building(req.config)
    data = export_pdf(
        req.config,
        result,
        req.snapshot_base64,
        company_name=req.company_name,
        client_name=req.client_name,
        contact_info=req.contact_info,
        valid_days=req.valid_days,
    )
    return Response(
        content=data,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="steelform-proposal.pdf"'},
    )


@router.post("/dxf")
def export_dxf_endpoint(config: BuildingConfiguration):
    result = calculate_building(config)
    data = export_dxf(config, result)
    return Response(
        content=data,
        media_type="application/dxf",
        headers={"Content-Disposition": 'attachment; filename="steelform-plan.dxf"'},
    )


@router.post("/ifc")
def export_ifc_endpoint(config: BuildingConfiguration):
    result = calculate_building(config)
    data = export_ifc4(config, result)
    return Response(
        content=data,
        media_type="application/x-step",
        headers={"Content-Disposition": 'attachment; filename="steelform-model.ifc"'},
    )
