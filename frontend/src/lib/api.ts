import type {
  BuildingCalculationResult,
  BuildingConfiguration,
  ProjectVersion,
  SavedProject,
  SteelProfileDTO,
} from "@/types/building";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiCalculate(config: BuildingConfiguration): Promise<BuildingCalculationResult> {
  const res = await fetch(`${API_BASE}/api/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  return handleJson<BuildingCalculationResult>(res);
}

export async function apiFetchProfiles(): Promise<SteelProfileDTO[]> {
  const res = await fetch(`${API_BASE}/api/catalog/profiles`);
  const data = await handleJson<{ profiles: SteelProfileDTO[] }>(res);
  return data.profiles;
}

export async function apiListProjects(): Promise<SavedProject[]> {
  const res = await fetch(`${API_BASE}/api/projects`);
  const data = await handleJson<{ projects: SavedProject[] }>(res);
  return data.projects;
}

export async function apiCreateProject(name: string, description: string, config: BuildingConfiguration): Promise<SavedProject> {
  const res = await fetch(`${API_BASE}/api/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description, config }),
  });
  return handleJson<SavedProject>(res);
}

export async function apiUpdateProject(
  id: string,
  payload: { name?: string; description?: string; note?: string; config?: BuildingConfiguration }
): Promise<SavedProject> {
  const res = await fetch(`${API_BASE}/api/projects/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<SavedProject>(res);
}

export async function apiDuplicateProject(id: string): Promise<SavedProject> {
  const res = await fetch(`${API_BASE}/api/projects/${id}/duplicate`, { method: "POST" });
  return handleJson<SavedProject>(res);
}

export async function apiDeleteProject(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/projects/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function apiListVersions(id: string): Promise<ProjectVersion[]> {
  const res = await fetch(`${API_BASE}/api/projects/${id}/versions`);
  const data = await handleJson<{ versions: ProjectVersion[] }>(res);
  return data.versions;
}

export interface PdfMeta {
  company_name?: string;
  client_name?: string;
  contact_info?: string;
  valid_days?: number;
}

export async function apiDownloadExport(
  format: "pdf" | "xlsx" | "csv" | "json" | "dxf" | "ifc",
  config: BuildingConfiguration,
  snapshotBase64?: string | null,
  pdfMeta?: PdfMeta
): Promise<void> {
  const body =
    format === "pdf"
      ? { config, snapshot_base64: snapshotBase64 || null, ...(pdfMeta || {}) }
      : config;
  const res = await fetch(`${API_BASE}/api/export/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Ошибка экспорта ${format.toUpperCase()}: HTTP ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `steelform-${config.project_name.replace(/[^\wа-яА-Я0-9-]+/g, "_")}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface DrawingAnalysisResult {
  filename: string;
  format: string;
  size_bytes: number;
  requires_user_confirmation: boolean;
  confidence: string;
  warnings: string[];
  metadata: Record<string, unknown>;
  shape_type?: string;
  contour_points_norm?: number[][];
  grid_x_norm?: number[];
  grid_y_norm?: number[];
  candidate_openings?: Array<{
    kind: "window" | "door" | "gate" | "tech" | "vent";
    wall: "front" | "back" | "left" | "right";
    offset_m: number;
    width_m: number;
    height_m: number;
    bottom_m: number;
    label: string;
  }>;
  suggested_geometry: {
    length_m: number;
    width_m: number;
    longitudinal_bay_spacing_m?: number;
    transverse_spans?: number;
    roof_type?: "mono" | "gable" | "hip" | "multi_slope" | "flat";
  } | null;
  detected_dimensions: Array<{ value: number; source: string }>;
}

export async function apiAnalyzeDrawing(file: File, knownLengthM?: number): Promise<DrawingAnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  if (knownLengthM && knownLengthM > 0) {
    form.append("known_length_m", String(knownLengthM));
  }
  const res = await fetch(`${API_BASE}/api/drawings/analyze`, { method: "POST", body: form });
  return handleJson<DrawingAnalysisResult>(res);
}

export async function apiImportPricesCsv(file: File): Promise<{ updated_fields: Record<string, number>; count: number }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/commercial/import-prices`, { method: "POST", body: form });
  return handleJson<{ updated_fields: Record<string, number>; count: number }>(res);
}
