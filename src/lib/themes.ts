import type { ThemeId } from "./types";

/** Preview colours for the Appearance swatches. The real palettes live in globals.css ([data-theme]). */
export const THEMES: { id: ThemeId; name: string; description: string; header: string; brand: string; accent: string; page: string }[] = [
  { id: "emerald", name: "ERC Emerald", description: "Clean white & slate, emerald accents", header: "#ffffff", brand: "#047857", accent: "#10b981", page: "#f8fafc" },
  { id: "skygold", name: "Nation Sky & Gold", description: "Deep royal blue, warm gold accents", header: "#1e3a8a", brand: "#1d4ed8", accent: "#f5b301", page: "#f8fafc" },
  { id: "earth", name: "Warm Earth", description: "Stone & sand, terracotta accents", header: "#f3ebdf", brand: "#9a3a1d", accent: "#d97706", page: "#fafaf9" },
  { id: "midnight", name: "Midnight Dark", description: "High-contrast dark, cyan accents", header: "#020617", brand: "#22d3ee", accent: "#34d399", page: "#0b1220" },
];
