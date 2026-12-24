import type { CSSProperties } from "react";
import type { Season } from "@/lib/seasonal";

/**
 * Gentle seasonal particles behind the kiosk content: snow (holidays), drifting petals (spring),
 * floating sparkles (summer) and falling leaves (fall). Purely decorative: ignores all taps,
 * stops for reduced-motion users and is hidden when printing.
 */
const CONFIG: Record<Season, { count: number; kind: string; min: number; spread: number; colors: (string | undefined)[] }> = {
  holiday: { count: 36, kind: "flake", min: 4, spread: 6, colors: [undefined] }, // colour comes from the theme (CSS)
  spring: { count: 14, kind: "petal", min: 9, spread: 6, colors: ["#f9a8d4", "#fbcfe8", "#f472b6", "#fce7f3"] },
  summer: { count: 18, kind: "sparkle", min: 4, spread: 4, colors: ["#facc15", "#fde047", "#fbbf24"] },
  fall: { count: 14, kind: "leaf", min: 11, spread: 7, colors: ["#ea580c", "#dc2626", "#d97706", "#b45309"] },
};

// Deterministic pseudo-random spread so every render agrees.
const rand = (i: number, n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;

export default function SeasonalFlair({ season }: { season: Season }) {
  const c = CONFIG[season];
  return (
    <div className="seasonal-layer pointer-events-none absolute inset-0 z-0 overflow-hidden print:hidden" aria-hidden>
      {Array.from({ length: c.count }, (_, i) => {
        const size = c.min + Math.round(rand(i, 2) * c.spread);
        const style = {
          left: `${(rand(i, 1) * 100).toFixed(2)}%`,
          width: c.kind === "petal" || c.kind === "leaf" ? Math.round(size * 1.4) : size,
          height: size,
          opacity: 0.35 + rand(i, 6) * 0.45,
          background: c.colors[i % c.colors.length],
          animationDuration: `${(c.kind === "flake" ? 12 : 16) + rand(i, 3) * 14}s`,
          animationDelay: `${-rand(i, 4) * (c.kind === "flake" ? 26 : 28)}s`,
          "--drift": `${Math.round((rand(i, 5) - 0.5) * (c.kind === "flake" ? 80 : 160))}px`,
          "--spin": `${(rand(i, 7) > 0.5 ? 1 : -1) * (180 + Math.round(rand(i, 8) * 360))}deg`,
        } as CSSProperties;
        return <span key={i} className={`seasonal-particle seasonal-${c.kind}`} style={style} />;
      })}
    </div>
  );
}
