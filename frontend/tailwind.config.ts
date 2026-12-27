import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#090B0E",
        graphite: "#11141A",
        panel: "#151921",
        panelHover: "#1C212C",
        steel: {
          50: "#F4F6F8",
          200: "#C5CBD5",
          400: "#858F9E",
          600: "#4B5563",
          800: "#222834",
        },
        accent: {
          DEFAULT: "#F97316",
          hover: "#EA580C",
          muted: "rgba(249, 115, 22, 0.14)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
