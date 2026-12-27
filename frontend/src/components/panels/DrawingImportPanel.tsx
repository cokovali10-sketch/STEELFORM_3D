"use client";

import React, { useState } from "react";
import { CheckCircle2, FileUp, Loader2, Ruler } from "lucide-react";
import { SectionTitle, SliderField } from "@/components/panels/FieldControls";
import { apiAnalyzeDrawing, type DrawingAnalysisResult } from "@/lib/api";
import { useConfigStore } from "@/store/useConfigStore";

export function DrawingImportPanel() {
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [knownLength, setKnownLength] = useState<number>(36);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<DrawingAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualLength, setManualLength] = useState<number>(36);
  const [manualWidth, setManualWidth] = useState<number>(18);
  const [manualSpans, setManualSpans] = useState<number>(1);
  const [manualBay, setManualBay] = useState<number>(6);
  const [applyOpenings, setApplyOpenings] = useState<boolean>(true);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setAnalysis(null);
    setError(null);
    if (f.type.startsWith("image/")) {
      setPreviewUrl(URL.createObjectURL(f));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiAnalyzeDrawing(file, knownLength);
      setAnalysis(res);
      if (res.suggested_geometry) {
        setManualLength(res.suggested_geometry.length_m);
        setManualWidth(res.suggested_geometry.width_m);
        if (res.suggested_geometry.transverse_spans) {
          setManualSpans(res.suggested_geometry.transverse_spans);
        }
        if (res.suggested_geometry.longitudinal_bay_spacing_m) {
          setManualBay(res.suggested_geometry.longitudinal_bay_spacing_m);
        }
      }
      pushToast("info", "Контур, оси и проёмы извлечены — проверьте результат");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка анализа чертежа");
    } finally {
      setLoading(false);
    }
  };

  const applyAllExtracted = () => {
    updateConfig((c) => {
      c.geometry.length_m = manualLength;
      c.geometry.width_m = manualWidth;
      c.geometry.transverse_spans = manualSpans;
      c.geometry.longitudinal_bay_spacing_m = manualBay;
      if (analysis?.suggested_geometry?.roof_type) {
        c.roof.roof_type = analysis.suggested_geometry.roof_type;
      }
      if (applyOpenings && analysis?.candidate_openings && analysis.candidate_openings.length > 0) {
        c.openings = analysis.candidate_openings.map((o, idx) => ({
          id: `cv-op-${Date.now()}-${idx}`,
          kind: o.kind,
          wall: o.wall,
          offset_m: o.offset_m,
          bottom_m: o.bottom_m,
          width_m: o.width_m,
          height_m: o.height_m,
          quantity: 1,
          label: o.label,
        }));
      }
      return c;
    }, "полный импорт чертежа (CV)");
    pushToast("success", "Геометрия, сетка осей, кровля и проёмы применены к 3D-модели");
  };

  const contourPoly =
    analysis?.contour_points_norm && analysis.contour_points_norm.length > 2
      ? analysis.contour_points_norm.map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`).join(" ")
      : "";

  return (
    <div className="space-y-4">
      <SectionTitle>Загрузка чертежа (CV-распознавание)</SectionTitle>
      <label className="block border border-dashed border-white/20 hover:border-accent/60 rounded-lg p-4 text-center cursor-pointer transition bg-obsidian/50">
        <FileUp className="w-6 h-6 mx-auto text-accent mb-1.5" />
        <div className="text-[11px] font-medium text-steel-200">
          {file ? file.name : "Выберите PNG, JPG, PDF, SVG или DXF"}
        </div>
        <div className="text-[10px] text-steel-400 mt-0.5">
          Извлекает контур, оси, пролёты, шаг рам, тип кровли и проёмы
        </div>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,.svg,.dxf"
          onChange={onFileChange}
          className="hidden"
        />
      </label>

      {previewUrl && (
        <div className="relative rounded-lg overflow-hidden border border-white/10 bg-black/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Предпросмотр чертежа" className="w-full max-h-48 object-contain" />
          {analysis && (contourPoly || (analysis.grid_x_norm?.length ?? 0) > 0) && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {(analysis.grid_x_norm || []).map((gx, i) => (
                <line
                  key={`gx-${i}`}
                  x1={gx * 100}
                  y1={0}
                  x2={gx * 100}
                  y2={100}
                  stroke="#38BDF8"
                  strokeWidth="0.6"
                  strokeDasharray="2,2"
                  opacity="0.85"
                />
              ))}
              {(analysis.grid_y_norm || []).map((gy, i) => (
                <line
                  key={`gy-${i}`}
                  x1={0}
                  y1={gy * 100}
                  x2={100}
                  y2={gy * 100}
                  stroke="#38BDF8"
                  strokeWidth="0.6"
                  strokeDasharray="2,2"
                  opacity="0.85"
                />
              ))}
              {contourPoly && (
                <polygon
                  points={contourPoly}
                  fill="rgba(249,115,22,0.16)"
                  stroke="#F97316"
                  strokeWidth="1.2"
                />
              )}
            </svg>
          )}
        </div>
      )}

      <SliderField
        label="Калибровка длины (известный размер)"
        value={knownLength}
        min={6}
        max={160}
        step={1}
        unit="м"
        hint="Укажите известную длину здания на чертеже для точного масштаба."
        onChange={setKnownLength}
      />

      <button
        disabled={!file || loading}
        onClick={handleAnalyze}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-white/10 hover:bg-white/15 disabled:opacity-40 text-steel-50 text-xs font-medium transition border border-white/10"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ruler className="w-3.5 h-3.5" />}
        Распознать всё (контур, оси, проёмы)
      </button>

      {error && <p className="text-[11px] text-red-400">{error}</p>}

      {analysis && (
        <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3 space-y-2.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-steel-400">Форма контура:</span>
            <span className="font-mono text-accent">
              {analysis.shape_type === "non_rectangular" ? "Нестандартная" : "Прямоугольная"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Найдено осей (X / Y):</span>
            <span className="font-mono text-steel-50">
              {analysis.grid_x_norm?.length || 0} / {analysis.grid_y_norm?.length || 0}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Найдено проёмов:</span>
            <span className="font-mono text-steel-50">
              {analysis.candidate_openings?.length || 0} шт
            </span>
          </div>
          {analysis.suggested_geometry?.roof_type && (
            <div className="flex justify-between">
              <span className="text-steel-400">Тип кровли (оценка):</span>
              <span className="font-mono text-steel-50">{analysis.suggested_geometry.roof_type}</span>
            </div>
          )}

          {analysis.warnings.map((w, i) => (
            <p key={i} className="text-[10px] text-amber-300/90 leading-snug bg-amber-500/10 rounded p-2 border border-amber-500/20">
              {w}
            </p>
          ))}

          <SectionTitle>Подтвердите извлечённые параметры</SectionTitle>
          <SliderField label="Длина (Z)" value={manualLength} min={6} max={160} step={0.5} unit="м" onChange={setManualLength} />
          <SliderField label="Ширина (X)" value={manualWidth} min={6} max={80} step={0.5} unit="м" onChange={setManualWidth} />
          <SliderField label="Поперечные пролёты" value={manualSpans} min={1} max={6} step={1} unit="шт" onChange={(v) => setManualSpans(Math.round(v))} />
          <SliderField label="Шаг рам" value={manualBay} min={3} max={12} step={0.5} unit="м" onChange={setManualBay} />

          {(analysis.candidate_openings?.length ?? 0) > 0 && (
            <label className="flex items-center gap-2 text-[10.5px] text-steel-200 cursor-pointer">
              <input
                type="checkbox"
                checked={applyOpenings}
                onChange={(e) => setApplyOpenings(e.target.checked)}
                className="accent-orange-500"
              />
              Перенести найденные проёмы ({analysis.candidate_openings!.length} шт)
            </label>
          )}

          <button
            onClick={applyAllExtracted}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Применить всё к 3D-модели
          </button>
        </div>
      )}
    </div>
  );
}
