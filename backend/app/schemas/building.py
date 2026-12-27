"""Pydantic DTOs for STEELFORM 3D configuration, results, projects, and exports."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

RoofType = Literal["mono", "gable", "hip", "multi_slope", "flat"]
RoofSlopeDirection = Literal["+x", "-x", "+z", "-z"]
StructuralSystem = Literal["portal_frame", "truss"]
InsulationType = Literal["PIR", "PUR", "mineral_wool"]
WallId = Literal["front", "back", "left", "right"]
OpeningKind = Literal["window", "door", "gate", "tech", "vent"]
CurrencyCode = Literal["KZT", "RUB", "USD", "EUR"]


class GeometryConfig(BaseModel):
    length_m: float = Field(default=36.0, ge=6.0, le=200.0, description="Длина здания (ось Z), м")
    width_m: float = Field(default=18.0, ge=6.0, le=100.0, description="Ширина здания (ось X), м")
    eave_height_m: float = Field(default=6.0, ge=2.5, le=24.0, description="Высота до карниза, м")
    ridge_height_m: float = Field(default=7.8, ge=2.6, le=30.0, description="Высота до конька, м")
    transverse_spans: int = Field(default=1, ge=1, le=6, description="Количество поперечных пролётов между рядами колонн")
    longitudinal_bay_spacing_m: float = Field(default=6.0, ge=3.0, le=12.0, description="Шаг поперечных рам (продольный), м")


class StructuralConfig(BaseModel):
    system_type: StructuralSystem = Field(default="portal_frame", description="Конструктивная схема")
    column_profile: str = Field(default="HEA240")
    rafter_profile: str = Field(default="IPE300")
    truss_chord_profile: str = Field(default="SHS120x120x6")
    truss_web_profile: str = Field(default="SHS80x80x4")
    purlin_profile: str = Field(default="UPE160")
    girt_profile: str = Field(default="UPE120")
    bracing_profile: str = Field(default="CHS60.3x3.2")
    purlin_spacing_m: float = Field(default=1.8, ge=1.0, le=3.5)
    girt_spacing_m: float = Field(default=2.0, ge=1.2, le=3.5)
    include_foundations: bool = Field(default=True)
    waste_factor_pct: float = Field(default=5.0, ge=0.0, le=20.0)


class RoofConfig(BaseModel):
    roof_type: RoofType = Field(default="gable")
    slope_angle_deg: float = Field(default=11.3, ge=1.0, le=45.0)
    overhang_m: float = Field(default=0.4, ge=0.0, le=2.0)
    slope_direction: RoofSlopeDirection = Field(default="+x")
    multi_slope_bays: int = Field(default=2, ge=2, le=6, description="Число скатных секций для multi_slope")


class PanelSpec(BaseModel):
    thickness_mm: int = Field(default=100, ge=40, le=250)
    effective_width_m: float = Field(default=1.0, ge=0.6, le=1.2)
    insulation_type: InsulationType = Field(default="PIR")
    coating_type: str = Field(default="Polyester 25 мкм")
    metal_thickness_mm: float = Field(default=0.5, ge=0.4, le=0.8)
    color_hex: str = Field(default="#3B4252")
    waste_factor_pct: float = Field(default=6.0, ge=0.0, le=25.0)


class PanelsConfig(BaseModel):
    wall: PanelSpec = Field(default_factory=lambda: PanelSpec(thickness_mm=100, color_hex="#3E4654"))
    roof: PanelSpec = Field(default_factory=lambda: PanelSpec(thickness_mm=120, color_hex="#2D333F"))


class OpeningItem(BaseModel):
    id: str
    kind: OpeningKind
    wall: WallId
    offset_m: float = Field(ge=0.0, description="Смещение центра проёма от левого края стены, м")
    bottom_m: float = Field(default=0.0, ge=0.0, description="Высота низа проёма от пола, м")
    width_m: float = Field(gt=0.2, le=20.0)
    height_m: float = Field(gt=0.2, le=15.0)
    quantity: int = Field(default=1, ge=1, le=20)
    label: str = Field(default="")


class PriceListConfig(BaseModel):
    """Editable unit prices (default values are indicative demo prices in KZT)."""
    is_demo_prices: bool = Field(default=True)
    currency: CurrencyCode = Field(default="KZT")
    steel_per_ton: float = Field(default=680000.0, ge=0.0)
    wall_panel_per_m2: float = Field(default=14500.0, ge=0.0)
    roof_panel_per_m2: float = Field(default=16200.0, ge=0.0)
    flashing_per_m: float = Field(default=2800.0, ge=0.0)
    fasteners_per_m2: float = Field(default=650.0, ge=0.0)
    foundation_per_pier: float = Field(default=185000.0, ge=0.0)
    gate_each: float = Field(default=1250000.0, ge=0.0)
    door_each: float = Field(default=210000.0, ge=0.0)
    window_each: float = Field(default=145000.0, ge=0.0)
    tech_opening_each: float = Field(default=95000.0, ge=0.0)
    vent_each: float = Field(default=65000.0, ge=0.0)
    fabrication_per_ton: float = Field(default=220000.0, ge=0.0)
    delivery_flat: float = Field(default=950000.0, ge=0.0)
    erection_per_m2: float = Field(default=11500.0, ge=0.0)
    extra_works_flat: float = Field(default=0.0, ge=0.0)


class StructuralRegionConfig(BaseModel):
    city_key: str = Field(default="astana")
    max_transport_length_m: float = Field(default=12.0, ge=6.0, le=18.0)


class CommercialConfig(BaseModel):
    include_vat: bool = Field(default=True)
    vat_pct: float = Field(default=12.0, ge=0.0, le=30.0)
    margin_pct: float = Field(default=12.0, ge=0.0, le=80.0)


class BuildingConfiguration(BaseModel):
    project_name: str = Field(default="Промышленный склад 36×18", max_length=200)
    geometry: GeometryConfig = Field(default_factory=GeometryConfig)
    structural: StructuralConfig = Field(default_factory=StructuralConfig)
    roof: RoofConfig = Field(default_factory=RoofConfig)
    panels: PanelsConfig = Field(default_factory=PanelsConfig)
    openings: list[OpeningItem] = Field(default_factory=lambda: [
        OpeningItem(id="op-gate-1", kind="gate", wall="front", offset_m=6.0, bottom_m=0.0, width_m=4.2, height_m=4.5, label="Ворота №1"),
        OpeningItem(id="op-gate-2", kind="gate", wall="front", offset_m=12.0, bottom_m=0.0, width_m=4.2, height_m=4.5, label="Ворота №2"),
        OpeningItem(id="op-door-1", kind="door", wall="left", offset_m=4.0, bottom_m=0.0, width_m=1.2, height_m=2.2, label="Входная дверь"),
        OpeningItem(id="op-win-1", kind="window", wall="left", offset_m=10.5, bottom_m=2.2, width_m=2.4, height_m=1.5, label="Окно 1"),
        OpeningItem(id="op-win-2", kind="window", wall="left", offset_m=16.5, bottom_m=2.2, width_m=2.4, height_m=1.5, label="Окно 2"),
        OpeningItem(id="op-win-3", kind="window", wall="left", offset_m=22.5, bottom_m=2.2, width_m=2.4, height_m=1.5, label="Окно 3"),
        OpeningItem(id="op-win-4", kind="window", wall="right", offset_m=12.0, bottom_m=2.2, width_m=3.0, height_m=1.5, label="Окно 4"),
        OpeningItem(id="op-win-5", kind="window", wall="right", offset_m=24.0, bottom_m=2.2, width_m=3.0, height_m=1.5, label="Окно 5"),
    ])
    pricing: PriceListConfig = Field(default_factory=PriceListConfig)
    region: StructuralRegionConfig = Field(default_factory=StructuralRegionConfig)
    commercial: CommercialConfig = Field(default_factory=CommercialConfig)


class ValidationMessage(BaseModel):
    severity: Literal["info", "warning", "error"]
    code: str
    message: str
    field: str | None = None


class RoofSlopeResult(BaseModel):
    name: str
    horizontal_span_m: float
    slope_length_m: float
    length_with_overhang_m: float
    run_length_m: float
    area_net_m2: float
    area_with_overhang_m2: float
    panel_count: int
    panel_length_m: float
    angle_deg: float


class RoofCalculationResult(BaseModel):
    roof_type: RoofType
    effective_ridge_height_m: float
    slope_angle_deg: float
    rise_m: float
    overhang_m: float
    total_area_net_m2: float
    total_area_with_overhang_m2: float
    total_panel_count: int
    slopes: list[RoofSlopeResult]


class StructuralLayoutResult(BaseModel):
    frame_count: int
    bay_count: int
    actual_bay_spacing_m: float
    transverse_span_count: int
    transverse_span_width_m: float
    outer_column_count: int
    inner_column_count: int
    endwall_column_count: int
    total_column_count: int
    foundation_pier_count: int
    rafter_or_truss_count: int
    purlin_line_count: int
    girt_line_count: int
    bracing_bay_count: int
    frame_z_positions: list[float]
    column_x_positions: list[float]


class SteelMemberRow(BaseModel):
    name: str
    member_type: str
    profile_code: str
    quantity: int
    unit_length_m: float
    total_length_m: float
    surface_area_m2: float
    mass_per_m_kg: float
    total_mass_kg: float


class SteelCalculationResult(BaseModel):
    members: list[SteelMemberRow]
    total_steel_mass_net_kg: float
    total_steel_mass_with_waste_kg: float
    total_steel_mass_tons: float
    total_surface_area_m2: float
    steel_per_m2_footprint_kg: float
    estimated_bolt_count: int
    estimated_anchor_bolt_count: int
    estimated_connection_plate_count: int


class WallBreakdown(BaseModel):
    wall: WallId
    label: str
    gross_area_m2: float
    openings_area_m2: float
    net_area_m2: float
    panel_count: int


class PanelCalculationResult(BaseModel):
    wall_breakdown: list[WallBreakdown]
    total_wall_gross_area_m2: float
    total_openings_area_m2: float
    total_wall_net_area_m2: float
    total_wall_purchase_area_m2: float
    total_wall_panel_count: int
    roof_net_area_m2: float
    roof_area_with_overhang_m2: float
    roof_purchase_area_m2: float
    roof_panel_count: int
    flashing_corner_m: float
    flashing_ridge_m: float
    flashing_eave_m: float
    flashing_gable_m: float
    flashing_opening_trim_m: float
    total_flashing_m: float
    sealant_tape_m: float
    self_drilling_screws_count: int


class CostLineItem(BaseModel):
    category: str
    label: str
    group: Literal["material", "work"]
    quantity: float
    unit: str
    unit_price: float
    total: float


class CostCalculationResult(BaseModel):
    currency: CurrencyCode
    is_demo_prices: bool
    items: list[CostLineItem]
    materials_total: float
    works_total: float
    grand_total: float
    cost_per_m2_footprint: float


class SpecRow(BaseModel):
    name: str
    item_type: str
    specification: str
    quantity: float
    unit: str
    length_m: float | None = None
    area_m2: float | None = None
    mass_kg: float | None = None
    unit_price: float
    total_price: float


class SpecificationTables(BaseModel):
    steel: list[SpecRow]
    wall_panels: list[SpecRow]
    roof_panels: list[SpecRow]
    flashing: list[SpecRow]
    fasteners: list[SpecRow]
    extras: list[SpecRow]


class CalculationSummary(BaseModel):
    footprint_area_m2: float
    gross_wall_area_m2: float
    net_wall_area_m2: float
    roof_area_with_overhang_m2: float
    building_volume_m3: float
    steel_mass_tons: float
    total_panel_count: int
    grand_total_cost: float
    currency: CurrencyCode
    is_demo_prices: bool


class EngineeringDisclaimer(BaseModel):
    is_structural_verification_complete: bool = False
    not_calculated_items: list[str]
    note: str


class BuildingCalculationResult(BaseModel):
    summary: CalculationSummary
    roof: RoofCalculationResult
    layout: StructuralLayoutResult
    steel: SteelCalculationResult
    panels: PanelCalculationResult
    cost: CostCalculationResult
    specification: SpecificationTables
    validation: list[ValidationMessage]
    disclaimer: EngineeringDisclaimer
    panel_optimization: dict[str, Any] = Field(default_factory=dict)
    structural_readiness: dict[str, Any] = Field(default_factory=dict)
    commercial: dict[str, Any] = Field(default_factory=dict)
    consistency: dict[str, Any] = Field(default_factory=dict)
    steel_fabrication: dict[str, Any] = Field(default_factory=dict)
    cost_estimate_v2: dict[str, Any] = Field(default_factory=dict)


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    config: BuildingConfiguration


class ProjectUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    note: str = Field(default="Обновление конфигурации", max_length=300)
    config: BuildingConfiguration | None = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: str
    version: int
    config: BuildingConfiguration
    summary: dict
    created_at: str
    updated_at: str


class ProjectVersionResponse(BaseModel):
    version_number: int
    note: str
    created_at: str
    summary: dict
    config: BuildingConfiguration
