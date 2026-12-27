"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { SectionTitle, SelectField, SliderField } from "@/components/panels/FieldControls";
import { useConfigStore } from "@/store/useConfigStore";
import type { OpeningKind, WallId } from "@/types/building";

const KIND_LABELS: Record<OpeningKind, string> = {
  gate: "Ворота промышленные",
  door: "Дверь",
  window: "Окно",
  tech: "Тех. проём",
  vent: "Вентиляция",
};

const WALL_LABELS: Record<WallId, string> = {
  front: "Передний торец (+Z)",
  back: "Задний торец (-Z)",
  left: "Левый фасад (-X)",
  right: "Правый фасад (+X)",
};

export function OpeningsPanel() {
  const config = useConfigStore((s) => s.config);
  const addOpening = useConfigStore((s) => s.addOpening);
  const updateOpening = useConfigStore((s) => s.updateOpening);
  const removeOpening = useConfigStore((s) => s.removeOpening);

  const [kind, setKind] = useState<OpeningKind>("gate");
  const [wall, setWall] = useState<WallId>("front");

  const handleAdd = () => {
    const defaults: Record<OpeningKind, { w: number; h: number; b: number }> = {
      gate: { w: 4.0, h: 4.2, b: 0 },
      door: { w: 1.2, h: 2.2, b: 0 },
      window: { w: 2.4, h: 1.5, b: 2.2 },
      tech: { w: 1.5, h: 1.5, b: 1.0 },
      vent: { w: 1.0, h: 0.8, b: Math.max(1.5, config.geometry.eave_height_m - 1.5) },
    };
    const d = defaults[kind];
    const maxLen = wall === "front" || wall === "back" ? config.geometry.width_m : config.geometry.length_m;
    addOpening({
      id: `op-${Date.now()}`,
      kind,
      wall,
      offset_m: Number((maxLen / 2).toFixed(1)),
      bottom_m: d.b,
      width_m: d.w,
      height_m: d.h,
      quantity: 1,
      label: `${KIND_LABELS[kind].split(" ")[0]} #${config.openings.length + 1}`,
    });
  };

  return (
    <div className="space-y-4">
      <SectionTitle>Добавить проём</SectionTitle>
      <div className="space-y-2 rounded-lg bg-obsidian/60 border border-white/8 p-3">
        <SelectField
          label="Тип элемента"
          value={kind}
          options={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
          onChange={(v) => setKind(v as OpeningKind)}
        />
        <SelectField
          label="Стена размещения"
          value={wall}
          options={Object.entries(WALL_LABELS).map(([value, label]) => ({ value, label }))}
          onChange={(v) => setWall(v as WallId)}
        />
        <button
          onClick={handleAdd}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs transition"
        >
          <Plus className="w-3.5 h-3.5" /> Добавить на 3D-модель
        </button>
      </div>

      <SectionTitle>Размещённые проёмы ({config.openings.length})</SectionTitle>
      <div className="space-y-2.5">
        {config.openings.length === 0 && (
          <p className="text-[11px] text-steel-400">Проёмы отсутствуют. Площадь стен считается без вычетов.</p>
        )}
        {config.openings.map((op) => {
          const wallMax = op.wall === "front" || op.wall === "back" ? config.geometry.width_m : config.geometry.length_m;
          return (
            <div key={op.id} className="rounded-lg bg-obsidian/70 border border-white/8 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  value={op.label}
                  onChange={(e) => updateOpening(op.id, { label: e.target.value })}
                  className="bg-transparent text-[11px] font-semibold text-steel-50 outline-none border-b border-transparent focus:border-accent flex-1 min-w-0"
                />
                <span className="text-[9.5px] uppercase px-1.5 py-0.5 rounded bg-white/5 text-steel-400">
                  {op.wall}
                </span>
                <button
                  onClick={() => removeOpening(op.id)}
                  className="text-steel-400 hover:text-red-400 transition"
                  title="Удалить проём"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <SliderField
                  label="Ширина"
                  value={op.width_m}
                  min={0.5}
                  max={10}
                  step={0.1}
                  unit="м"
                  onChange={(v) => updateOpening(op.id, { width_m: v })}
                />
                <SliderField
                  label="Высота"
                  value={op.height_m}
                  min={0.5}
                  max={8}
                  step={0.1}
                  unit="м"
                  onChange={(v) => updateOpening(op.id, { height_m: v })}
                />
              </div>
              <SliderField
                label="Смещение по стене"
                value={Math.min(wallMax - 0.5, op.offset_m)}
                min={0.5}
                max={Math.max(1, wallMax - 0.5)}
                step={0.2}
                unit="м"
                onChange={(v) => updateOpening(op.id, { offset_m: v })}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
