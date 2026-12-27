"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useConfigStore } from "@/store/useConfigStore";

export function ToastHost() {
  const toasts = useConfigStore((s) => s.toasts);
  const dismiss = useConfigStore((s) => s.dismissToast);

  return (
    <div className="fixed bottom-14 right-4 z-[70] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.kind === "success" ? CheckCircle2 : t.kind === "error" || t.kind === "warning" ? AlertTriangle : Info;
          const border =
            t.kind === "success"
              ? "border-emerald-500/40"
              : t.kind === "error"
                ? "border-red-500/40"
                : t.kind === "warning"
                  ? "border-amber-500/40"
                  : "border-accent/40";
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              className={`pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-graphite/95 border ${border} text-xs text-steel-50 shadow-xl backdrop-blur`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0 text-accent" />
              <span>{t.text}</span>
              <button onClick={() => dismiss(t.id)} className="text-steel-400 hover:text-steel-50 ml-1">
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
