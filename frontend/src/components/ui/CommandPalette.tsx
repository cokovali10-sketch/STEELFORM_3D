"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Command, Search } from "lucide-react";
import { useConfigStore } from "@/store/useConfigStore";

interface CmdAction {
  id: string;
  group: string;
  label: string;
  run: () => void;
}

export function CommandPalette() {
  const open = useConfigStore((s) => s.commandOpen);
  const setOpen = useConfigStore((s) => s.setCommandOpen);
  const setLeftTab = useConfigStore((s) => s.setLeftTab);
  const setActiveModal = useConfigStore((s) => s.setActiveModal);
  const setViewMode = useConfigStore((s) => s.setViewMode);
  const setCameraPreset = useConfigStore((s) => s.setCameraPreset);
  const toggleTheme = useConfigStore((s) => s.toggleTheme);
  const applyPreset = useConfigStore((s) => s.applyPreset);
  const undo = useConfigStore((s) => s.undo);
  const redo = useConfigStore((s) => s.redo);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const actions = useMemo<CmdAction[]>(
    () => [
      { id: "site", group: "Окна", label: "Открыть Site & Environment Studio v4.0 (Участок / Техника / Сезоны / AI)", run: () => setActiveModal("site") },
      { id: "v3", group: "Окна", label: "Открыть Инженерный центр v3.0 (Аналитика / Чертежи / MBOM / AI)", run: () => setActiveModal("v3") },
      { id: "est", group: "Окна", label: "Открыть Смету (v2.0 Decimal)", run: () => setActiveModal("estimate") },
      { id: "proc", group: "Окна", label: "Открыть Закупки, поставщиков и курсы (v2.1)", run: () => setActiveModal("procurement") },
      { id: "spec", group: "Окна", label: "Открыть Спецификацию (6 таблиц)", run: () => setActiveModal("spec") },
      { id: "exp", group: "Окна", label: "Экспорт (PDF / XLSX / DXF / IFC4)", run: () => setActiveModal("export") },
      { id: "proj", group: "Окна", label: "Управление проектами", run: () => setActiveModal("projects") },
      { id: "tpl", group: "Окна", label: "Шаблоны зданий", run: () => setActiveModal("presets") },
      { id: "t-geo", group: "Разделы", label: "Перейти к: Геометрия", run: () => setLeftTab("geometry") },
      { id: "t-str", group: "Разделы", label: "Перейти к: Каркас", run: () => setLeftTab("structure") },
      { id: "t-roof", group: "Разделы", label: "Перейти к: Кровля", run: () => setLeftTab("roof") },
      { id: "t-pan", group: "Разделы", label: "Перейти к: Панели", run: () => setLeftTab("panels") },
      { id: "t-norm", group: "Разделы", label: "Перейти к: Нормы / Раскрой / Сверка", run: () => setLeftTab("loads") },
      { id: "t-price", group: "Разделы", label: "Перейти к: Цены и прайс-лист", run: () => setLeftTab("materials") },
      { id: "vm-full", group: "3D Вид", label: "Режим: Полное здание", run: () => setViewMode("full") },
      { id: "vm-frame", group: "3D Вид", label: "Режим: Только металлокаркас", run: () => setViewMode("frame") },
      { id: "vm-pan", group: "3D Вид", label: "Режим: Только панели", run: () => setViewMode("panels") },
      { id: "vm-tr", group: "3D Вид", label: "Режим: Прозрачное здание", run: () => setViewMode("transparent") },
      { id: "cam-iso", group: "Камера", label: "Камера: Изометрия (ISO)", run: () => setCameraPreset("iso") },
      { id: "cam-top", group: "Камера", label: "Камера: Сверху", run: () => setCameraPreset("top") },
      { id: "cam-front", group: "Камера", label: "Камера: Спереди", run: () => setCameraPreset("front") },
      { id: "p-fac", group: "Шаблоны", label: "Загрузить: Производственный цех 48×24", run: () => { applyPreset("factory"); pushToast("success", "Применён шаблон «Производственный цех»"); } },
      { id: "p-han", group: "Шаблоны", label: "Загрузить: Ангар с/х 24×12", run: () => { applyPreset("hangar"); pushToast("success", "Применён шаблон «Ангар с/х»"); } },
      { id: "p-ret", group: "Шаблоны", label: "Загрузить: Торговый павильон 30×18", run: () => { applyPreset("retail"); pushToast("success", "Применён шаблон «Торговый павильон»"); } },
      { id: "theme", group: "Система", label: "Переключить тему (Тёмная / Светлая)", run: () => { toggleTheme(); pushToast("info", "Тема интерфейса переключена"); } },
      { id: "undo", group: "Система", label: "Отменить действие (Undo)", run: () => undo() },
      { id: "redo", group: "Система", label: "Повторить действие (Redo)", run: () => redo() },
    ],
    [setActiveModal, setLeftTab, setViewMode, setCameraPreset, applyPreset, toggleTheme, undo, redo, pushToast]
  );

  const filtered = actions.filter((a) =>
    `${a.group} ${a.label}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-graphite border border-white/15 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
              <Search className="w-4 h-4 text-accent" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск команд, разделов, шаблонов..."
                className="flex-1 bg-transparent text-xs text-steel-50 outline-none placeholder:text-steel-400"
              />
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-steel-400">
                ESC
              </span>
            </div>
            <div className="max-h-72 overflow-y-auto py-1.5">
              {filtered.length === 0 && (
                <div className="px-4 py-6 text-center text-xs text-steel-400">Ничего не найдено</div>
              )}
              {filtered.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    a.run();
                    setOpen(false);
                    setQuery("");
                  }}
                  className="w-full flex items-center justify-between px-4 py-2 text-left text-xs hover:bg-accent/15 hover:text-steel-50 text-steel-200 transition"
                >
                  <span className="flex items-center gap-2">
                    <Command className="w-3 h-3 text-steel-400" />
                    {a.label}
                  </span>
                  <span className="text-[9.5px] uppercase tracking-wider text-steel-400">{a.group}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
