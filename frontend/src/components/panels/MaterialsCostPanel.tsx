"use client";

import React, { useState } from "react";
import { AlertTriangle, Upload } from "lucide-react";
import { SectionTitle, SliderField } from "@/components/panels/FieldControls";
import { apiImportPricesCsv } from "@/lib/api";
import { formatMoney } from "@/lib/defaults";
import { useConfigStore } from "@/store/useConfigStore";
import type { CurrencyCode, PriceListConfig } from "@/types/building";

function PriceInput({
  label,
  value,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className="text-steel-200 truncate">{label}</span>
      <div className="flex items-center gap-1 shrink-0">
        <input
          type="number"
          min={0}
          step={100}
          value={value}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!Number.isNaN(v) && v >= 0) onChange(v);
          }}
          className="w-24 bg-obsidian/90 border border-white/10 rounded px-2 py-1 text-right font-mono text-[11px] text-steel-50 focus:border-accent outline-none"
        />
        <span className="text-[10px] text-steel-400 w-9">{unit}</span>
      </div>
    </div>
  );
}

export function MaterialsCostPanel() {
  const config = useConfigStore((s) => s.config);
  const result = useConfigStore((s) => s.result);
  const setCurrency = useConfigStore((s) => s.setCurrency);
  const updateConfig = useConfigStore((s) => s.updateConfig);
  const p = config.pricing;
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await apiImportPricesCsv(file);
      if (res.count > 0) {
        updateConfig((c) => {
          c.pricing = { ...c.pricing, ...res.updated_fields, is_demo_prices: false };
          return c;
        }, "импорт прайса");
        setImportMsg(`Обновлено позиций: ${res.count}`);
      } else {
        setImportMsg("Не найдено подходящих строк (key;value).");
      }
    } catch {
      setImportMsg("Ошибка импорта CSV.");
    }
  };

  const setField = (key: keyof PriceListConfig, val: number) => {
    updateConfig((c) => {
      c.pricing = { ...c.pricing, [key]: val, is_demo_prices: false };
      return c;
    }, "прайс-лист");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-2.5 flex gap-2 text-[10.5px] text-amber-200/90 leading-snug">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
        <span>
          {p.is_demo_prices
            ? "Цены по умолчанию являются условными (демо). Замените их на прайс-лист компании."
            : "Используются пользовательские цены из вашего прайс-листа."}
        </span>
      </div>

      <SectionTitle>Валюта расчёта</SectionTitle>
      <div className="grid grid-cols-4 gap-1.5">
        {(["KZT", "RUB", "USD", "EUR"] as CurrencyCode[]).map((cur) => (
          <button
            key={cur}
            onClick={() => setCurrency(cur)}
            className={`py-1.5 rounded-md text-[11px] font-mono font-semibold border transition ${
              p.currency === cur
                ? "bg-accent/15 border-accent text-accent"
                : "bg-obsidian/70 border-white/10 text-steel-200 hover:border-white/25"
            }`}
          >
            {cur}
          </button>
        ))}
      </div>

      <SectionTitle>Материалы ({p.currency})</SectionTitle>
      <div className="space-y-2">
        <PriceInput label="Металлокаркас" value={p.steel_per_ton} unit="/т" onChange={(v) => setField("steel_per_ton", v)} />
        <PriceInput label="Стеновые панели" value={p.wall_panel_per_m2} unit="/м²" onChange={(v) => setField("wall_panel_per_m2", v)} />
        <PriceInput label="Кровельные панели" value={p.roof_panel_per_m2} unit="/м²" onChange={(v) => setField("roof_panel_per_m2", v)} />
        <PriceInput label="Доборные элементы" value={p.flashing_per_m} unit="/м.п." onChange={(v) => setField("flashing_per_m", v)} />
        <PriceInput label="Крепёж и уплотнители" value={p.fasteners_per_m2} unit="/м²" onChange={(v) => setField("fasteners_per_m2", v)} />
        <PriceInput label="Фундаментная опора" value={p.foundation_per_pier} unit="/шт" onChange={(v) => setField("foundation_per_pier", v)} />
        <PriceInput label="Ворота пром." value={p.gate_each} unit="/шт" onChange={(v) => setField("gate_each", v)} />
        <PriceInput label="Дверь" value={p.door_each} unit="/шт" onChange={(v) => setField("door_each", v)} />
        <PriceInput label="Окно" value={p.window_each} unit="/шт" onChange={(v) => setField("window_each", v)} />
      </div>

      <SectionTitle>Работы и логистика ({p.currency})</SectionTitle>
      <div className="space-y-2">
        <PriceInput label="Изготовление МК" value={p.fabrication_per_ton} unit="/т" onChange={(v) => setField("fabrication_per_ton", v)} />
        <PriceInput label="Доставка" value={p.delivery_flat} unit="/рейс" onChange={(v) => setField("delivery_flat", v)} />
        <PriceInput label="Монтаж" value={p.erection_per_m2} unit="/м²" onChange={(v) => setField("erection_per_m2", v)} />
        <PriceInput label="Доп. работы" value={p.extra_works_flat} unit="/компл." onChange={(v) => setField("extra_works_flat", v)} />
      </div>

      <SectionTitle>Импорт прайс-листа (CSV)</SectionTitle>
      <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-dashed border-white/20 hover:border-accent/60 bg-obsidian/50 text-[11px] text-steel-200 cursor-pointer transition">
        <Upload className="w-3.5 h-3.5 text-accent" />
        Загрузить CSV (`key;value`)
        <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
      </label>
      {importMsg && <p className="text-[10px] text-emerald-400">{importMsg}</p>}

      <SectionTitle>Коммерческие параметры (НДС и маржа)</SectionTitle>
      <div className="space-y-2.5">
        <label className="flex items-center gap-2 text-[11px] text-steel-200 cursor-pointer">
          <input
            type="checkbox"
            checked={config.commercial.include_vat}
            onChange={(e) => updateConfig((c) => { c.commercial.include_vat = e.target.checked; return c; }, "НДС")}
            className="accent-orange-500"
          />
          Учитывать НДС
        </label>
        {config.commercial.include_vat && (
          <SliderField
            label="Ставка НДС"
            value={config.commercial.vat_pct}
            min={0}
            max={25}
            step={1}
            unit="%"
            onChange={(v) => updateConfig((c) => { c.commercial.vat_pct = v; return c; }, "ставка НДС")}
          />
        )}
        <SliderField
          label="Маржа менеджера"
          value={config.commercial.margin_pct}
          min={0}
          max={45}
          step={1}
          unit="%"
          hint="Для внутренней оценки коммерческого предложения."
          onChange={(v) => updateConfig((c) => { c.commercial.margin_pct = v; return c; }, "маржа")}
        />
      </div>

      {result?.commercial && (
        <div className="rounded-lg bg-obsidian/80 border border-white/10 p-3 space-y-2 text-[11px]">
          <div className="flex justify-between font-semibold text-accent">
            <span>Итого КП (с НДС):</span>
            <span className="font-mono">{formatMoney(result.commercial.total_with_vat, result.commercial.currency)}</span>
          </div>
          <div className="text-[9.5px] uppercase tracking-wider text-steel-400 pt-1 border-t border-white/5">
            Сравнение поставщиков (демо)
          </div>
          {result.commercial.supplier_comparison.map((sup) => (
            <div key={sup.id} className="flex justify-between items-center text-[10.5px] border-t border-white/5 pt-1">
              <div className="min-w-0 pr-2">
                <div className="text-steel-200 truncate">{sup.name}</div>
                <div className="text-[9.5px] text-steel-400">{sup.lead_time_days} дн.</div>
              </div>
              <span className="font-mono text-steel-50 shrink-0">
                {formatMoney(sup.total_with_vat, result.commercial!.currency)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
