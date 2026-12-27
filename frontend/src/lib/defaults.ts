import type { BuildingConfiguration, CurrencyCode, LayerVisibility } from "@/types/building";

export const DEFAULT_CONFIG: BuildingConfiguration = {
  project_name: "Промышленный склад 36×18",
  geometry: {
    length_m: 36,
    width_m: 18,
    eave_height_m: 6,
    ridge_height_m: 7.8,
    transverse_spans: 1,
    longitudinal_bay_spacing_m: 6,
  },
  structural: {
    system_type: "portal_frame",
    column_profile: "HEA240",
    rafter_profile: "IPE300",
    truss_chord_profile: "SHS120x120x6",
    truss_web_profile: "SHS80x80x4",
    purlin_profile: "UPE160",
    girt_profile: "UPE120",
    bracing_profile: "CHS60.3x3.2",
    purlin_spacing_m: 1.8,
    girt_spacing_m: 2.0,
    include_foundations: true,
    waste_factor_pct: 5,
  },
  roof: {
    roof_type: "gable",
    slope_angle_deg: 11.3,
    overhang_m: 0.4,
    slope_direction: "+x",
    multi_slope_bays: 2,
  },
  panels: {
    wall: {
      thickness_mm: 100,
      effective_width_m: 1.0,
      insulation_type: "PIR",
      coating_type: "Polyester 25 мкм",
      metal_thickness_mm: 0.5,
      color_hex: "#3E4654",
      waste_factor_pct: 6,
    },
    roof: {
      thickness_mm: 120,
      effective_width_m: 1.0,
      insulation_type: "PIR",
      coating_type: "Polyester 25 мкм",
      metal_thickness_mm: 0.5,
      color_hex: "#29303D",
      waste_factor_pct: 6,
    },
  },
  openings: [
    { id: "op-gate-1", kind: "gate", wall: "front", offset_m: 6.0, bottom_m: 0, width_m: 4.2, height_m: 4.5, quantity: 1, label: "Ворота №1" },
    { id: "op-gate-2", kind: "gate", wall: "front", offset_m: 12.0, bottom_m: 0, width_m: 4.2, height_m: 4.5, quantity: 1, label: "Ворота №2" },
    { id: "op-door-1", kind: "door", wall: "left", offset_m: 4.0, bottom_m: 0, width_m: 1.2, height_m: 2.2, quantity: 1, label: "Входная дверь" },
    { id: "op-win-1", kind: "window", wall: "left", offset_m: 10.5, bottom_m: 2.2, width_m: 2.4, height_m: 1.5, quantity: 1, label: "Окно 1" },
    { id: "op-win-2", kind: "window", wall: "left", offset_m: 16.5, bottom_m: 2.2, width_m: 2.4, height_m: 1.5, quantity: 1, label: "Окно 2" },
    { id: "op-win-3", kind: "window", wall: "left", offset_m: 22.5, bottom_m: 2.2, width_m: 2.4, height_m: 1.5, quantity: 1, label: "Окно 3" },
    { id: "op-win-4", kind: "window", wall: "right", offset_m: 12.0, bottom_m: 2.2, width_m: 3.0, height_m: 1.5, quantity: 1, label: "Окно 4" },
    { id: "op-win-5", kind: "window", wall: "right", offset_m: 24.0, bottom_m: 2.2, width_m: 3.0, height_m: 1.5, quantity: 1, label: "Окно 5" },
  ],
  pricing: {
    is_demo_prices: true,
    currency: "KZT",
    steel_per_ton: 680000,
    wall_panel_per_m2: 14500,
    roof_panel_per_m2: 16200,
    flashing_per_m: 2800,
    fasteners_per_m2: 650,
    foundation_per_pier: 185000,
    gate_each: 1250000,
    door_each: 210000,
    window_each: 145000,
    tech_opening_each: 95000,
    vent_each: 65000,
    fabrication_per_ton: 220000,
    delivery_flat: 950000,
    erection_per_m2: 11500,
    extra_works_flat: 0,
  },
  region: {
    city_key: "astana",
    max_transport_length_m: 12.0,
  },
  commercial: {
    include_vat: true,
    vat_pct: 12,
    margin_pct: 12,
  },
};

export interface BuildingPreset {
  id: string;
  name: string;
  desc: string;
  patch: (base: BuildingConfiguration) => BuildingConfiguration;
}

export const BUILDING_PRESETS: BuildingPreset[] = [
  {
    id: "warehouse",
    name: "Склад логистический",
    desc: "36×18×6 м · двускатная · рамный каркас",
    patch: () => JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as BuildingConfiguration,
  },
  {
    id: "factory",
    name: "Производственный цех",
    desc: "48×24×8 м · 2 пролёта · ферменная схема",
    patch: (base) => {
      const c = JSON.parse(JSON.stringify(base)) as BuildingConfiguration;
      c.project_name = "Производственный цех 48×24";
      c.geometry = { length_m: 48, width_m: 24, eave_height_m: 8, ridge_height_m: 10.2, transverse_spans: 2, longitudinal_bay_spacing_m: 6 };
      c.structural.system_type = "truss";
      c.structural.column_profile = "HEB240";
      c.roof.roof_type = "gable";
      c.panels.wall.color_hex = "#1E4470";
      return c;
    },
  },
  {
    id: "hangar",
    name: "Ангар с/х",
    desc: "24×12×5 м · односкатная · экономичный",
    patch: (base) => {
      const c = JSON.parse(JSON.stringify(base)) as BuildingConfiguration;
      c.project_name = "Ангар с/х 24×12";
      c.geometry = { length_m: 24, width_m: 12, eave_height_m: 5, ridge_height_m: 6.4, transverse_spans: 1, longitudinal_bay_spacing_m: 6 };
      c.structural.system_type = "portal_frame";
      c.roof.roof_type = "mono";
      c.panels.wall.color_hex = "#224635";
      c.panels.roof.color_hex = "#29303D";
      c.openings = [
        { id: "hg-1", kind: "gate", wall: "front", offset_m: 6, bottom_m: 0, width_m: 4.5, height_m: 4.0, quantity: 1, label: "Ворота" },
      ];
      return c;
    },
  },
  {
    id: "retail",
    name: "Торговый павильон",
    desc: "30×18×5.5 м · плоская с уклоном · остекление",
    patch: (base) => {
      const c = JSON.parse(JSON.stringify(base)) as BuildingConfiguration;
      c.project_name = "Торговый павильон 30×18";
      c.geometry = { length_m: 30, width_m: 18, eave_height_m: 5.5, ridge_height_m: 6.1, transverse_spans: 1, longitudinal_bay_spacing_m: 6 };
      c.roof.roof_type = "flat";
      c.roof.slope_angle_deg = 2.0;
      c.panels.wall.color_hex = "#A7B0BE";
      c.openings = [
        { id: "rt-1", kind: "window", wall: "front", offset_m: 5, bottom_m: 0.4, width_m: 5.0, height_m: 3.2, quantity: 1, label: "Витрина 1" },
        { id: "rt-2", kind: "window", wall: "front", offset_m: 13, bottom_m: 0.4, width_m: 5.0, height_m: 3.2, quantity: 1, label: "Витрина 2" },
        { id: "rt-3", kind: "door", wall: "front", offset_m: 9, bottom_m: 0, width_m: 1.8, height_m: 2.4, quantity: 1, label: "Вход" },
      ];
      return c;
    },
  },
];

export const DEFAULT_LAYERS: LayerVisibility = {
  foundations: true,
  columns: true,
  rafters: true,
  purlins: true,
  girts: true,
  bracing: true,
  wallPanels: true,
  roofPanels: true,
  openings: true,
  dimensions: true,
};

export const RAL_SWATCHES = [
  { name: "Антрацит RAL 7016", hex: "#29303D" },
  { name: "Графит RAL 7024", hex: "#3E4654" },
  { name: "Серый RAL 7035", hex: "#A7B0BE" },
  { name: "Синий RAL 5005", hex: "#1E4470" },
  { name: "Оранжевый RAL 2004", hex: "#C85A17" },
  { name: "Бордовый RAL 3009", hex: "#662C2B" },
  { name: "Зелёный RAL 6005", hex: "#224635" },
  { name: "Белый RAL 9003", hex: "#D6DAE0" },
];

export const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  KZT: "₸",
  RUB: "₽",
  USD: "$",
  EUR: "€",
};

export const CURRENCY_CONVERT_FROM_KZT: Record<CurrencyCode, number> = {
  KZT: 1,
  RUB: 0.195,
  USD: 0.002,
  EUR: 0.00185,
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString("ru-RU")} ${CURRENCY_SYMBOL[currency]}`;
}
