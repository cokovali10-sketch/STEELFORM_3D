"use client";

import React, { useEffect } from "react";
import dynamic from "next/dynamic";
import { BottomBar } from "@/components/layout/BottomBar";
import { LeftSidebar } from "@/components/layout/LeftSidebar";
import { RightSidebar } from "@/components/layout/RightSidebar";
import { TopBar } from "@/components/layout/TopBar";
import { Modals } from "@/components/modals/Modals";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { ToastHost } from "@/components/ui/ToastHost";
import { useConfigStore } from "@/store/useConfigStore";
import { useSiteStore } from "@/store/useSiteStore";

const BuildingScene = dynamic(
  () => import("@/components/scene/BuildingScene").then((m) => m.BuildingScene),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B0E13] text-steel-400 text-xs gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
        Загрузка параметрической 3D-сцены...
      </div>
    ),
  }
);

export default function HomePage() {
  const init = useConfigStore((s) => s.init);
  const undo = useConfigStore((s) => s.undo);
  const redo = useConfigStore((s) => s.redo);

  useEffect(() => {
    void init();
    useSiteStore.getState().hydrate();
    // Restore saved theme
    try {
      const savedTheme = localStorage.getItem("steelform_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        document.documentElement.setAttribute("data-theme", savedTheme);
        useConfigStore.setState({ theme: savedTheme });
      }
    } catch {
      // ignore storage errors
    }
  }, [init]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  return (
    <ErrorBoundary>
      <main className="h-screen w-screen flex flex-col overflow-hidden bg-obsidian">
        <TopBar />

        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          <LeftSidebar />

          <section className="flex-1 min-w-0 min-h-0 relative">
            <BuildingScene />
          </section>

          <RightSidebar />
        </div>

        <BottomBar />
        <Modals />
        <CommandPalette />
        <ToastHost />
      </main>
    </ErrorBoundary>
  );
}
