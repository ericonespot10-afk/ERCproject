import type { Labels } from "./labels";
import { studentName } from "./store";
import { fmtHours, formatKeyShort, formatTime, hoursBetween } from "./time";
import type { AppData, Brand, LogEntry, LogStatus } from "./types";

export interface ReportRow {
  logId: string;
  studentId: string;
  date: string;
  studentName: string;
  program: string;
  signIn: number;
  signOut: number | null;
  hours: number | null;
  status: LogStatus;
}

export interface SummaryLine {
  id: string;
  name: string;
  days: number;
  hours: number;
  students?: number;
}

export interface PeriodSummary {
  byStudent: SummaryLine[];
  byProgram: SummaryLine[];
  totalHours: number;
  totalEntries: number;
  uniqueStudents: number;
  studentDays: number;
}

export function logStatus(log: LogEntry, todayKey: string): LogStatus {
  if (log.signOut !== null) return log.autoSignOut ? "Auto Sign-Out" : "Completed";
  return log.dateKey === todayKey ? "On Site" : "Missing Sign-Out";
}

export function toRow(data: AppData, log: LogEntry, todayKey: string): ReportRow {
  return {
    logId: log.id,
    studentId: log.studentId,
    date: log.dateKey,
    studentName: studentName(data, log),
    program: log.program,
    signIn: log.signIn,
    signOut: log.signOut,
    hours: log.signOut !== null ? hoursBetween(log.signIn, log.signOut) : null,
    status: logStatus(log, todayKey),
  };
}

/** Rows whose date falls in [fromKey, toKey] inclusive, ordered by date then sign-in time. */
export function rowsInRange(data: AppData, fromKey: string, toKey: string, todayKey: string): ReportRow[] {
  return data.logs
    .filter((l) => l.dateKey >= fromKey && l.dateKey <= toKey)
    .sort((a, b) => a.signIn - b.signIn)
    .map((l) => toRow(data, l, todayKey));
}

export function summarize(rows: ReportRow[]): PeriodSummary {
  const students = new Map<string, { name: string; days: Set<string>; hours: number }>();
  const programs = new Map<string, { days: Set<string>; students: Set<string>; hours: number }>();
  let totalHours = 0;
  const studentDays = new Set<string>();

  for (const r of rows) {
    const h = r.hours ?? 0;
    totalHours += h;
    studentDays.add(`${r.studentId}|${r.date}`);

    const s = students.get(r.studentId) ?? { name: r.studentName, days: new Set<string>(), hours: 0 };
    s.days.add(r.date);
    s.hours += h;
    students.set(r.studentId, s);

    const p = programs.get(r.program) ?? { days: new Set<string>(), students: new Set<string>(), hours: 0 };
    p.days.add(`${r.studentId}|${r.date}`);
    p.students.add(r.studentId);
    p.hours += h;
    programs.set(r.program, p);
  }

  const byName = (a: SummaryLine, b: SummaryLine) => a.name.localeCompare(b.name);
  return {
    byStudent: [...students.entries()]
      .map(([id, s]) => ({ id, name: s.name, days: s.days.size, hours: s.hours }))
      .sort(byName),
    byProgram: [...programs.entries()]
      .map(([name, p]) => ({ id: name, name, days: p.days.size, hours: p.hours, students: p.students.size }))
      .sort(byName),
    totalHours,
    totalEntries: rows.length,
    uniqueStudents: students.size,
    studentDays: studentDays.size,
  };
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

function cell(v: string | number): string {
  let s = String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const line = (cells: (string | number)[]) => cells.map(cell).join(",");

export function csvHeaders(L: Labels) {
  return ["Date", `${L.One} Name`, "Program", "Sign In Time", "Sign Out Time", "Duration (Hours)", "Status"];
}

export function buildCsv(rows: ReportRow[], L: Labels, opts: { summary?: PeriodSummary; title?: string } = {}): string {
  const out: string[] = [line(csvHeaders(L))];
  for (const r of rows) {
    out.push(
      line([
        r.date,
        r.studentName,
        r.program,
        formatTime(r.signIn),
        r.signOut !== null ? formatTime(r.signOut) : "",
        r.hours !== null ? fmtHours(r.hours) : "",
        r.status,
      ]),
    );
  }
  const s = opts.summary;
  if (s) {
    out.push("");
    out.push(line([`SUMMARY${opts.title ? ` — ${opts.title}` : ""}`]));
    out.push("");
    out.push(line([`Summary by ${L.One}`]));
    out.push(line([`${L.One} Name`, "Total Days Attended", "Total Hours"]));
    for (const x of s.byStudent) out.push(line([x.name, x.days, fmtHours(x.hours)]));
    out.push("");
    out.push(line(["Summary by Program"]));
    out.push(line(["Program", `Total ${L.Many}`, `Total Days Attended (${L.one}-days)`, "Total Hours"]));
    for (const x of s.byProgram) out.push(line([x.name, x.students ?? 0, x.days, fmtHours(x.hours)]));
    out.push("");
    out.push(line(["Grand Total", `${s.uniqueStudents} ${s.uniqueStudents === 1 ? L.one : L.many}`, s.studentDays, fmtHours(s.totalHours)]));
  }
  // BOM so Excel opens UTF-8 names correctly; CRLF for spreadsheet compatibility.
  return "﻿" + out.join("\r\n") + "\r\n";
}

export function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function rangeLabel(fromKey: string, toKey: string): string {
  return fromKey === toKey ? formatKeyShort(fromKey) : `${formatKeyShort(fromKey)} – ${formatKeyShort(toKey)}`;
}

/** Short plain-text summary suitable for a mailto: body (kept under typical URL limits). */
export function emailBody(opts: {
  title: string;
  fromKey: string;
  toKey: string;
  summary: PeriodSummary;
  filename: string;
  L: Labels;
  brand: Brand;
  extra?: string[];
}): string {
  const { title, fromKey, toKey, summary: s, filename, L, brand } = opts;
  const lines = [
    brand.title,
    `${brand.org} — ${L.One} Attendance Report`,
    `${title}: ${rangeLabel(fromKey, toKey)}${fromKey === toKey ? "" : ` (${fromKey} to ${toKey})`}`,
    ``,
    `Total ${L.many}: ${s.uniqueStudents}`,
    `Total days attended (${L.one}-days): ${s.studentDays}`,
    `Total hours: ${fmtHours(s.totalHours)}`,
    ...(opts.extra ?? []),
    ``,
    `By Program:`,
    ...s.byProgram.map((p) => `  • ${p.name}: ${p.students} ${p.students === 1 ? L.one : L.many}, ${p.days} days, ${fmtHours(p.hours)} hrs`),
    ``,
    `By ${L.One}:`,
  ];
  const max = 25;
  for (const st of s.byStudent.slice(0, max)) lines.push(`  • ${st.name}: ${st.days} days, ${fmtHours(st.hours)} hrs`);
  if (s.byStudent.length > max) lines.push(`  …and ${s.byStudent.length - max} more (see attached CSV).`);
  if (s.byStudent.length === 0) lines.push(`  (no attendance recorded)`);
  lines.push(``, `Full detail is in the CSV file: ${filename}`, `(It was just downloaded on the kiosk tablet — please attach it before sending.)`);
  return lines.join("\n");
}

/** Opens the device's email app with a pre-addressed, pre-filled message. */
export function openMail(to: string, subject: string, body: string) {
  window.location.href = `mailto:${encodeURIComponent(to).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
