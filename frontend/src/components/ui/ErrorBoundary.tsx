"use client";

import React from "react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || "Неизвестная ошибка интерфейса" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-obsidian text-steel-50 p-6">
          <div className="max-w-md rounded-xl border border-red-500/30 bg-graphite p-6 space-y-3">
            <h2 className="text-sm font-semibold text-red-400">Ошибка отображения STEELFORM 3D</h2>
            <p className="text-xs text-steel-300 font-mono">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-md bg-accent text-obsidian text-xs font-semibold"
            >
              Перезагрузить приложение
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
