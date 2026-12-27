"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { EstimateModal } from "@/components/modals/EstimateModal";
import { PlatformV3Modal } from "@/components/modals/PlatformV3Modal";
import { ProcurementModal } from "@/components/modals/ProcurementModal";
import { SiteStudioModal } from "@/components/modals/SiteStudioModal";
import { captureSceneSnapshot } from "@/components/scene/BuildingScene";
import {
  apiCreateProject,
  apiDeleteProject,
  apiDownloadExport,
  apiDuplicateProject,
  apiListProjects,
  apiListVersions,
} from "@/lib/api";
import { BUILDING_PRESETS, DEFAULT_CONFIG, formatMoney } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";
import type { ProjectVersion, SavedProject, SpecRow } from "@/types/building";

function ModalShell({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? "max-w-5xl" : "max-w-xl"} max-h-[88vh] flex flex-col rounded-xl bg-graphite border border-white/12 shadow-2xl overflow-hidden`}
      >
        <div className="h-12 shrink-0 px-5 border-b border-white/8 flex items-center justify-between bg-obsidian/60">
          <h2 className="text-sm font-semibold text-steel-50">{title}</h2>
          <button onClick={onClose} className="p-1 text-steel-400 hover:text-steel-50 transition">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}

function ProjectsModal({ onClose }: { onClose: () => void }) {
  const config = useConfigStore((s) => s.config);
  const loadConfig = useConfigStore((s) => s.loadConfig);
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[] | null>(null);
  const [newName, setNewName] = useState(config.project_name);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      setProjects(await apiListProjects());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки проектов");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSaveAsNew = async () => {
    if (!newName.trim()) return;
    await apiCreateProject(newName.trim(), "Сохранено из конфигуратора", { ...config, project_name: newName.trim() });
    await refresh();
  };

  const handleNewBlank = () => {
    loadConfig(DEFAULT_CONFIG, null);
    onClose();
  };

  const handleDelete = async (p: SavedProject) => {
    if (!confirm(`Удалить проект «${p.name}»?`)) return;
    await apiDeleteProject(p.id);
    await refresh();
  };

  const handleDup = async (p: SavedProject) => {
    await apiDuplicateProject(p.id);
    await refresh();
  };

  const handleVersions = async (p: SavedProject) => {
    setVersions(await apiListVersions(p.id));
  };

  return (
    <ModalShell title="Управление проектами" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Название нового проекта"
            className="flex-1 min-w-[200px] bg-obsidian border border-white/12 rounded-md px-3 py-2 text-xs text-steel-50 outline-none focus:border-accent"
          />
          <button
            onClick={handleSaveAsNew}
            className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs transition"
          >
            <Plus className="w-3.5 h-3.5" /> Сохранить текущий
          </button>
          <button
            onClick={handleNewBlank}
            className="px-3 py-2 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-steel-200 transition"
          >
            Новый базовый
          </button>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
          </div>
        ) : projects.length === 0 ? (
          <div className="py-10 text-center text-xs text-steel-400">
            Сохранённых проектов пока нет. Сохраните текущую конфигурацию выше.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {projects.map((p) => (
              <div key={p.id} className="rounded-lg bg-obsidian/80 border border-white/10 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-steel-50">{p.name}</div>
                    <div className="text-[10px] text-steel-400 font-mono">
                      v{p.version} · {new Date(p.updated_at).toLocaleString("ru-RU")}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => handleVersions(p)} title="История версий" className="p-1.5 rounded hover:bg-white/10 text-steel-400 hover:text-steel-50">
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDup(p)} title="Дублировать" className="p-1.5 rounded hover:bg-white/10 text-steel-400 hover:text-steel-50">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(p)} title="Удалить" className="p-1.5 rounded hover:bg-red-500/20 text-steel-400 hover:text-red-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex justify-between text-[10.5px] font-mono text-steel-300">
                  <span>{p.config.geometry.length_m}×{p.config.geometry.width_m}×{p.config.geometry.eave_height_m} м</span>
                  <span>{p.summary.steel_mass_tons ? `${p.summary.steel_mass_tons} т` : ""}</span>
                </div>
                <button
                  onClick={() => {
                    loadConfig(p.config, p.id);
                    onClose();
                  }}
                  className="w-full py-1.5 rounded bg-white/8 hover:bg-accent hover:text-obsidian text-[11px] font-medium text-steel-50 transition"
                >
                  Открыть проект
                </button>
              </div>
            ))}
          </div>
        )}

        {versions && (
          <div className="rounded-lg bg-obsidian border border-white/12 p-3 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-accent">История версий</span>
              <button onClick={() => setVersions(null)} className="text-[11px] text-steel-400 hover:text-steel-50">Закрыть</button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {versions.map((v) => (
                <div key={v.version_number} className="flex items-center justify-between text-[11px] py-1.5 border-b border-white/5">
                  <div>
                    <span className="font-mono text-steel-50 mr-2">v{v.version_number}</span>
                    <span className="text-steel-300">{v.note}</span>
                    <span className="text-steel-500 ml-2 text-[10px]">
                      {new Date(v.created_at).toLocaleString("ru-RU")}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      loadConfig(v.config);
                      onClose();
                    }}
                    className="text-accent hover:underline text-[10.5px]"
                  >
                    Восстановить
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function SpecModal({ onClose }: { onClose: () => void }) {
  const result = useConfigStore((s) => s.result);
  const [tab, setTab] = useState<"steel" | "wall_panels" | "roof_panels" | "flashing" | "fasteners" | "extras">("steel");

  if (!result) return null;
  const rows: SpecRow[] = result.specification[tab];
  const cur = result.cost.currency;

  const tabs: Array<[typeof tab, string]> = [
    ["steel", "Металлокаркас"],
    ["wall_panels", "Стеновые панели"],
    ["roof_panels", "Кровельные панели"],
    ["flashing", "Доборные эл."],
    ["fasteners", "Крепёж"],
    ["extras", "Доп. элементы"],
  ];

  return (
    <ModalShell title="Ведомость материалов и спецификация" onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md text-[11px] font-medium border transition ${
                tab === id
                  ? "bg-accent/15 border-accent text-accent"
                  : "bg-obsidian/70 border-white/10 text-steel-200 hover:border-white/25"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-obsidian/90 text-steel-400 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-3 py-2">Наименование</th>
                <th className="px-3 py-2">Характеристики</th>
                <th className="px-3 py-2 text-right">Кол-во</th>
                <th className="px-3 py-2">Ед.</th>
                <th className="px-3 py-2 text-right">Длина, м</th>
                <th className="px-3 py-2 text-right">Площадь, м²</th>
                <th className="px-3 py-2 text-right">Масса, кг</th>
                <th className="px-3 py-2 text-right">Сумма ({cur})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-white/5 transition">
                  <td className="px-3 py-2 text-steel-50 font-medium">{r.name}</td>
                  <td className="px-3 py-2 text-steel-300 font-mono text-[10.5px]">{r.specification}</td>
                  <td className="px-3 py-2 text-right font-mono">{r.quantity}</td>
                  <td className="px-3 py-2 text-steel-400">{r.unit}</td>
                  <td className="px-3 py-2 text-right font-mono text-steel-300">{r.length_m ?? "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-steel-300">{r.area_m2 ?? "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-steel-300">{r.mass_kg ?? "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-steel-50">
                    {r.total_price > 0 ? formatMoney(r.total_price, cur) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
}

function ExportModal({ onClose }: { onClose: () => void }) {
  const config = useConfigStore((s) => s.config);
  const pushToast = useConfigStore((s) => s.pushToast);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [clientName, setClientName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [validDays, setValidDays] = useState(14);

  const runExport = async (fmt: "pdf" | "xlsx" | "csv" | "json" | "dxf" | "ifc") => {
    setBusy(fmt);
    setError(null);
    try {
      const snap = fmt === "pdf" ? captureSceneSnapshot() : null;
      await apiDownloadExport(
        fmt,
        config,
        snap,
        fmt === "pdf"
          ? { company_name: companyName, client_name: clientName, contact_info: contactInfo, valid_days: validDays }
          : undefined
      );
      pushToast("success", `Файл ${fmt.toUpperCase()} успешно сформирован`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка экспорта");
    } finally {
      setBusy(null);
    }
  };

  const items: Array<{ id: "pdf" | "xlsx" | "csv" | "json" | "dxf" | "ifc"; title: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "pdf", title: "PDF Коммерческое предложение", desc: "A4 отчёт с 3D-снимком здания, параметрами, стоимостью и примечаниями.", icon: FileText },
    { id: "xlsx", title: "Excel (.xlsx)", desc: "Многостраничная книга со сводкой и всеми 6 таблицами спецификации.", icon: FileSpreadsheet },
    { id: "csv", title: "CSV (UTF-8)", desc: "Табличный файл с разделителем ; для 1С / Excel / ERP.", icon: Download },
    { id: "dxf", title: "DXF План (CAD)", desc: "Схема осей рам, колонн и периметра здания для AutoCAD / NanoCAD.", icon: FileText },
    { id: "ifc", title: "IFC4 BIM-модель (STEP)", desc: "Иерархия IfcProject → IfcBuildingStorey → IfcColumn / IfcSlab для BIM-вьюеров.", icon: FileText },
    { id: "json", title: "JSON Проект", desc: "Полный дамп конфигурации и результатов расчёта для интеграций.", icon: FileJson },
  ];

  return (
    <ModalShell title="Экспорт документации и спецификации" onClose={onClose}>
      <div className="space-y-3">
        <div className="rounded-lg bg-obsidian/70 border border-white/10 p-3 space-y-2 text-[11px]">
          <div className="text-[10px] uppercase tracking-wider text-steel-400 font-semibold">
            Реквизиты для PDF коммерческого предложения (необязательно)
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ваша компания (по умолчанию STEELFORM 3D)"
              className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-steel-50 outline-none focus:border-accent"
            />
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Заказчик / объект"
              className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-steel-50 outline-none focus:border-accent"
            />
            <input
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="Телефон / email / сайт"
              className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-steel-50 outline-none focus:border-accent"
            />
            <input
              type="number"
              min={1}
              max={90}
              value={validDays}
              onChange={(e) => setValidDays(Math.max(1, Math.min(90, Number(e.target.value) || 14)))}
              placeholder="Срок действия (дн.)"
              className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-steel-50 font-mono outline-none focus:border-accent"
            />
          </div>
        </div>

        {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded p-2">{error}</p>}
        {items.map((it) => {
          const Icon = it.icon;
          const loading = busy === it.id;
          return (
            <button
              key={it.id}
              onClick={() => runExport(it.id)}
              disabled={busy !== null}
              className="w-full flex items-center gap-3.5 p-3.5 rounded-lg bg-obsidian/80 hover:bg-panelHover border border-white/10 hover:border-accent/40 text-left transition disabled:opacity-60"
            >
              <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center shrink-0">
                {loading ? <Loader2 className="w-5 h-5 text-accent animate-spin" /> : <Icon className="w-5 h-5 text-accent" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-steel-50">{it.title}</div>
                <div className="text-[11px] text-steel-400 leading-snug">{it.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

function DisclaimerModal({ onClose }: { onClose: () => void }) {
  const result = useConfigStore((s) => s.result);
  return (
    <ModalShell title="Ограничения предварительных расчётов" onClose={onClose}>
      <div className="space-y-4 text-xs text-steel-200 leading-relaxed">
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 flex gap-2.5 text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-400" />
          <p>{result?.disclaimer.note}</p>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-wider text-steel-400 font-semibold">
            Что НЕ рассчитывается автоматически на данном этапе:
          </div>
          <ul className="list-disc pl-5 space-y-1 text-steel-300">
            {(result?.disclaimer.not_calculated_items || []).map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </ModalShell>
  );
}

function PresetsModal({ onClose }: { onClose: () => void }) {
  const applyPreset = useConfigStore((s) => s.applyPreset);
  return (
    <ModalShell title="Шаблоны промышленных зданий" onClose={onClose}>
      <div className="grid sm:grid-cols-2 gap-3">
        {BUILDING_PRESETS.map((pr) => (
          <button
            key={pr.id}
            onClick={() => {
              applyPreset(pr.id);
              onClose();
            }}
            className="text-left p-4 rounded-xl bg-obsidian/80 hover:bg-panelHover border border-white/10 hover:border-accent/50 transition space-y-1.5"
          >
            <div className="text-xs font-semibold text-steel-50">{pr.name}</div>
            <div className="text-[11px] text-steel-400 leading-snug">{pr.desc}</div>
            <div className="text-[10px] font-medium text-accent pt-1">Применить шаблон →</div>
          </button>
        ))}
      </div>
    </ModalShell>
  );
}

export function Modals() {
  const activeModal = useConfigStore((s) => s.activeModal);
  const setActiveModal = useConfigStore((s) => s.setActiveModal);
  const close = () => setActiveModal(null);

  return (
    <AnimatePresence>
      {activeModal === "projects" && <ProjectsModal key="projects" onClose={close} />}
      {activeModal === "spec" && <SpecModal key="spec" onClose={close} />}
      {activeModal === "export" && <ExportModal key="export" onClose={close} />}
      {activeModal === "disclaimer" && <DisclaimerModal key="disclaimer" onClose={close} />}
      {activeModal === "presets" && <PresetsModal key="presets" onClose={close} />}
      {activeModal === "estimate" && <EstimateModal key="estimate" onClose={close} />}
      {activeModal === "procurement" && <ProcurementModal key="procurement" onClose={close} />}
      {activeModal === "v3" && <PlatformV3Modal key="v3" onClose={close} />}
      {activeModal === "site" && <SiteStudioModal key="site" onClose={close} />}
    </AnimatePresence>
  );
}
