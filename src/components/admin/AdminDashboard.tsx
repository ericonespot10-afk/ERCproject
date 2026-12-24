"use client";

import { useCallback, useEffect, useState } from "react";
import type { PrintJob } from "../PrintArea";
import { Clock } from "../Kiosk";
import { btn } from "../ui";
import AttendeesTab from "./AttendeesTab";
import ReportsSettingsTab from "./ReportsSettingsTab";
import TodayTab from "./TodayTab";
import { labelsOf, type Notify } from "./shared";
import { dateKey, daysBetween, formatDateTime } from "@/lib/time";
import { useNow } from "@/lib/useNow";
import type { AppData } from "@/lib/types";

type Tab = "today" | "people" | "reports";

const IDLE_LOCK_MS = 10 * 60 * 1000;
const BACKUP_REMINDER_DAYS = 60;

function TabIcon({ tab }: { tab: Tab }) {
  const paths: Record<Tab, string> = {
    today: "M8 3v3m8-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm4 8 2 2 4-4",
    people: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m17 0v-1a4 4 0 0 0-3-3.87M14 4.13a4 4 0 0 1 0 7.75M13.5 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    reports: "M4 19V9m6 10V5m6 14v-7m4 7H2",
  };
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[tab]} />
    </svg>
  );
}

export default function AdminDashboard({
  data,
  onExit,
  onPrint,
}: {
  data: AppData;
  onExit: () => void;
  onPrint: (job: PrintJob) => void;
}) {
  const now = useNow(60_000);
  const today = dateKey(now || Date.UTC(2000, 0, 1));
  const L = labelsOf(data);
  const [tab, setTab] = useState<Tab>("today");
  const [toast, setToast] = useState<{ id: number; message: string; tone: "success" | "error" } | null>(null);

  const notify: Notify = useCallback((message, tone = "success") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === "error" ? 6000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Auto-lock: return to the public kiosk after 10 minutes without interaction.
  useEffect(() => {
    let t = setTimeout(onExit, IDLE_LOCK_MS);
    const bump = () => {
      clearTimeout(t);
      t = setTimeout(onExit, IDLE_LOCK_MS);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [onExit]);

  const last = data.settings.lastBackupAt;
  const daysSince = last && now ? daysBetween(last, now) : null;
  const backupOverdue = now > 0 && (last === null || (daysSince ?? 0) > BACKUP_REMINDER_DAYS);
  const hasData = data.students.length > 0 || data.logs.length > 0;

  const tabs: { id: Tab; label: string }[] = [
    { id: "today", label: "Today & Daily Report" },
    { id: "people", label: L.Many },
    { id: "reports", label: "Period Reports & Settings" },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-ink-50">
      <header className="sticky top-0 z-30 border-b-4 border-accent bg-header text-on-header shadow-sm">
        <div className="flex items-center justify-between gap-6 px-8 py-4">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-12 w-12" />
            <div>
              <h1 className="text-2xl font-bold">ERC Attendance Kiosk — Admin</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-800 ring-1 ring-brand-200">
                  <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden />
                  Offline Ready (Saved on Device)
                </span>
                <span className="opacity-80">
                  Last backup: <strong>{last ? formatDateTime(last) : "Never"}</strong>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <Clock compact />
            <button type="button" onClick={onExit} className={btn.primary}>
              Lock &amp; Return to Kiosk
            </button>
          </div>
        </div>
        <nav className="grid grid-cols-3 gap-2 px-6" aria-label="Admin sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`flex min-h-16 items-center justify-center gap-3 rounded-t-2xl border-b-4 px-4 text-xl font-bold transition ${
                tab === t.id ? "border-accent bg-ink-50 text-ink-900" : "border-transparent text-on-header opacity-75 hover:opacity-100"
              }`}
            >
              <TabIcon tab={t.id} />
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {backupOverdue && hasData && (
        <div className="mx-8 mt-5 flex items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-6 py-3 text-amber-900">
          <p className="text-lg">
            <strong>Friendly reminder:</strong>{" "}
            {last === null ? "this device has never been backed up." : `it has been ${daysSince} days since the last full backup.`}{" "}
            Attendance is stored only on this tablet — please download a Full JSON Backup.
          </p>
          <button type="button" onClick={() => setTab("reports")} className={btn.warn}>
            Go to Backup
          </button>
        </div>
      )}

      <main className="flex-1 px-8 py-6">
        {tab === "today" && <TodayTab data={data} today={today} now={now} notify={notify} onPrint={onPrint} />}
        {tab === "people" && <AttendeesTab data={data} today={today} notify={notify} />}
        {tab === "reports" && <ReportsSettingsTab data={data} today={today} now={now} notify={notify} onPrint={onPrint} />}
      </main>

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed right-6 bottom-6 z-[60] max-w-xl rounded-2xl px-7 py-4 text-lg font-semibold text-white shadow-2xl ${
            toast.tone === "error" ? "bg-red-600" : "bg-black/85"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
