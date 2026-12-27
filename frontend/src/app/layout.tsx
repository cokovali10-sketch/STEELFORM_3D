import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: "STEELFORM 3D — Инженерный конфигуратор металлоконструкций",
  description:
    "Интерактивная 3D-платформа параметрического проектирования зданий из металлоконструкций и сэндвич-панелей со спецификацией и расчётом стоимости.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased bg-obsidian text-steel-50 selection:bg-accent/30">
        {children}
      </body>
    </html>
  );
}
