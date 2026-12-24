"use client";

import { useMemo, useState } from "react";
import type { PrintJob } from "../PrintArea";
import { btn, card, input, label } from "../ui";
import SettingsSections from "./SettingsSections";
import { downloadPeriodCsv, labelsOf, periodJob, sendReport, type Notify } from "./shared";
import { rangeLabel, rowsInRange, summarize } from "@/lib/reports";
import { addDays, fmtHours, isDateKey, quarterLabel, quarterStart, yearStart } from "@/lib/time";
import type { AppData } from "@/lib/types";

type Preset = "twoWeeks" | "quarter" | "year" | "custom";

export const SECTIONS = [
  { id: "sec-reports", label: "Period Reports" },
  { id: "sec-email", label: "Report Email" },
  { id: "sec-appearance", label: "Appearance" },
  { id: "sec-wording", label: "Label & Sound" },
  { id: "sec-pin", label: "Admin PIN" },
  { id: "sec-backup", label: "Backup & Restore" },
  { id: "sec-clear", label: "Clear Old Logs" },
];

export default function ReportsSettingsTab({
  data,
  today,
  now,
  notify,
  onPrint,
}: {
  data: AppData;
  today: string;
  now: number;
  notify: Notify;
  onPrint: (job: PrintJob) => void;
}) {
  const L = labelsOf(data);
  const [preset, setPreset] = useState<Preset>("twoWeeks");
  const [customFrom, setCustomFrom] = useState(addDays(today, -6));
  const [customTo, setCustomTo] = useState(today);

  const { from, to, title, slug } = useMemo(() => {
    switch (preset) {
      case "twoWeeks":
        return { from: addDays(today, -13), to: today, title: "Last 2 Weeks (Pay Period)", slug: "PayPeriod" };
      case "quarter":
        return { from: quarterStart(today), to: today, title: `This Quarter (${quarterLabel(today)})`, slug: "Quarter" };
      case "year":
        return { from: yearStart(today), to: today, title: `This Year (${today.slice(0, 4)})`, slug: "Year" };
      default:
        return { from: customFrom, to: customTo, title: "Custom Range", slug: "Custom" };
    }
  }, [preset, today, customFrom, customTo]);

  const rangeValid = isDateKey(from) && isDateKey(to) && from <= to;
  const rows = useMemo(() => (rangeValid ? rowsInRange(data, from, to, today) : []), [data, from, to, today, rangeValid]);
  const summary = useMemo(() => summarize(rows), [rows]);
  const missing = rows.filter((r) => r.status === "Missing Sign-Out").length;

  const presets: { id: Preset; label: string }[] = [
    { id: "twoWeeks", label: "Last 2 Weeks (Pay Period)" },
    { id: "quarter", label: "This Quarter" },
    { id: "year", label: "This Year" },
    { id: "custom", label: "Custom Date Range" },
  ];

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Jump to section">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="min-h-14 rounded-full bg-surface px-5 text-base font-semibold text-ink-700 ring-1 ring-ink-200 hover:bg-ink-100"
            onClick={() => document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            {s.label}
          </button>
        ))}
      </nav>

      <section id="sec-reports" className={`${card} scroll-mt-56`}>
        <h2 className="text-2xl font-bold text-ink-900">Period Reports</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Report period">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={preset === p.id}
              onClick={() => setPreset(p.id)}
              className={`${preset === p.id ? btn.primary : btn.secondary} min-h-16 whitespace-normal! text-center`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === "custom" && (
          <div className="mt-5 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="rep-from">
                From
              </label>
              <input id="rep-from" type="date" className={input} value={customFrom} max={today} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="rep-to">
                To
              </label>
              <input id="rep-to" type="date" className={input} value={customTo} max={today} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </div>
        )}

        {!rangeValid ? (
          <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-lg font-semibold text-red-800">Choose a valid date range (From must be on or before To).</p>
        ) : (
          <>
            <p className="mt-5 text-lg text-ink-700">
              <strong>{title}:</strong> {rangeLabel(from, to)}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[
                { l: `Total ${L.Many}`, v: summary.uniqueStudents },
                { l: "Days attended", v: summary.studentDays },
                { l: "Sign-ins", v: summary.totalEntries },
                { l: "Total hours", v: fmtHours(summary.totalHours) },
              ].map((s) => (
                <div key={s.l} className="rounded-xl bg-ink-50 p-4 ring-1 ring-ink-200">
                  <div className="text-sm font-medium text-ink-500">{s.l}</div>
                  <div className="text-3xl font-bold tabular-nums text-ink-900">{s.v}</div>
                </div>
              ))}
            </div>
            {missing > 0 && (
              <p className="mt-3 text-base text-red-700">
                {missing} entr{missing === 1 ? "y has" : "ies have"} no sign-out and count as 0 hours. Fix them in Today &amp; Daily Report.
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={`${btn.primary} min-h-16 px-7 text-xl`}
                onClick={() => sendReport(data, { kind: "period", title, slug, from, to, today }, notify)}
              >
                ✉ Send Period Report
              </button>
              <button type="button" className={btn.secondary} onClick={() => onPrint(periodJob(data, title, from, to, today, now || Date.now()))}>
                Print Period Summary
              </button>
              <button
                type="button"
                className={btn.secondary}
                onClick={() => {
                  downloadPeriodCsv(data, { title, slug, from, to, today });
                  notify("Period CSV downloaded.");
                }}
              >
                Download Period CSV
              </button>
              <span className="text-base text-ink-500">
                {data.settings.recipientEmail ? `Sends to ${data.settings.recipientEmail}` : "No recipient saved — set one below."}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="min-w-0 overflow-x-auto">
                <h3 className="mb-2 text-lg font-bold text-ink-800">By Program</h3>
                <table className="w-full text-left text-base">
                  <thead className="bg-ink-50 text-ink-600">
                    <tr>
                      <th className="px-3 py-2">Program</th>
                      <th className="px-3 py-2 text-right">{L.Many}</th>
                      <th className="px-3 py-2 text-right">Days</th>
                      <th className="px-3 py-2 text-right">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {summary.byProgram.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-3 py-4 text-ink-500">
                          No attendance in this period.
                        </td>
                      </tr>
                    )}
                    {summary.byProgram.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-medium">{p.name}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{p.students}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{p.days}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmtHours(p.hours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="mb-2 text-lg font-bold text-ink-800">By {L.One}</h3>
                <div className="max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-base">
                    <thead className="sticky top-0 bg-ink-50 text-ink-600">
                      <tr>
                        <th className="px-3 py-2">{L.One}</th>
                        <th className="px-3 py-2 text-right">Days</th>
                        <th className="px-3 py-2 text-right">Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {summary.byStudent.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 font-medium">{s.name}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{s.days}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{fmtHours(s.hours)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      <SettingsSections data={data} today={today} notify={notify} />
    </div>
  );
}
