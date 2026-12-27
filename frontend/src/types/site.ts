export type TerrainMode = "flat" | "industrial" | "agricultural" | "natural";
export type Season = "summer" | "autumn" | "winter" | "spring";
export type TimeOfDay = "morning" | "noon" | "evening" | "golden" | "sunset" | "night";
export type SkyPreset = "clear" | "cloudy" | "overcast" | "sunset" | "night";
export type RoadSurface = "asphalt" | "concrete" | "gravel";
export type QualityTier = "low" | "medium" | "high";

export type SiteAssetKind =
  | "tractor"
  | "trailer"
  | "silo"
  | "forklift"
  | "crane_truck"
  | "sedan"
  | "suv"
  | "cargo_truck"
  | "semi_truck"
  | "container"
  | "lamp_post"
  | "tree_deciduous"
  | "tree_conifer"
  | "fence_segment";

export interface RoadItem {
  id: string;
  name: string;
  surface: RoadSurface;
  x: number;
  z: number;
  width_m: number;
  length_m: number;
  rotation_deg: number;
}

export interface ParkingItem {
  id: string;
  name: string;
  x: number;
  z: number;
  width_m: number;
  length_m: number;
  stall_type: "car" | "truck";
  rotation_deg: number;
}

export interface SiteAssetItem {
  id: string;
  kind: SiteAssetKind;
  x: number;
  z: number;
  rot_y: number;
  color: string;
}

export interface SiteState {
  enabled: boolean;
  width_m: number;
  length_m: number;
  terrain_mode: TerrainMode;
  season: Season;
  time_of_day: TimeOfDay;
  sky_preset: SkyPreset;
  quality: QualityTier;
  roads: RoadItem[];
  parking: ParkingItem[];
  assets: SiteAssetItem[];
}

export interface SiteScenarioDTO {
  id: string;
  name: string;
  description: string;
  building_preset: string;
  building_override: {
    project_name: string;
    length_m: number;
    width_m: number;
    eave_height_m: number;
    ridge_height_m: number;
    wall_color: string;
    roof_color: string;
  };
  site: Omit<SiteState, "quality">;
}
