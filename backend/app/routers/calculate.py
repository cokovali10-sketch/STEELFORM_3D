"""Calculation, catalog, and commercial price import endpoints."""
from fastapi import APIRouter, File, HTTPException, UploadFile

from app.core.commercial import parse_price_csv
from app.core.engine import calculate_building
from app.core.profiles import list_profiles_dict
from app.core.structural_readiness import KZ_CITY_PRESETS
from app.schemas.building import (
    BuildingCalculationResult,
    BuildingConfiguration,
    PriceListConfig,
)

router = APIRouter(prefix="/api", tags=["calculation"])


@router.post("/calculate", response_model=BuildingCalculationResult)
def calculate_endpoint(config: BuildingConfiguration) -> BuildingCalculationResult:
    return calculate_building(config)


@router.get("/catalog/profiles")
def profiles_endpoint():
    return {"profiles": list_profiles_dict()}


@router.get("/catalog/prices")
def default_prices_endpoint():
    return PriceListConfig().model_dump()


@router.get("/catalog/kz-cities")
def kz_cities_endpoint():
    return {"cities": KZ_CITY_PRESETS}


@router.get("/defaults/config")
def default_config_endpoint():
    return BuildingConfiguration().model_dump()


@router.post("/commercial/import-prices")
async def import_prices_endpoint(file: UploadFile = File(...)):
    content = await file.read(2 * 1024 * 1024 + 1)
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Размер CSV прайс-листа превышает лимит 2 МБ.")
    updates = parse_price_csv(content)
    return {"updated_fields": updates, "count": len(updates)}
