export type RoofType = "mono" | "gable" | "hip" | "multi_slope" | "flat";
export type RoofSlopeDirection = "+x" | "-x" | "+z" | "-z";
export type StructuralSystem = "portal_frame" | "truss";
export type InsulationType = "PIR" | "PUR" | "mineral_wool";
export type WallId = "front" | "back" | "left" | "right";
export type OpeningKind = "window" | "door" | "gate" | "tech" | "vent";
export type CurrencyCode = "KZT" | "RUB" | "USD" | "EUR";

export type ViewMode = "full" | "frame" | "panels" | "transparent";
export type CameraPreset = "iso" | "front" | "back" | "left" | "right" | "top" | "human_eye" | "road_approach" | "parking_view";

export interface GeometryConfig {
  length_m: number;
  width_m: number;
  eave_height_m: number;
  ridge_height_m: number;
  transverse_spans: number;
  longitudinal_bay_spacing_m: number;
}

export interface StructuralConfig {
  system_type: StructuralSystem;
  column_profile: string;
  rafter_profile: string;
  truss_chord_profile: string;
  truss_web_profile: string;
  purlin_profile: string;
  girt_profile: string;
  bracing_profile: string;
  purlin_spacing_m: number;
  girt_spacing_m: number;
  include_foundations: boolean;
  waste_factor_pct: number;
}

export interface RoofConfig {
  roof_type: RoofType;
  slope_angle_deg: number;
  overhang_m: number;
  slope_direction: RoofSlopeDirection;
  multi_slope_bays: number;
}

export interface PanelSpec {
  thickness_mm: number;
  effective_width_m: number;
  insulation_type: InsulationType;
  coating_type: string;
  metal_thickness_mm: number;
  color_hex: string;
  waste_factor_pct: number;
}

export interface PanelsConfig {
  wall: PanelSpec;
  roof: PanelSpec;
}

export interface OpeningItem {
  id: string;
  kind: OpeningKind;
  wall: WallId;
  offset_m: number;
  bottom_m: number;
  width_m: number;
  height_m: number;
  quantity: number;
  label: string;
}

export interface PriceListConfig {
  is_demo_prices: boolean;
  currency: CurrencyCode;
  steel_per_ton: number;
  wall_panel_per_m2: number;
  roof_panel_per_m2: number;
  flashing_per_m: number;
  fasteners_per_m2: number;
  foundation_per_pier: number;
  gate_each: number;
  door_each: number;
  window_each: number;
  tech_opening_each: number;
  vent_each: number;
  fabrication_per_ton: number;
  delivery_flat: number;
  erection_per_m2: number;
  extra_works_flat: number;
}

export interface StructuralRegionConfig {
  city_key: string;
  max_transport_length_m: number;
}

export interface CommercialConfig {
  include_vat: boolean;
  vat_pct: number;
  margin_pct: number;
}

export interface BuildingConfiguration {
  project_name: string;
  geometry: GeometryConfig;
  structural: StructuralConfig;
  roof: RoofConfig;
  panels: PanelsConfig;
  openings: OpeningItem[];
  pricing: PriceListConfig;
  region: StructuralRegionConfig;
  commercial: CommercialConfig;
}

export interface ValidationMessage {
  severity: "info" | "warning" | "error";
  code: string;
  message: string;
  field?: string | null;
}

export interface RoofSlopeResult {
  name: string;
  horizontal_span_m: number;
  slope_length_m: number;
  length_with_overhang_m: number;
  run_length_m: number;
  area_net_m2: number;
  area_with_overhang_m2: number;
  panel_count: number;
  panel_length_m: number;
  angle_deg: number;
}

export interface RoofCalculationResult {
  roof_type: RoofType;
  effective_ridge_height_m: number;
  slope_angle_deg: number;
  rise_m: number;
  overhang_m: number;
  total_area_net_m2: number;
  total_area_with_overhang_m2: number;
  total_panel_count: number;
  slopes: RoofSlopeResult[];
}

export interface StructuralLayoutResult {
  frame_count: number;
  bay_count: number;
  actual_bay_spacing_m: number;
  transverse_span_count: number;
  transverse_span_width_m: number;
  outer_column_count: number;
  inner_column_count: number;
  endwall_column_count: number;
  total_column_count: number;
  foundation_pier_count: number;
  rafter_or_truss_count: number;
  purlin_line_count: number;
  girt_line_count: number;
  bracing_bay_count: number;
  frame_z_positions: number[];
  column_x_positions: number[];
}

export interface SteelMemberRow {
  name: string;
  member_type: string;
  profile_code: string;
  quantity: number;
  unit_length_m: number;
  total_length_m: number;
  surface_area_m2: number;
  mass_per_m_kg: number;
  total_mass_kg: number;
}

export interface SteelCalculationResult {
  members: SteelMemberRow[];
  total_steel_mass_net_kg: number;
  total_steel_mass_with_waste_kg: number;
  total_steel_mass_tons: number;
  total_surface_area_m2: number;
  steel_per_m2_footprint_kg: number;
  estimated_bolt_count: number;
  estimated_anchor_bolt_count: number;
  estimated_connection_plate_count: number;
}

export interface WallBreakdown {
  wall: WallId;
  label: string;
  gross_area_m2: number;
  openings_area_m2: number;
  net_area_m2: number;
  panel_count: number;
}

export interface PanelCalculationResult {
  wall_breakdown: WallBreakdown[];
  total_wall_gross_area_m2: number;
  total_openings_area_m2: number;
  total_wall_net_area_m2: number;
  total_wall_purchase_area_m2: number;
  total_wall_panel_count: number;
  roof_net_area_m2: number;
  roof_area_with_overhang_m2: number;
  roof_purchase_area_m2: number;
  roof_panel_count: number;
  flashing_corner_m: number;
  flashing_ridge_m: number;
  flashing_eave_m: number;
  flashing_gable_m: number;
  flashing_opening_trim_m: number;
  total_flashing_m: number;
  sealant_tape_m: number;
  self_drilling_screws_count: number;
}

export interface CostLineItem {
  category: string;
  label: string;
  group: "material" | "work";
  quantity: number;
  unit: string;
  unit_price: number;
  total: number;
}

export interface CostCalculationResult {
  currency: CurrencyCode;
  is_demo_prices: boolean;
  items: CostLineItem[];
  materials_total: number;
  works_total: number;
  grand_total: number;
  cost_per_m2_footprint: number;
}

export interface SpecRow {
  name: string;
  item_type: string;
  specification: string;
  quantity: number;
  unit: string;
  length_m?: number | null;
  area_m2?: number | null;
  mass_kg?: number | null;
  unit_price: number;
  total_price: number;
}

export interface SpecificationTables {
  steel: SpecRow[];
  wall_panels: SpecRow[];
  roof_panels: SpecRow[];
  flashing: SpecRow[];
  fasteners: SpecRow[];
  extras: SpecRow[];
}

export interface CalculationSummary {
  footprint_area_m2: number;
  gross_wall_area_m2: number;
  net_wall_area_m2: number;
  roof_area_with_overhang_m2: number;
  building_volume_m3: number;
  steel_mass_tons: number;
  total_panel_count: number;
  grand_total_cost: number;
  currency: CurrencyCode;
  is_demo_prices: boolean;
}

export interface EngineeringDisclaimer {
  is_structural_verification_complete: boolean;
  not_calculated_items: string[];
  note: string;
}

export interface PanelOptGroup {
  stock_bars_used: number;
  full_panels: number;
  custom_panels: number;
  reused_offcuts: number;
  total_required_m: number;
  total_stock_m: number;
  offcut_m: number;
  offcut_m2: number;
  waste_pct: number;
  waste_cost: number;
  stock_length_m: number;
}

export interface PanelOptimizationResult {
  max_transport_length_m: number;
  wall: PanelOptGroup;
  roof: PanelOptGroup;
  total_full_panels: number;
  total_custom_panels: number;
  total_reused_offcuts: number;
  total_offcut_m: number;
  total_offcut_m2: number;
  total_waste_cost: number;
  overall_waste_pct: number;
  transport_warnings: string[];
  wall_seam_count: number;
  strategy_comparison?: Array<{ strategy: string; total_bars: number; offcut_m: number }>;
}

export interface StructuralReadinessResult {
  region: {
    city_key: string;
    name: string;
    snow_zone: string;
    sk_kpa: number;
    wind_zone: string;
    qb_kpa: number;
    altitude_m: number;
    terrain: string;
  };
  available_cities: Array<{ key: string; name: string; snow_zone: string; wind_zone: string }>;
  standards: string[];
  loads: {
    dead_load_gk_kpa: number;
    snow_ground_sk_kpa: number;
    snow_shape_mu1: number;
    snow_roof_kpa: number;
    wind_base_qb_kpa: number;
    wind_peak_qp_kpa: number;
    uls_gravity_kpa: number;
    uls_with_wind_kpa: number;
    sls_characteristic_kpa: number;
    total_roof_uls_kn: number;
  };
  altitude_warning: string | null;
  tiers: {
    geometric_calculations: string[];
    preliminary_estimates: string[];
    normative_checks_passed: string[];
    engineer_verification_required: string[];
  };
  recommended_integrations: string[];
}

export interface SupplierComparisonRow {
  id: string;
  name: string;
  is_demo: boolean;
  lead_time_days: number;
  materials_and_works: number;
  total_with_vat: number;
  delta_vs_base: number;
  note: string;
}

export interface CommercialSummaryResult {
  currency: CurrencyCode;
  is_demo_prices: boolean;
  cost_base: number;
  margin_pct: number;
  margin_amount: number;
  net_offer_before_vat: number;
  include_vat: boolean;
  vat_pct: number;
  vat_amount: number;
  total_with_vat: number;
  supplier_comparison: SupplierComparisonRow[];
}

export interface ConsistencyReport {
  is_consistent: boolean;
  checks_passed: string[];
  discrepancies: Array<{ code: string; message: string }>;
  manifests: {
    geometry: { total_elements: number; unique_ids_count: number; total_length_m: number; total_mass_kg: number };
    calculation: { total_elements: number; total_length_m: number; total_mass_kg: number };
    bom: { total_elements: number; total_length_m: number; total_mass_kg: number };
  };
}

export interface SteelFabricationPlan {
  kerf_mm: number;
  trim_mm: number;
  total_bars_used: number;
  total_cuts: number;
  total_stock_m: number;
  total_parts_m: number;
  total_reusable_offcut_m: number;
  total_scrap_m: number;
  overall_waste_pct: number;
  profiles: Array<{
    profile_code: string;
    piece_count: number;
    strategy: string;
    stock_length_m: number;
    bars_used: number;
    cut_count: number;
    reusable_offcut_m: number;
    scrap_m: number;
    waste_pct: number;
  }>;
}

export interface CostEstimateV2Item {
  id: string;
  group: string;
  category: string;
  name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total: number;
  currency: CurrencyCode;
  formula: string;
  waste_included: boolean;
  source_status: "user_price" | "demo_placeholder" | "missing";
  source_label: string;
  region: string;
  price_date: string;
}

export interface CostEstimateV2 {
  engine_version: string;
  precision: string;
  currency: CurrencyCode;
  region: string;
  calculated_at: string;
  is_demo_prices: boolean;
  materials_total: number;
  works_total: number;
  direct_subtotal: number;
  contingency_pct: number;
  contingency_amount: number;
  margin_pct: number;
  margin_amount: number;
  net_before_vat: number;
  include_vat: boolean;
  vat_pct: number;
  vat_amount: number;
  grand_total: number;
  cost_per_m2: number;
  cost_per_ton_steel: number;
  missing_price_count: number;
  items: CostEstimateV2Item[];
  category_breakdown: Array<{ key: string; label: string; amount: number; share_pct: number }>;
  scenarios: Array<{ id: string; label: string; total: number; assumption: string }>;
  excluded_items: string[];
}

export interface BuildingCalculationResult {
  summary: CalculationSummary;
  roof: RoofCalculationResult;
  layout: StructuralLayoutResult;
  steel: SteelCalculationResult;
  panels: PanelCalculationResult;
  cost: CostCalculationResult;
  specification: SpecificationTables;
  validation: ValidationMessage[];
  disclaimer: EngineeringDisclaimer;
  panel_optimization?: PanelOptimizationResult;
  structural_readiness?: StructuralReadinessResult;
  commercial?: CommercialSummaryResult;
  consistency?: ConsistencyReport;
  steel_fabrication?: SteelFabricationPlan;
  cost_estimate_v2?: CostEstimateV2;
}

export interface SteelProfileDTO {
  code: string;
  family: string;
  name: string;
  height_mm: number;
  width_mm: number;
  thickness_mm: number;
  area_cm2: number;
  mass_kg_per_m: number;
  perimeter_m: number;
}

export interface SavedProject {
  id: string;
  name: string;
  description: string;
  version: number;
  config: BuildingConfiguration;
  summary: Partial<CalculationSummary>;
  created_at: string;
  updated_at: string;
}

export interface ProjectVersion {
  version_number: number;
  note: string;
  created_at: string;
  summary: Partial<CalculationSummary>;
  config: BuildingConfiguration;
}

export interface LayerVisibility {
  foundations: boolean;
  columns: boolean;
  rafters: boolean;
  purlins: boolean;
  girts: boolean;
  bracing: boolean;
  wallPanels: boolean;
  roofPanels: boolean;
  openings: boolean;
  dimensions: boolean;
}
