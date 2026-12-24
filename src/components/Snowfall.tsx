import type { CSSProperties } from "react";

/**
 * Gentle falling snow for the holiday season. Purely decorative: it sits behind the kiosk
 * content, ignores all taps, stops for reduced-motion users and is hidden when printing.
 */
const FLAKES = Array.from({ length: 36 }, (_, i) => {
  // Deterministic pseudo-random spread so every render (and the server) agrees.
  const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
  return {
    left: `${(r(1) * 100).toFixed(2)}%`,
    size: 4 + Math.round(r(2) * 6),
    duration: 12 + r(3) * 14,
    delay: -r(4) * 26,
    drift: `${Math.round((r(5) - 0.5) * 80)}px`,
    opacity: 0.35 + r(6) * 0.45,
  };
});

export default function Snowfall() {
  return (
    <div className="seasonal-snow pointer-events-none absolute inset-0 z-0 overflow-hidden print:hidden" aria-hidden>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="seasonal-flake"
          style={
            {
              left: f.left,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": f.drift,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
