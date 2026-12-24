/** Shared Tailwind class strings. All interactive controls are at least 56px tall. */
const btnBase =
  "inline-flex min-h-14 shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-xl px-5 text-lg font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-4";

export const btn = {
  primary: `${btnBase} bg-brand-700 text-on-brand hover:bg-brand-800 focus-visible:ring-brand-300`,
  secondary: `${btnBase} border-2 border-ink-300 bg-surface text-ink-800 hover:bg-ink-50 focus-visible:ring-ink-300`,
  danger: `${btnBase} bg-red-600 text-white hover:bg-red-500 focus-visible:ring-red-300`,
  warn: `${btnBase} bg-amber-500 text-black hover:bg-amber-600 focus-visible:ring-amber-300`,
  ghost: `${btnBase} text-ink-700 hover:bg-ink-100 focus-visible:ring-ink-300`,
};

export const input =
  "min-h-14 w-full rounded-xl border-2 border-ink-300 bg-surface px-4 text-lg text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-100";

export const label = "mb-1.5 block text-base font-semibold text-ink-700";

export const card = "rounded-2xl border border-ink-200 bg-surface p-6 shadow-sm";
