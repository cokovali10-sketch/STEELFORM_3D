"use client";

import React, { useState } from "react";
import { CheckCircle2, FileUp, Loader2, Ruler } from "lucide-react";
import { SectionTitle, SliderField } from "@/components/panels/FieldControls";
import { apiAnalyzeDrawing, type DrawingAnalysisResult } from "@/lib/api";
import { useConfigStore } from "@/store/useConfigStore";

export function DrawingImportPanel() {
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [knownLength, setKnownLength] = useState<number>(36);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<DrawingAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualLength, setManualLength] = useState<number>(36);
  const [manualWidth, setManualWidth] = useState<number>(18);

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
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка анализа чертежа");
    } finally {
      setLoading(false);
    }
  };

  const applyGeometry = () => {
    updateConfig((c) => {
      c.geometry.length_m = manualLength;
      c.geometry.width_m = manualWidth;
      return c;
    }, "импорт чертежа");
  };

  return (
    <div className="space-y-4">
      <SectionTitle>Загрузка чертежа клиента</SectionTitle>
      <label className="block border border-dashed border-white/20 hover:border-accent/60 rounded-lg p-4 text-center cursor-pointer transition bg-obsidian/50">
        <FileUp className="w-6 h-6 mx-auto text-accent mb-1.5" />
        <div className="text-[11px] font-medium text-steel-200">
          {file ? file.name : "Выберите PNG, JPG, PDF, SVG или DXF"}
        </div>
        <div className="text-[10px] text-steel-400 mt-0.5">
          Предварительное извлечение с обязательной ручной проверкой
        </div>
        <input
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,.svg,.dxf"
          onChange={onFileChange}
          className="hidden"
        />
      </label>

      {previewUrl && (
        <div className="rounded-lg overflow-hidden border border-white/10 bg-black/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Предпросмотр чертежа" className="w-full max-h-40 object-contain" />
        </div>
      )}

      <SliderField
        label="Калибровка длины (известный размер)"
        value={knownLength}
        min={6}
        max={160}
        step={1}
        unit="м"
        hint="Укажите известную длину здания на чертеже для масштабирования растра/PDF."
        onChange={setKnownLength}
      />

      <button
        disabled={!file || loading}
        onClick={handleAnalyze}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-white/10 hover:bg-white/15 disabled:opacity-40 text-steel-50 text-xs font-medium transition border border-white/10"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ruler className="w-3.5 h-3.5" />}
        Анализировать файл
      </button>

      {error && <p className="text-[11px] text-red-400">{error}</p>}

      {analysis && (
        <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3 space-y-2.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-steel-400">Формат:</span>
            <span className="font-mono uppercase text-steel-50">{analysis.format}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-steel-400">Уверенность:</span>
            <span className="font-mono text-amber-400">{analysis.confidence}</span>
          </div>
          {analysis.warnings.map((w, i) => (
            <p key={i} className="text-[10px] text-amber-300/90 leading-snug bg-amber-500/10 rounded p-2 border border-amber-500/20">
              {w}
            </p>
          ))}

          <SectionTitle>Подтвердите размеры вручную</SectionTitle>
          <SliderField label="Длина (Z)" value={manualLength} min={6} max={160} step={0.5} unit="м" onChange={setManualLength} />
          <SliderField label="Ширина (X)" value={manualWidth} min={6} max={80} step={0.5} unit="м" onChange={setManualWidth} />
          <button
            onClick={applyGeometry}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Применить к 3D-модели
          </button>
        </div>
      )}
    </div>
  );
}
