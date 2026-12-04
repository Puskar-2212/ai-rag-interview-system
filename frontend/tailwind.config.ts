import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        "bg-subtle": "var(--bg-subtle)",
        "bg-muted": "var(--bg-muted)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        text: "var(--text)",
        "text-muted": "var(--text-muted)",
        "text-faint": "var(--text-faint)",
        accent: "var(--accent)",
        "accent-hover": "var(--accent-hover)",
        "accent-text": "var(--accent-text)",
        danger: "var(--danger)",
        success: "var(--success)",
      },
      fontFamily: { sans: ["Inter Variable", "Inter", "system-ui", "sans-serif"] },
      borderRadius: { control: "6px", card: "10px" },
      maxWidth: { chat: "820px", table: "1040px" },
      transitionDuration: { 120: "120ms", 160: "160ms", 180: "180ms", 240: "240ms" },
      transitionTimingFunction: { calm: "cubic-bezier(0.2, 0, 0, 1)" },
    },
  },
  plugins: [],
} satisfies Config;
