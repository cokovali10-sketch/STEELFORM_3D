"use client";

import React from "react";
import {
  Activity,
  BoxSelect,
  DoorOpen,
  FileUp,
  Home,
  Layers,
  Ruler,
  Wallet,
  X,
} from "lucide-react";
import { DrawingImportPanel } from "@/components/panels/DrawingImportPanel";
import { GeometryPanel } from "@/components/panels/GeometryPanel";
import { LoadsAndOptPanel } from "@/components/panels/LoadsAndOptPanel";
import { MaterialsCostPanel } from "@/components/panels/MaterialsCostPanel";
import { OpeningsPanel } from "@/components/panels/OpeningsPanel";
import { PanelsConfigPanel } from "@/components/panels/PanelsConfigPanel";
import { RoofPanel } from "@/components/panels/RoofPanel";
import { StructurePanel } from "@/components/panels/StructurePanel";
import { type LeftTab, useConfigStore } from "@/store/useConfigStore";

const TABS: Array<{ id: LeftTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "geometry", label: "Геометрия", icon: Ruler },
  { id: "structure", label: "Каркас", icon: BoxSelect },
  { id: "roof", label: "Кровля", icon: Home },
  { id: "panels", label: "Панели", icon: Layers },
  { id: "loads", label: "Нормы", icon: Activity },
  { id: "openings", label: "Проёмы", icon: DoorOpen },
  { id: "materials", label: "Цены", icon: Wallet },
  { id: "drawings", label: "Чертежи", icon: FileUp },
];

export function LeftSidebar() {
  const leftTab = useConfigStore((s) => s.leftTab);
  const setLeftTab = useConfigStore((s) => s.setLeftTab);
  const mobileLeftOpen = useConfigStore((s) => s.mobileLeftOpen);
  const setMobileLeftOpen = useConfigStore((s) => s.setMobileLeftOpen);

  const content = (
    <aside className="h-full w-[356px] max-w-[94vw] glass-panel border-y-0 border-l-0 flex overflow-hidden">
      {/* Icon rail — wide enough so Russian labels never clip */}
      <nav className="w-[84px] shrink-0 bg-obsidian/80 border-r border-white/8 flex flex-col items-center py-2 gap-1 overflow-y-auto">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = leftTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setLeftTab(t.id)}
              title={t.label}
              className={`w-[72px] py-2 px-1 rounded-lg flex flex-col items-center gap-1 text-[9.5px] font-medium transition ${
                active
                  ? "bg-accent/15 text-accent border border-accent/35"
                  : "text-steel-300 hover:text-steel-50 hover:bg-white/5 border border-transparent"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="w-full text-center leading-tight whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active panel content */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-10 shrink-0 px-3 border-b border-white/8 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-steel-50">
            {TABS.find((t) => t.id === leftTab)?.label}
          </span>
          <button
            onClick={() => setMobileLeftOpen(false)}
            className="lg:hidden p-1 text-steel-400 hover:text-steel-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5">
          {leftTab === "geometry" && <GeometryPanel />}
          {leftTab === "structure" && <StructurePanel />}
          {leftTab === "roof" && <RoofPanel />}
          {leftTab === "panels" && <PanelsConfigPanel />}
          {leftTab === "loads" && <LoadsAndOptPanel />}
          {leftTab === "openings" && <OpeningsPanel />}
          {leftTab === "materials" && <MaterialsCostPanel />}
          {leftTab === "drawings" && <DrawingImportPanel />}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{content}</div>
      {mobileLeftOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="h-full shadow-2xl">{content}</div>
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setMobileLeftOpen(false)} />
        </div>
      )}
    </>
  );
}
