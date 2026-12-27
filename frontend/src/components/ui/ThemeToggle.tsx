"use client";

import React from "react";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useConfigStore } from "@/store/useConfigStore";

export function ThemeToggle() {
  const theme = useConfigStore((s) => s.theme);
  const toggleTheme = useConfigStore((s) => s.toggleTheme);
  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isLight}
      aria-label="Переключить светлую и тёмную тему"
      title={isLight ? "Переключить на тёмную тему" : "Переключить на светлую тему"}
      className={`relative inline-flex h-8 w-[58px] shrink-0 items-center rounded-full border p-1 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-accent/50 ${
        isLight
          ? "bg-amber-100 border-amber-300 justify-end"
          : "bg-slate-800 border-white/15 justify-start"
      }`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className={`flex h-6 w-6 items-center justify-center rounded-full shadow-md ${
          isLight ? "bg-white text-amber-500" : "bg-obsidian text-sky-300"
        }`}
      >
        <motion.span
          key={theme}
          initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: 0.22 }}
          className="flex items-center justify-center"
        >
          {isLight ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </motion.span>
      </motion.span>
    </button>
  );
}
