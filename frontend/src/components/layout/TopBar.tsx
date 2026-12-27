"use client";

import React, { useState } from "react";
import {
  Box,
  Calculator,
  Check,
  Cpu,
  Download,
  FileSpreadsheet,
  FolderKanban,
  LayoutTemplate,
  MapPin,
  Menu,
  PackageSearch,
  Redo2,
  Save,
  Search,
  ShieldAlert,
  BarChart3,
  Undo2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useConfigStore } from "@/store/useConfigStore";

export function TopBar() {
  const config = useConfigStore((s) => s.config);
  const isDirty = useConfigStore((s) => s.isDirty);
  const lastSavedAt = useConfigStore((s) => s.lastSavedAt);
  const setActiveModal = useConfigStore((s) => s.setActiveModal);
  const saveProject = useConfigStore((s) => s.saveProject);
  const setMobileLeftOpen = useConfigStore((s) => s.setMobileLeftOpen);
  const setMobileRightOpen = useConfigStore((s) => s.setMobileRightOpen);
  const mobileLeftOpen = useConfigStore((s) => s.mobileLeftOpen);
  const mobileRightOpen = useConfigStore((s) => s.mobileRightOpen);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const undo = useConfigStore((s) => s.undo);
  const redo = useConfigStore((s) => s.redo);
  const canUndo = useConfigStore((s) => s.past.length > 0);
  const canRedo = useConfigStore((s) => s.future.length > 0);
  const setCommandOpen = useConfigStore((s) => s.setCommandOpen);
  const pushToast = useConfigStore((s) => s.pushToast);

  // Detect mismatch between dimensions in project name (e.g. "36×18") and live geometry
  const dimMatch = config.project_name.match(/(\d+)\s*[×xX]\s*(\d+)/);
  const expectedL = Math.round(config.geometry.length_m);
  const expectedW = Math.round(config.geometry.width_m);
  const hasNameDrift =
    Boolean(dimMatch) &&
    (Number(dimMatch![1]) !== expectedL || Number(dimMatch![2]) !== expectedW);

  const syncProjectName = () => {
    const nextName = config.project_name.replace(/\d+\s*[×xX]\s*\d+/, `${expectedL}×${expectedW}`);
    updateConfig((c) => { c.project_name = nextName; return c; }, "название");
    pushToast("info", `Название обновлено: ${nextName}`);
  };

  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveProject();
      setSavedFlash(true);
      pushToast("success", "Проект сохранён");
      setTimeout(() => setSavedFlash(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <header className="h-14 shrink-0 glass-panel border-x-0 border-t-0 flex items-center justify-between px-3 md:px-4 gap-3 z-30">
      {/* Left: mobile toggle + brand + project title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={() => setMobileLeftOpen(!mobileLeftOpen)}
          className="lg:hidden p-2 rounded-md border border-white/10 hover:bg-white/5 text-steel-200"
          aria-label="Параметры"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent to-orange-700 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Box className="w-4 h-4 text-obsidian stroke-[2.5]" />
          </div>
          <div className="leading-none hidden sm:block">
            <div className="text-sm font-bold tracking-tight text-steel-50">
              STEELFORM <span className="text-accent">3D</span>
            </div>
            <div className="text-[9px] uppercase tracking-[0.18em] text-steel-400">Engineering Suite</div>
          </div>
        </div>

        <div className="h-5 w-px bg-white/10 hidden md:block" />

        <input
          value={config.project_name}
          onChange={(e) => updateConfig((c) => { c.project_name = e.target.value; return c; }, "название")}
          className="hidden md:block bg-transparent border border-transparent hover:border-white/10 focus:border-accent rounded px-2 py-1 text-xs font-medium text-steel-50 outline-none w-44 2xl:w-56 min-w-0 truncate"
          title="Название проекта"
        />
        {hasNameDrift && (
          <button
            onClick={syncProjectName}
            title="Размеры изменились — обновить название проекта"
            className="hidden xl:inline-flex text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20 rounded px-1.5 py-0.5 transition"
          >
            Обновить → {expectedL}×{expectedW}
          </button>
        )}
        {isDirty ? (
          <span className="hidden xl:inline-flex text-[10px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5">
            Изменено
          </span>
        ) : lastSavedAt ? (
          <span className="hidden xl:inline-flex text-[10px] text-emerald-400/90">
            Сохранено {lastSavedAt}
          </span>
        ) : null}
      </div>

      {/* Right: action buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => setCommandOpen(true)}
          title="Командная палитра (Ctrl+K)"
          className="hidden 2xl:flex items-center gap-1.5 px-2 py-1.5 rounded-md text-[10.5px] text-steel-300 bg-white/5 border border-white/10 hover:bg-white/10 transition whitespace-nowrap"
        >
          <Search className="w-3 h-3" />
          <span className="font-mono text-[9.5px] text-steel-400">Ctrl+K</span>
        </button>

        <ThemeToggle />

        <div className="hidden lg:flex items-center rounded-md bg-white/5 border border-white/10 overflow-hidden">
          <button
            onClick={undo}
            disabled={!canUndo}
            title="Отменить (Undo)"
            className="p-1.5 text-steel-200 hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/10" />
          <button
            onClick={redo}
            disabled={!canRedo}
            title="Повторить (Redo)"
            className="p-1.5 text-steel-200 hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => setActiveModal("presets")}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition"
          title="Шаблоны промышленных зданий"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-accent" />
          <span className="hidden xl:inline">Шаблоны</span>
        </button>

        <button
          onClick={() => setActiveModal("disclaimer")}
          className="hidden md:flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition whitespace-nowrap"
          title="Ограничения предварительного расчёта"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden 2xl:inline">О расчёте</span>
        </button>

        <button
          onClick={() => setActiveModal("projects")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <FolderKanban className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Проекты</span>
        </button>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition disabled:opacity-50"
        >
          {savedFlash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{saving ? "..." : savedFlash ? "Сохранено" : "Сохранить"}</span>
        </button>

        <button
          onClick={() => setActiveModal("site")}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 transition whitespace-nowrap"
          title="Site & Environment Studio v4.0 (участок, дороги, техника, сезоны, AI)"
        >
          <MapPin className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Участок v4.1</span>
        </button>

        <button
          onClick={() => setActiveModal("v3")}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-accent bg-accent/10 border border-accent/30 hover:bg-accent/20 transition"
          title="Инженерный центр v3.0 (Аналитика, Чертежи, MBOM, AI)"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Центр v3</span>
        </button>

        <button
          onClick={() => setActiveModal("procurement")}
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition"
          title="Закупки, поставщики и курсы валют"
        >
          <PackageSearch className="w-3.5 h-3.5 text-accent" />
          <span className="hidden xl:inline">Закупки</span>
        </button>

        <button
          onClick={() => setActiveModal("estimate")}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <Calculator className="w-3.5 h-3.5 text-accent" />
          <span className="hidden md:inline">Смета</span>
        </button>

        <button
          onClick={() => setActiveModal("spec")}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-steel-200 bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Спецификация</span>
        </button>

        <button
          onClick={() => setActiveModal("export")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-accent hover:bg-accent-hover text-obsidian transition shadow-lg shadow-orange-500/20"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Экспорт</span>
        </button>

        <button
          onClick={() => setMobileRightOpen(!mobileRightOpen)}
          className="xl:hidden p-2 rounded-md border border-white/10 hover:bg-white/5 text-steel-200"
          aria-label="Сводка"
        >
          <BarChart3 className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
