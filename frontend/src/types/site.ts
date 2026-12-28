export type TerrainMode = "flat" | "industrial" | "agricultural" | "natural";
export type TerrainMaterial =
  | "grass"
  | "dry_grass"
  | "soil"
  | "sand"
  | "gravel"
  | "asphalt"
  | "concrete"
  | "snow"
  | "mud"
  | "rock";
export type TerrainPreset = "flat" | "gentle_slope" | "hills" | "basin";
export type Season = "summer" | "autumn" | "winter" | "spring";
export type WeatherMode = "clear" | "cloudy" | "overcast" | "light_rain" | "heavy_rain" | "snowfall" | "fog";
export type TimeOfDay = "morning" | "noon" | "afternoon" | "golden" | "sunset" | "evening" | "blue_hour" | "night";
export type SkyPreset = "clear" | "cloudy" | "overcast" | "sunset" | "night";
export type RoadSurface = "asphalt" | "concrete" | "gravel";
export type QualityTier = "low" | "medium" | "high" | "ultra";

export type HdriPresetId =
  | "clear_sky"
  | "cloudy_sky"
  | "overcast"
  | "sunset_sky"
  | "golden_hour"
  | "blue_hour"
  | "agricultural_field"
  | "industrial_area"
  | "forest_env"
  | "studio_neutral"
  | "night_env"
  | "custom";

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
  | "fence_segment"
  // v4.1 extended procedural catalog
  | "combine_harvester"
  | "sprayer"
  | "baler"
  | "telehandler"
  | "wheel_loader"
  | "excavator"
  | "pickup"
  | "van"
  | "bus"
  | "fuel_tank"
  | "hvac_unit"
  | "canopy"
  | "gate_barrier"
  | "custom_glb";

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
  scale?: number;
  glb_url?: string;
  glb_name?: string;
}

export interface HdriSettings {
  enabled: boolean;
  preset: HdriPresetId;
  rotation_deg: number;
  intensity: number;
  exposure: number;
  blur: number;
  show_background: boolean;
  bg_brightness: number;
  custom_name?: string | null;
}

export interface TerrainState {
  preset: TerrainPreset;
  grid_size: number;
  heightmap: number[]; // grid_size * grid_size values in meters
  material: TerrainMaterial;
  show_height_map: boolean;
}

export interface PbrOverride {
  metalness: number;
  roughness: number;
  emissive_intensity: number;
  opacity: number;
}

export interface SavedCamera {
  id: string;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface RenderStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  qualityActive: QualityTier;
}

export interface SiteState {
  schema_version: number;
  enabled: boolean;
  fence_enabled?: boolean;
  width_m: number;
  length_m: number;
  terrain_mode: TerrainMode;
  season: Season;
  weather: WeatherMode;
  time_of_day: TimeOfDay;
  sky_preset: SkyPreset;
  quality: QualityTier;
  hdri: HdriSettings;
  terrain: TerrainState;
  ground_pbr: PbrOverride;
  roads: RoadItem[];
  parking: ParkingItem[];
  assets: SiteAssetItem[];
  saved_cameras: SavedCamera[];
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
  site: Partial<SiteState> & {
    enabled: boolean;
    width_m: number;
    length_m: number;
    terrain_mode: TerrainMode;
    season: Season;
    time_of_day: TimeOfDay;
    sky_preset: SkyPreset;
    roads: RoadItem[];
    parking: ParkingItem[];
    assets: SiteAssetItem[];
  };
}

export interface HdriPresetDTO {
  id: HdriPresetId;
  name: string;
  category: string;
  source: string;
  license: string;
  resolution: string;
  file_type: string;
  author: string;
  sun_elevation: number;
  sun_azimuth: number;
  zenith_color: string;
  horizon_color: string;
  ground_color: string;
  sun_color: string;
  sun_intensity: number;
  default_exposure: number;
}

export interface ExtendedAssetDTO {
  id: SiteAssetKind;
  name: string;
  category: string;
  w: number;
  l: number;
  h: number;
  default_color: string;
  license: string;
  source: string;
  dimensions_verified: boolean;
  pivot: string;
  glb_replaceable: boolean;
}
