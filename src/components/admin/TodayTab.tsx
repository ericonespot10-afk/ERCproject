"use client";

import { useMemo, useState } from "react";
import Modal from "../Modal";
import type { PrintJob } from "../PrintArea";
import { btn, card } from "../ui";
import EntryModal from "./EntryModal";
import { dailyJob, downloadDailyCsv, labelsOf, sendReport, type Notify } from "./shared";
import { markCloseoutDone } from "@/lib/closeout";
import { closeEntry, deleteEntry, signOutAllToday, studentName } from "@/lib/store";
import { rowsInRange, summarize, type ReportRow } from "@/lib/reports";
import { fmtHours, formatKeyLong, formatKeyShort, formatTime, hoursBetween } from "@/lib/time";
import type { AppData, LogEntry } from "@/lib/types";

export function StatusPill({ status }: { status: ReportRow["status"] }) {
  const cls: Record<ReportRow["status"], string> = {
    "On Site": "bg-brand-100 text-brand-800 ring-brand-200",
    Completed: "bg-ink-100 text-ink-700 ring-ink-200",
    "Auto Sign-Out": "bg-amber-100 text-amber-800 ring-amber-300",
    "Missing Sign-Out": "bg-red-100 text-red-800 ring-red-200",
  };
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ring-1 ${cls[status]}`}>{status}</span>;
}

export default function TodayTab({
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
  const [editing, setEditing] = useState<LogEntry | "new" | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const rows = useMemo(() => rowsInRange(data, today, today, today), [data, today]);
  const summary = useMemo(() => summarize(rows), [rows]);
  const onSite = rows.filter((r) => r.status === "On Site");
  const onSiteIds = new Set(onSite.map((r) => r.studentId));
  const signedOutCount = new Set(rows.filter((r) => !onSiteIds.has(r.studentId)).map((r) => r.studentId)).size;
  const stale = useMemo(() => data.logs.filter((l) => l.signOut === null && l.dateKey < today), [data.logs, today]);
  const recipient = data.settings.recipientEmail;

  const signOutNow = (r: ReportRow) => {
    if (!window.confirm(`Sign out ${r.studentName} now?`)) return;
    const res = closeEntry(r.logId);
    if (res.ok) notify(`${r.studentName} signed out.`);
    else notify(res.error, "error");
  };

  const doSignOutAll = () => {
    setConfirmAll(false);
    try {
      const n = signOutAllToday();
      notify(n ? `Signed out ${n} ${n === 1 ? L.one : L.many} — tagged "Auto Sign-Out". Tap Edit to adjust a time.` : `Nobody was still signed in.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not sign everyone out.", "error");
    }
  };

  const remove = (r: ReportRow) => {
    if (!window.confirm(`Delete this entry for ${r.studentName}? This cannot be undone.`)) return;
    deleteEntry(r.logId);
    notify("Entry deleted.");
  };

  const findLog = (id: string) => data.logs.find((l) => l.id === id) ?? null;

  const stats = [
    { label: `Total ${L.Many} Today`, value: summary.uniqueStudents },
    { label: "Signed Out", value: signedOutCount },
    { label: "Completed Hours", value: fmtHours(summary.totalHours) },
  ];

  return (
    <div className="space-y-6">
      {/* Headline + daily report actions */}
      <section className={`${card} flex flex-wrap items-center justify-between gap-5`}>
        <div className="flex flex-wrap items-center gap-5">
          <div
            className={`flex min-w-40 flex-col items-center rounded-2xl px-6 py-3 ${onSiteIds.size ? "bg-brand-700 text-on-brand" : "bg-ink-100 text-ink-700"}`}
            role="status"
            aria-label={`${onSiteIds.size} currently on-site`}
          >
            <span className="text-5xl leading-none font-extrabold tabular-nums">{onSiteIds.size}</span>
            <span className="mt-1 text-base font-semibold">Currently On-Site</span>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-ink-900 sm:text-3xl">{formatKeyLong(today)}</h2>
            <p className="mt-1 text-base text-ink-600">
              {recipient ? (
                <>
                  Daily report goes to <strong>{recipient}</strong>
                </>
              ) : (
                <>No report recipient saved yet — add one in Period Reports &amp; Settings.</>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={`${btn.primary} min-h-16 px-7 text-xl`}
            onClick={() => {
              sendReport(data, { kind: "daily", title: "Daily Report", from: today, to: today, today }, notify);
              markCloseoutDone(today);
            }}
          >
            ✉ Send Daily Report
          </button>
          <button
            type="button"
            className={btn.secondary}
            onClick={() => {
              onPrint(dailyJob(data, today, now || Date.now()));
              markCloseoutDone(today);
            }}
          >
            Print Daily Sheet
          </button>
          <button
            type="button"
            className={btn.secondary}
            onClick={() => {
              downloadDailyCsv(data, today);
              markCloseoutDone(today);
              notify("Daily CSV downloaded.");
            }}
          >
            Download Daily CSV
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className={card}>
            <div className="text-base font-medium text-ink-500">{s.label}</div>
            <div className="mt-1 text-4xl font-bold tabular-nums text-ink-900">{s.value}</div>
          </div>
        ))}
      </div>

      {stale.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <h3 className="text-xl font-bold text-red-900">Missing sign-outs from previous days ({stale.length})</h3>
          <p className="mt-1 text-red-800">These {L.many} forgot to sign out. Set a sign-out time so their hours count.</p>
          <ul className="mt-3 divide-y divide-red-200">
            {stale.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-4 py-2">
                <span className="text-lg text-red-950">
                  <strong>{studentName(data, l)}</strong> — {formatKeyShort(l.dateKey)}, signed in {formatTime(l.signIn)} ({l.program})
                </span>
                <button type="button" className={btn.secondary} onClick={() => setEditing(l)}>
                  Fix Sign-Out
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className={card}>
        <h3 className="mb-4 text-xl font-bold text-ink-900">Currently On-Site ({onSiteIds.size})</h3>
        {onSite.length === 0 ? (
          <p className="text-lg text-ink-500">Nobody is signed in right now.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {onSite.map((r) => (
              <div key={r.logId} className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 py-2 pr-2 pl-4">
                <div>
                  <div className="text-lg font-semibold text-ink-900">{r.studentName}</div>
                  <div className="text-sm text-ink-600">
                    since {formatTime(r.signIn)} · {now ? fmtHours(hoursBetween(r.signIn, now)) : "—"} h
                  </div>
                </div>
                <button type="button" className={btn.warn} onClick={() => signOutNow(r)}>
                  Sign Out
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={`${card} overflow-x-auto p-0!`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 p-5">
          <h3 className="text-xl font-bold text-ink-900">Today&apos;s Log ({rows.length})</h3>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={btn.secondary} onClick={() => setEditing("new")}>
              + Add Manual Entry
            </button>
            <button type="button" className={btn.warn} disabled={onSite.length === 0} onClick={() => setConfirmAll(true)}>
              Sign Out All Remaining ({onSite.length})
            </button>
          </div>
        </div>
        <table className="w-full text-left text-lg">
          <thead className="bg-ink-50 text-base whitespace-nowrap text-ink-600">
            <tr>
              <th className="px-5 py-3 font-semibold">{L.One} Name</th>
              <th className="px-5 py-3 font-semibold">Program</th>
              <th className="px-5 py-3 font-semibold">Sign-In</th>
              <th className="px-5 py-3 font-semibold">Sign-Out</th>
              <th className="px-5 py-3 text-right font-semibold">Total Hours</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-ink-500">
                  No sign-ins yet today.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.logId}>
                <td className="px-5 py-3 font-semibold text-ink-900">{r.studentName}</td>
                <td className="px-5 py-3 text-ink-700">{r.program}</td>
                <td className="px-5 py-3 whitespace-nowrap tabular-nums">{formatTime(r.signIn)}</td>
                <td className="px-5 py-3 whitespace-nowrap tabular-nums">{r.signOut !== null ? formatTime(r.signOut) : "—"}</td>
                <td className="px-5 py-3 text-right tabular-nums">
                  {r.hours !== null ? fmtHours(r.hours) : now ? <span className="text-ink-400">{fmtHours(hoursBetween(r.signIn, now))}*</span> : "—"}
                </td>
                <td className="px-5 py-3">
                  <StatusPill status={r.status} />
                </td>
                <td className="px-5 py-2">
                  <div className="flex justify-end gap-2">
                    {r.signOut === null && (
                      <button type="button" className={btn.warn} onClick={() => signOutNow(r)}>
                        Sign Out
                      </button>
                    )}
                    <button
                      type="button"
                      className={btn.secondary}
                      onClick={() => {
                        const l = findLog(r.logId);
                        if (l) setEditing(l);
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" className={btn.ghost} onClick={() => remove(r)} aria-label={`Delete entry for ${r.studentName}`}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {onSite.length > 0 && <p className="px-5 py-3 text-sm text-ink-500">* Running time for {L.many} still on site (not yet counted in totals).</p>}
      </section>

      {confirmAll && (
        <Modal
          title="Sign Out All Remaining?"
          onClose={() => setConfirmAll(false)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setConfirmAll(false)}>
                Cancel
              </button>
              <button type="button" className={btn.warn} onClick={doSignOutAll}>
                Sign Out {onSite.length} Now
              </button>
            </>
          }
        >
          <div className="space-y-3 text-lg text-ink-700">
            <p>
              This signs out the {onSite.length} {onSite.length === 1 ? L.one : L.many} still on site at the current time:
            </p>
            <ul className="list-disc pl-6">
              {onSite.map((r) => (
                <li key={r.logId}>
                  {r.studentName} <span className="text-ink-500">(since {formatTime(r.signIn)})</span>
                </li>
              ))}
            </ul>
            <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
              Each entry is tagged <strong>Auto Sign-Out</strong>. If someone actually left earlier, tap <strong>Edit</strong> to set the real time.
            </p>
          </div>
        </Modal>
      )}

      {editing && (
        <EntryModal data={data} entry={editing === "new" ? undefined : editing} defaultDate={today} onClose={() => setEditing(null)} notify={notify} />
      )}
    </div>
  );
}
