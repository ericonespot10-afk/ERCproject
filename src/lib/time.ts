/**
 * All date/time logic is pinned to the America/Edmonton timezone, regardless of the
 * tablet's own clock settings.
 */
export const TZ = "America/Edmonton";

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const clockFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

const longDateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const keyLongFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const keyShortFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

const pad = (n: number) => String(n).padStart(2, "0");

function zonedParts(ms: number) {
  const o: Record<string, string> = {};
  for (const p of partsFmt.formatToParts(ms)) o[p.type] = p.value;
  return {
    y: Number(o.year),
    m: Number(o.month),
    d: Number(o.day),
    h: Number(o.hour) % 24,
    mi: Number(o.minute),
    s: Number(o.second),
  };
}

/** YYYY-MM-DD for the given instant, in Edmonton time. */
export function dateKey(ms: number): string {
  const p = zonedParts(ms);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** Month (1-12), day of month and hour (0-23) for the given instant, in Edmonton time. */
export function zonedCalendar(ms: number): { month: number; day: number; hour: number } {
  const p = zonedParts(ms);
  return { month: p.m, day: p.d, hour: p.h };
}

/** HH:MM (24h) for <input type="time">, in Edmonton time. */
export function timeInputValue(ms: number): string {
  const p = zonedParts(ms);
  return `${pad(p.h)}:${pad(p.mi)}`;
}

/** Offset (ms) of Edmonton from UTC at the given instant. */
function tzOffset(ms: number): number {
  const base = Math.floor(ms / 1000) * 1000;
  const p = zonedParts(base);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - base;
}

/** Convert an Edmonton wall-clock date (YYYY-MM-DD) + time (HH:MM) into epoch ms. */
export function zonedToEpoch(key: string, time: string): number {
  const [y, m, d] = key.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let ts = guess - tzOffset(guess);
  const second = tzOffset(ts);
  if (guess - second !== ts) ts = guess - second;
  return ts;
}

export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
export const isTimeValue = (s: string) => /^\d{2}:\d{2}$/.test(s);

export const formatTime = (ms: number) => timeFmt.format(ms);
export const formatClock = (ms: number) => clockFmt.format(ms);
export const formatLongDate = (ms: number) => longDateFmt.format(ms);

function keyToUtcNoon(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

export const formatKeyLong = (key: string) => keyLongFmt.format(keyToUtcNoon(key));
export const formatKeyShort = (key: string) => keyShortFmt.format(keyToUtcNoon(key));

export function formatDateTime(ms: number): string {
  return `${formatKeyShort(dateKey(ms))}, ${formatTime(ms)}`;
}

export function addDays(key: string, days: number): string {
  const d = new Date(keyToUtcNoon(key) + days * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function quarterStart(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const qm = Math.floor((m - 1) / 3) * 3 + 1;
  return `${y}-${pad(qm)}-01`;
}

export function quarterLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `Q${Math.floor((m - 1) / 3) + 1} ${y}`;
}

export const yearStart = (key: string) => `${key.slice(0, 4)}-01-01`;

export function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((toMs - fromMs) / 86_400_000);
}

/** Hours between two instants, as a number. */
export function hoursBetween(a: number, b: number): number {
  return Math.max(0, (b - a) / 3_600_000);
}

export const fmtHours = (h: number) => h.toFixed(2);

/** Compact stamp for filenames: YYYY-MM-DD-HHMM (Edmonton). */
export function fileStamp(ms: number): string {
  return `${dateKey(ms)}-${timeInputValue(ms).replace(":", "")}`;
}
