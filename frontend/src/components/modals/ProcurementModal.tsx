"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useConfigStore } from "@/store/useConfigStore";

interface SupplierDTO {
  id: string;
  name: string;
  contacts: string;
  region: string;
  delivery_terms: string;
  price_count: number;
  last_offer_at: string | null;
}

interface PriceDTO {
  id: string;
  supplier_name: string;
  product_id: string;
  product_name: string;
  category: string;
  unit: string;
  unit_price: number;
  currency: string;
  vat_included: boolean;
  received_at: string | null;
  valid_until: string | null;
  freshness: { status: string; label: string; days_left: number | null };
}

interface RateDTO {
  rate: number;
  source: string;
  fetched_at: string;
  is_manual: boolean;
}

interface SnapshotDTO {
  id: string;
  project_name: string;
  currency: string;
  grand_total: number;
  created_at: string;
  prices_count: number;
}

const FRESH_STYLE: Record<string, string> = {
  fresh: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  expiring_soon: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  expired: "bg-red-500/15 text-red-300 border-red-500/30",
  unknown_date: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  unverified: "bg-orange-500/15 text-orange-300 border-orange-500/30",
};

type TabId = "prices" | "suppliers" | "import" | "rates" | "snapshots";

export function ProcurementModal({ onClose }: { onClose: () => void }) {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const pushToast = useConfigStore((s) => s.pushToast);

  const [tab, setTab] = useState<TabId>("prices");
  const [suppliers, setSuppliers] = useState<SupplierDTO[]>([]);
  const [prices, setPrices] = useState<PriceDTO[]>([]);
  const [rates, setRates] = useState<Record<string, RateDTO | null>>({});
  const [rateWarning, setRateWarning] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotDTO[]>([]);
  const [search, setSearch] = useState("");
  const [freshFilter, setFreshFilter] = useState("");

  // Forms
  const [supName, setSupName] = useState("");
  const [supRegion, setSupRegion] = useState("astana");
  const [supTerms, setSupTerms] = useState("DDP Астана");
  const [manualCur, setManualCur] = useState<"RUB" | "USD" | "EUR">("USD");
  const [manualRate, setManualRate] = useState("500");

  // Import state
  const [impSupId, setImpSupId] = useState("");
  const [impPreview, setImpPreview] = useState<{
    filename: string;
    total_parsed: number;
    duplicates: string[];
    errors: string[];
    rows: Array<Record<string, unknown>>;
  } | null>(null);
  const [overwriteDup, setOverwriteDup] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [sRes, pRes, rRes, snRes] = await Promise.all([
        fetch(`${API_BASE}/api/procurement/suppliers`).then((r) => r.json()),
        fetch(`${API_BASE}/api/procurement/prices`).then((r) => r.json()),
        fetch(`${API_BASE}/api/procurement/rates`).then((r) => r.json()),
        fetch(`${API_BASE}/api/procurement/snapshots`).then((r) => r.json()),
      ]);
      setSuppliers(sRes.suppliers || []);
      setPrices(pRes.prices || []);
      setRates(rRes.rates || {});
      setSnapshots(snRes.snapshots || []);
      if (!impSupId && sRes.suppliers?.length) setImpSupId(sRes.suppliers[0].id);
    } catch {
      pushToast("error", "Не удалось загрузить базу закупок");
    }
  }, [impSupId, pushToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addSupplier = async () => {
    if (!supName.trim()) return;
    await fetch(`${API_BASE}/api/procurement/suppliers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: supName.trim(), region: supRegion, delivery_terms: supTerms }),
    });
    setSupName("");
    pushToast("success", "Поставщик добавлен");
    await loadAll();
  };

  const deleteSupplier = async (id: string) => {
    await fetch(`${API_BASE}/api/procurement/suppliers/${id}`, { method: "DELETE" });
    pushToast("info", "Поставщик удалён");
    await loadAll();
  };

  const refreshNbk = async () => {
    setRateWarning(null);
    const res = await fetch(`${API_BASE}/api/procurement/rates/refresh`, { method: "POST" }).then((r) => r.json());
    if (res.warning) setRateWarning(res.warning);
    else pushToast("success", "Курсы валют обновлены с nationalbank.kz");
    setRates(res.rates || {});
  };

  const saveManualRate = async () => {
    const val = parseFloat(manualRate);
    if (Number.isNaN(val) || val <= 0) return;
    const res = await fetch(`${API_BASE}/api/procurement/rates/manual`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_currency: manualCur, rate: val }),
    }).then((r) => r.json());
    setRates(res.rates || {});
    pushToast("success", `Задан ручной курс: 1 ${manualCur} = ${val} KZT`);
  };

  const handleFilePreview = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !impSupId) return;
    const form = new FormData();
    form.append("file", file);
    form.append("supplier_id", impSupId);
    const res = await fetch(`${API_BASE}/api/procurement/import/preview`, { method: "POST", body: form }).then((r) => r.json());
    setImpPreview(res);
  };

  const commitImport = async () => {
    if (!impPreview || !impSupId) return;
    const res = await fetch(`${API_BASE}/api/procurement/import/commit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplier_id: impSupId,
        rows: impPreview.rows,
        overwrite_existing: overwriteDup,
        source_reference: impPreview.filename,
      }),
    }).then((r) => r.json());
    pushToast("success", `Импорт: создано ${res.created}, обновлено ${res.updated}, пропущено ${res.skipped_duplicates}`);
    setImpPreview(null);
    await loadAll();
  };

  const freezeSnapshot = async () => {
    const est = result?.cost_estimate_v2;
    if (!est) return;
    await fetch(`${API_BASE}/api/procurement/snapshots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project_name: config.project_name,
        currency: est.currency,
        grand_total: est.grand_total,
        prices: est.items,
        rates,
        note: "Зафиксировано из модуля Закупки v2.1",
      }),
    });
    pushToast("success", "Неизменяемый снимок сметы сохранён");
    await loadAll();
  };

  const filteredPrices = prices.filter((p) => {
    if (freshFilter && p.freshness.status !== freshFilter) return false;
    if (search && !`${p.product_name} ${p.product_id} ${p.supplier_name}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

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
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-graphite border border-white/12 shadow-2xl overflow-hidden"
      >
        <div className="h-12 shrink-0 px-5 border-b border-white/10 flex items-center justify-between bg-obsidian/70">
          <h2 className="text-sm font-semibold text-steel-50">Закупки, поставщики и курсы валют (v2.1)</h2>
          <button onClick={onClose} className="p-1 text-steel-400 hover:text-steel-50">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 pt-3 pb-2 border-b border-white/5">
          {(
            [
              ["prices", "Прайс-листы"],
              ["suppliers", "Поставщики"],
              ["import", "Импорт XLSX/CSV"],
              ["rates", "Курсы валют"],
              ["snapshots", "Снимки смет"],
            ] as Array<[TabId, string]>
          ).map(([id, label]) => (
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

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
          {tab === "prices" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по товару, артикулу или поставщику..."
                  className="flex-1 min-w-[200px] bg-obsidian border border-white/10 rounded px-3 py-1.5 text-steel-50 outline-none focus:border-accent"
                />
                <select
                  value={freshFilter}
                  onChange={(e) => setFreshFilter(e.target.value)}
                  className="bg-obsidian border border-white/10 rounded px-2.5 py-1.5 text-steel-50 outline-none"
                >
                  <option value="">Все статусы актуальности</option>
                  <option value="fresh">Актуальная</option>
                  <option value="expiring_soon">Скоро истекает</option>
                  <option value="expired">Просроченная</option>
                  <option value="unverified">Непроверенная</option>
                  <option value="unknown_date">Неизвестная дата</option>
                </select>
              </div>
              {filteredPrices.length === 0 ? (
                <div className="py-10 text-center text-steel-400">
                  Прайс-листы пусты. Добавьте поставщика и импортируйте XLSX/CSV файл.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-white/10">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-obsidian/90 text-steel-400 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Позиция</th>
                        <th className="px-3 py-2">Поставщик</th>
                        <th className="px-3 py-2 text-right">Цена</th>
                        <th className="px-3 py-2">Дата получения</th>
                        <th className="px-3 py-2">Актуальность</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredPrices.map((p) => (
                        <tr key={p.id} className="hover:bg-white/5">
                          <td className="px-3 py-2">
                            <div className="font-medium text-steel-50">{p.product_name}</div>
                            <div className="text-[10px] font-mono text-steel-400">{p.product_id} · {p.unit}</div>
                          </td>
                          <td className="px-3 py-2 text-steel-300">{p.supplier_name}</td>
                          <td className="px-3 py-2 text-right font-mono text-steel-50">
                            {p.unit_price.toLocaleString("ru-RU")} {p.currency}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-steel-400">
                            {p.received_at ? p.received_at.slice(0, 10) : "—"}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded border text-[9.5px] ${FRESH_STYLE[p.freshness.status] || ""}`}>
                              {p.freshness.label}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "suppliers" && (
            <div className="space-y-3">
              <div className="grid sm:grid-cols-4 gap-2">
                <input value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Название поставщика" className="sm:col-span-2 bg-obsidian border border-white/10 rounded px-3 py-1.5 text-steel-50 outline-none focus:border-accent" />
                <input value={supRegion} onChange={(e) => setSupRegion(e.target.value)} placeholder="Регион" className="bg-obsidian border border-white/10 rounded px-3 py-1.5 text-steel-50 outline-none" />
                <button onClick={addSupplier} className="flex items-center justify-center gap-1 bg-accent hover:bg-accent-hover text-obsidian font-semibold rounded px-3 py-1.5">
                  <Plus className="w-3.5 h-3.5" /> Добавить
                </button>
              </div>
              <input value={supTerms} onChange={(e) => setSupTerms(e.target.value)} placeholder="Условия поставки (например, DDP Астана)" className="w-full bg-obsidian border border-white/10 rounded px-3 py-1.5 text-steel-50 outline-none" />
              <div className="grid sm:grid-cols-2 gap-2.5">
                {suppliers.map((s) => (
                  <div key={s.id} className="rounded-lg bg-obsidian/80 border border-white/10 p-3 flex justify-between items-start gap-2">
                    <div>
                      <div className="font-semibold text-steel-50">{s.name}</div>
                      <div className="text-[10.5px] text-steel-400">{s.region} · {s.delivery_terms}</div>
                      <div className="text-[10px] font-mono text-steel-400 mt-1">Позиций: {s.price_count}</div>
                    </div>
                    <button onClick={() => deleteSupplier(s.id)} className="text-steel-400 hover:text-red-400 p-1">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "import" && (
            <div className="space-y-3">
              {suppliers.length === 0 ? (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-amber-200">
                  Сначала добавьте хотя бы одного поставщика во вкладке «Поставщики».
                </div>
              ) : (
                <>
                  <select value={impSupId} onChange={(e) => setImpSupId(e.target.value)} className="w-full bg-obsidian border border-white/10 rounded px-3 py-2 text-steel-50">
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <label className="block border border-dashed border-white/20 hover:border-accent/60 rounded-lg p-5 text-center cursor-pointer bg-obsidian/60">
                    <Upload className="w-6 h-6 mx-auto text-accent mb-1" />
                    <div className="text-steel-200 font-medium">Выберите файл прайс-листа (.xlsx или .csv)</div>
                    <div className="text-[10px] text-steel-400 mt-0.5">
                      Колонки: product_id, product_name, category, unit, unit_price, currency, received_at, valid_until
                    </div>
                    <input type="file" accept=".xlsx,.csv" onChange={handleFilePreview} className="hidden" />
                  </label>
                  {impPreview && (
                    <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3.5 space-y-2.5">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span>Файл: {impPreview.filename}</span>
                        <span className="text-emerald-400">Готово строк: {impPreview.total_parsed}</span>
                      </div>
                      {impPreview.duplicates.length > 0 && (
                        <div className="text-[10.5px] text-amber-300">
                          Найдены дубликаты ({impPreview.duplicates.length}): {impPreview.duplicates.join(", ")}
                        </div>
                      )}
                      {impPreview.errors.map((err, i) => (
                        <div key={i} className="text-[10.5px] text-red-300">{err}</div>
                      ))}
                      <label className="flex items-center gap-2 text-[11px] text-steel-200 cursor-pointer">
                        <input type="checkbox" checked={overwriteDup} onChange={(e) => setOverwriteDup(e.target.checked)} className="accent-orange-500" />
                        Перезаписывать существующие цены (с сохранением истории)
                      </label>
                      <button onClick={commitImport} className="px-4 py-2 rounded bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs">
                        Подтвердить и сохранить в БД
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "rates" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={refreshNbk} className="flex items-center gap-1.5 px-3 py-2 rounded bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs">
                  <RefreshCw className="w-3.5 h-3.5" /> Обновить с nationalbank.kz
                </button>
                <select value={manualCur} onChange={(e) => setManualCur(e.target.value as "RUB" | "USD" | "EUR")} className="bg-obsidian border border-white/10 rounded px-2 py-2 text-steel-50">
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="RUB">RUB</option>
                </select>
                <input value={manualRate} onChange={(e) => setManualRate(e.target.value)} className="w-24 bg-obsidian border border-white/10 rounded px-2 py-2 font-mono text-steel-50" />
                <button onClick={saveManualRate} className="px-3 py-2 rounded bg-white/10 hover:bg-white/15 border border-white/10 text-steel-50 text-xs">
                  Задать вручную
                </button>
              </div>
              {rateWarning && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 flex gap-2 text-amber-200 text-[11px]">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{rateWarning}</span>
                </div>
              )}
              <div className="grid sm:grid-cols-3 gap-2.5">
                {(["USD", "EUR", "RUB"] as const).map((cur) => {
                  const r = rates[cur];
                  return (
                    <div key={cur} className="rounded-lg bg-obsidian/80 border border-white/10 p-3">
                      <div className="text-[10px] uppercase text-steel-400">1 {cur} → KZT</div>
                      <div className="text-lg font-mono font-bold text-steel-50 mt-0.5">
                        {r ? `${r.rate} ₸` : "Не задан"}
                      </div>
                      <div className="text-[9.5px] text-steel-400 mt-1">
                        {r ? `${r.source} · ${r.fetched_at.slice(0, 10)}` : "Скрытая подстановка отключена"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "snapshots" && (
            <div className="space-y-3">
              <button onClick={freezeSnapshot} className="flex items-center gap-1.5 px-3 py-2 rounded bg-accent hover:bg-accent-hover text-obsidian font-semibold text-xs">
                <Camera className="w-3.5 h-3.5" /> Зафиксировать текущий снимок сметы
              </button>
              {snapshots.length === 0 ? (
                <div className="py-8 text-center text-steel-400">Снимки смет ещё не создавались.</div>
              ) : (
                <div className="space-y-2">
                  {snapshots.map((sn) => (
                    <div key={sn.id} className="rounded-lg bg-obsidian/80 border border-white/10 p-3 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-steel-50 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> {sn.project_name}
                        </div>
                        <div className="text-[10px] font-mono text-steel-400">
                          {sn.created_at.slice(0, 16).replace("T", " ")} · Позиций: {sn.prices_count}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-accent">
                        {sn.grand_total.toLocaleString("ru-RU")} {sn.currency}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
