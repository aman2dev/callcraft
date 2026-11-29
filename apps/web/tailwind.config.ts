import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          950: "#06070b",
          900: "#0a0d14",
          850: "#0e121b",
          800: "#131925",
          700: "#1b2331",
          600: "#263044",
        },
        accent: {
          300: "#c4b5fd",
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        glow: "0 0 60px -12px rgba(139, 92, 246, 0.55)",
        panel: "0 24px 80px -32px rgba(0, 0, 0, 0.9)",
      },
      keyframes: {
        equalizer: {
          "0%, 100%": { transform: "scaleY(0.35)" },
          "50%": { transform: "scaleY(1)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "1" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "equalizer-1": "equalizer 0.9s ease-in-out infinite",
        "equalizer-2": "equalizer 0.7s ease-in-out infinite",
        "equalizer-3": "equalizer 1.1s ease-in-out infinite",
        "equalizer-4": "equalizer 0.8s ease-in-out infinite",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
        "slide-up": "slide-up 0.4s ease-out both",
      },
    },
  },
  plugins: [typography],
};

export default config;
