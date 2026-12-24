"use client";

import { useCallback, useEffect, useState } from "react";
import PinPad, { PinDots } from "./PinPad";
import SeasonalFlair from "./SeasonalFlair";
import { playChime } from "@/lib/chime";
import { useLastCloseout } from "@/lib/closeout";
import { currentSeason, SEASON_GREETING } from "@/lib/seasonal";
import { findActiveByPin, openEntryToday, recentAction, signIn, signOut } from "@/lib/store";
import { dateKey, formatClock, formatLongDate, formatTime, fmtHours, hoursBetween, zonedCalendar } from "@/lib/time";
import { useNow } from "@/lib/useNow";
import { brandOf, type AppData, type Student } from "@/lib/types";

type Phase =
  | { kind: "entry" }
  | { kind: "invalid" }
  | { kind: "found"; student: Student; mode: "in" | "out" }
  | { kind: "recent"; firstName: string; mode: "in" | "out"; at: number }
  | { kind: "done"; firstName: string; program: string; mode: "in" | "out"; at: number; hours?: number }
  | { kind: "error"; message: string };

const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;

/** Hour (Edmonton, 24h) after which the kiosk nudges staff to print/send the daily report. */
const CLOSEOUT_REMINDER_HOUR = 16;

/** Live clock in America/Edmonton. Sits inside a themed header (uses on-header colours). */
export function Clock({ compact = false }: { compact?: boolean }) {
  const now = useNow(1000);
  if (!now) return <div className={compact ? "h-10" : "h-14 md:h-20"} aria-hidden />;
  return (
    <div className={`shrink-0 text-on-header ${compact ? "text-left lg:text-right" : "text-left md:text-right"}`} aria-live="off">
      <div className={`${compact ? "text-2xl" : "text-3xl md:text-4xl lg:text-5xl"} font-bold whitespace-nowrap tabular-nums tracking-tight`}>
        {formatClock(now)}
      </div>
      <div className={`${compact ? "text-sm" : "text-base md:text-lg lg:text-xl"} font-medium opacity-80`}>{formatLongDate(now)}</div>
    </div>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}

function CheckBadge({ mode }: { mode: "in" | "out" }) {
  return (
    <div
      className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full ${
        mode === "in" ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-700"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-20 w-20" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
        <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export default function Kiosk({ data, onAdmin, paused = false }: { data: AppData; onAdmin: () => void; paused?: boolean }) {
  const [pin, setPin] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "entry" });
  const sound = data.settings.soundOn;
  const bg = data.background;
  const brand = brandOf(data.settings);
  const now = useNow(60_000);
  const today = now ? dateKey(now) : null;
  const lastCloseout = useLastCloseout();

  // Seasonal flair (Edmonton dates), only on the default background, and only if staff left it on.
  const season = now && !bg && data.settings.holidayFlair ? currentSeason(now) : null;
  const greeting = season ? SEASON_GREETING[season] : null;

  // Closeout nudge: after 4 PM, someone signed in today, and the daily report hasn't been printed/downloaded/sent.
  const closeoutDue =
    !!today &&
    zonedCalendar(now).hour >= CLOSEOUT_REMINDER_HOUR &&
    lastCloseout !== today &&
    data.logs.some((l) => l.dateKey === today);

  const reset = useCallback(() => {
    setPin("");
    setPhase({ kind: "entry" });
  }, []);

  // Auto-reset timers: invalid PIN & confirmation after 3s; notices 4s; an unattended greeting after 20s.
  useEffect(() => {
    const delays: Partial<Record<Phase["kind"], number>> = { invalid: 3000, done: 3000, recent: 4000, found: 20000, error: 6000 };
    const delay = delays[phase.kind];
    if (!delay) return;
    const t = setTimeout(reset, delay);
    return () => clearTimeout(t);
  }, [phase, reset]);

  // Block the browser "back" gesture / button from leaving the kiosk.
  useEffect(() => {
    const trap = () => window.history.pushState({ kiosk: true }, "", window.location.href);
    trap();
    window.addEventListener("popstate", trap);
    return () => window.removeEventListener("popstate", trap);
  }, []);

  // Instant lookup the moment the 4th digit is tapped — no Enter button.
  const onPinChange = (next: string) => {
    setPin(next);
    if (next.length < 4) return;
    const student = findActiveByPin(data, next);
    if (!student) {
      setPhase({ kind: "invalid" });
      return;
    }
    const now = Date.now();
    // Double-tap protection: same person acting again within 2 minutes.
    const recent = recentAction(data, student.id, now);
    if (recent) {
      if (sound) playChime("notice");
      setPhase({ kind: "recent", firstName: firstName(student.fullName), mode: recent.kind, at: recent.at });
      return;
    }
    const open = openEntryToday(data, student.id, dateKey(now));
    setPhase({ kind: "found", student, mode: open ? "out" : "in" });
  };

  const confirm = () => {
    if (phase.kind !== "found") return;
    const { student, mode } = phase;
    try {
      if (mode === "in") {
        const e = signIn(student.id);
        setPhase({ kind: "done", firstName: firstName(student.fullName), program: e.program, mode, at: e.signIn });
      } else {
        const e = signOut(student.id);
        const at = e.signOut ?? Date.now();
        setPhase({ kind: "done", firstName: firstName(student.fullName), program: e.program, mode, at, hours: hoursBetween(e.signIn, at) });
      }
      if (sound) playChime(mode);
    } catch (err) {
      setPhase({ kind: "error", message: err instanceof Error ? err.message : "Something went wrong." });
    }
  };

  const panel = "rounded-3xl lg:rounded-[2rem] bg-surface/90 p-5 sm:p-8 lg:p-10 shadow-xl ring-1 ring-ink-200/70 backdrop-blur-md";

  return (
    <div
      className={`kiosk-surface relative flex min-h-dvh flex-col bg-cover bg-center ${bg ? "" : "bg-gradient-to-br from-ink-50 via-surface to-brand-50"}`}
      style={bg ? { backgroundImage: `url(${bg})` } : undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      {season && <SeasonalFlair season={season} />}

      <header className="relative z-10 flex flex-col gap-3 border-b-4 border-accent bg-header px-4 py-3 text-on-header shadow-sm sm:px-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:px-10 lg:py-4">
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-11 w-11 shrink-0 md:h-14 md:w-14 lg:h-16 lg:w-16" draggable={false} />
          <div className="min-w-0">
            <h1 className="text-xl leading-tight font-extrabold tracking-tight sm:text-2xl md:text-3xl lg:text-4xl">{brand.title}</h1>
            <p className="text-sm opacity-80 md:text-base lg:text-lg">{brand.org}</p>
          </div>
        </div>
        <Clock />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-5 sm:px-6 lg:px-10 lg:py-6">
        {(phase.kind === "entry" || phase.kind === "invalid") && (
          <div className={`flex w-full max-w-xl flex-col items-stretch gap-6 sm:gap-8 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-center lg:gap-14 ${panel}`}>
            <div className="text-center">
              <h2 className="text-4xl font-bold text-ink-900 lg:text-5xl">Welcome!</h2>
              <p className="mt-3 text-xl text-ink-600 lg:mt-4 lg:text-2xl">Enter your 4-digit PIN to sign in or out.</p>
              {greeting && (
                <p className="seasonal-accent mt-3 text-lg font-semibold text-brand-700 lg:text-xl">
                  <span aria-hidden>{greeting.icon} </span>
                  {greeting.text}
                  <span aria-hidden> {greeting.icon}</span>
                </p>
              )}
              <div className="mt-6 lg:mt-10">
                <PinDots value={pin} tone={phase.kind === "invalid" ? "error" : "default"} />
              </div>
              <div className="mt-5 flex min-h-16 items-center justify-center lg:mt-8 lg:min-h-24" aria-live="assertive">
                {phase.kind === "invalid" && (
                  <p className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800 sm:px-6 sm:py-4 sm:text-2xl">
                    PIN not recognized — please check with the front desk
                  </p>
                )}
              </div>
            </div>
            <div className="mx-auto w-full max-w-md">
              <PinPad value={pin} onChange={onPinChange} disabled={paused || phase.kind === "invalid"} />
            </div>
          </div>
        )}

        {phase.kind === "found" && (
          <div className={`w-full max-w-3xl text-center ${panel}`}>
            {phase.mode === "in" ? (
              <>
                <p className="text-3xl font-bold text-ink-900 sm:text-4xl lg:text-5xl">Welcome, {firstName(phase.student.fullName)}</p>
                <p className="mt-3 text-2xl font-medium text-brand-800 lg:text-3xl">{phase.student.program}</p>
                <button
                  type="button"
                  onClick={confirm}
                  className="mt-8 h-28 w-full rounded-3xl sm:mt-10 sm:h-40 bg-green-600 text-4xl font-extrabold tracking-wide sm:text-6xl text-white shadow-lg shadow-green-900/25 transition active:scale-[0.98] active:bg-green-700"
                >
                  SIGN IN
                </button>
              </>
            ) : (
              <>
                <p className="text-3xl font-bold text-ink-900 sm:text-4xl lg:text-5xl">Welcome back, {firstName(phase.student.fullName)}</p>
                <p className="mt-3 text-2xl text-ink-600">You are currently signed in.</p>
                <button
                  type="button"
                  onClick={confirm}
                  className="mt-8 h-28 w-full rounded-3xl sm:mt-10 sm:h-40 bg-amber-500 text-4xl font-extrabold tracking-wide sm:text-6xl text-black shadow-lg shadow-amber-900/25 transition active:scale-[0.98] active:bg-amber-600"
                >
                  SIGN OUT
                </button>
              </>
            )}
            <button
              type="button"
              onClick={reset}
              className="mt-6 min-h-16 rounded-2xl px-10 text-2xl font-semibold text-ink-600 underline-offset-4 hover:underline active:bg-ink-100"
            >
              Not you? Cancel
            </button>
          </div>
        )}

        {phase.kind === "recent" && (
          <div className={`w-full max-w-3xl text-center ${panel}`} role="status" aria-live="assertive">
            <CheckBadge mode={phase.mode} />
            <p className="mt-6 text-3xl font-bold text-ink-900 sm:text-4xl lg:text-5xl">
              {phase.mode === "in" ? "Already signed in just now" : "Already signed out just now"}
            </p>
            <p className="mt-5 text-2xl text-ink-700 lg:text-3xl">
              {phase.firstName}, you signed {phase.mode} at <strong className="tabular-nums">{formatTime(phase.at)}</strong>.
            </p>
            <p className="mt-4 text-2xl text-ink-600">
              {phase.mode === "in" ? "You're all set — no need to tap again. Enjoy your session!" : "You're all set — see you next time!"}
            </p>
            <p className="mt-6 text-lg text-ink-500">Need to change something? Please check with the front desk.</p>
          </div>
        )}

        {phase.kind === "done" && (
          <div className={`w-full max-w-3xl text-center ${panel}`} role="status" aria-live="assertive">
            <CheckBadge mode={phase.mode} />
            <p className="mt-8 text-3xl font-bold text-ink-900 sm:text-4xl lg:text-5xl">
              {phase.mode === "in" ? `You're signed in, ${phase.firstName}!` : `You're signed out, ${phase.firstName}!`}
            </p>
            <p className="mt-6 text-2xl font-semibold tabular-nums text-ink-800 sm:text-3xl lg:text-4xl">
              {phase.mode === "in" ? "Signed in at " : "Signed out at "}
              {formatTime(phase.at)}
            </p>
            <p className="mt-3 text-2xl text-ink-600">
              {phase.program}
              {phase.hours !== undefined && <> · {fmtHours(phase.hours)} hours today</>}
            </p>
            <p className="mt-8 text-xl text-ink-500">{phase.mode === "in" ? "Have a great session!" : "Thanks for coming — see you next time!"}</p>
          </div>
        )}

        {phase.kind === "error" && (
          <div className={`max-w-3xl text-center ${panel}`} role="alert">
            <p className="text-3xl font-bold text-red-800 lg:text-4xl">Sorry, that didn&apos;t save.</p>
            <p className="mt-4 text-2xl text-ink-700">{phase.message}</p>
            <p className="mt-4 text-2xl text-ink-700">Please let the front desk know.</p>
            <button type="button" onClick={reset} className="mt-10 min-h-16 rounded-2xl bg-brand-700 px-10 text-2xl font-semibold text-on-brand">
              OK
            </button>
          </div>
        )}
      </main>

      {closeoutDue && (
        <div className="closeout-reminder relative z-10 flex justify-center px-4 pb-2 print:hidden" role="status">
          <p className="rounded-full border border-amber-300 bg-amber-50/95 px-4 py-1.5 text-center text-sm font-medium text-amber-900 shadow-sm backdrop-blur-md sm:text-base">
            Reminder: Daily closeout report not printed/sent yet today
          </p>
        </div>
      )}

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-6 lg:px-10 lg:pb-5">
        <span className={`rounded-full px-4 py-2 text-sm text-ink-600 sm:text-base ${bg ? "bg-surface/85 backdrop-blur-md" : ""}`}>
          Your PIN is private — please don&apos;t share it.
        </span>
        <button
          type="button"
          onClick={onAdmin}
          className={`flex min-h-14 items-center gap-2 rounded-xl px-4 text-base font-medium text-ink-500 hover:bg-ink-100 hover:text-ink-700 ${
            bg ? "bg-surface/85 backdrop-blur-md" : ""
          }`}
          aria-label="Admin"
        >
          <LockIcon />
          Admin
        </button>
      </footer>
    </div>
  );
}
