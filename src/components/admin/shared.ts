import type { PrintJob } from "../PrintArea";
import { makeLabels, type Labels } from "@/lib/labels";
import { buildCsv, downloadFile, emailBody, openMail, rangeLabel, rowsInRange, summarize } from "@/lib/reports";
import { formatKeyLong } from "@/lib/time";
import { brandOf, type AppData } from "@/lib/types";

export type Notify = (message: string, tone?: "success" | "error") => void;

export const labelsOf = (data: AppData): Labels => makeLabels(data.settings.participantLabel);

let jobCounter = 0;

export function dailyJob(data: AppData, todayKey: string, now: number): PrintJob {
  const rows = rowsInRange(data, todayKey, todayKey, todayKey);
  return {
    id: ++jobCounter,
    kind: "daily",
    subtitle: formatKeyLong(todayKey),
    rows,
    summary: summarize(rows),
    printedAt: now,
    L: labelsOf(data),
    brand: brandOf(data.settings),
  };
}

export function periodJob(data: AppData, title: string, fromKey: string, toKey: string, todayKey: string, now: number): PrintJob {
  const rows = rowsInRange(data, fromKey, toKey, todayKey);
  return {
    id: ++jobCounter,
    kind: "period",
    subtitle: `Period Summary — ${title}: ${rangeLabel(fromKey, toKey)}`,
    rows,
    summary: summarize(rows),
    printedAt: now,
    L: labelsOf(data),
    brand: brandOf(data.settings),
  };
}

export const dailyFilename = (today: string) => `ERC-Attendance-Daily-${today}.csv`;
export const periodFilename = (slug: string, from: string, to: string) => `ERC-Attendance-${slug}-${from}_to_${to}.csv`;

export function downloadDailyCsv(data: AppData, today: string): string {
  const rows = rowsInRange(data, today, today, today);
  const name = dailyFilename(today);
  downloadFile(name, buildCsv(rows, labelsOf(data)), "text/csv;charset=utf-8");
  return name;
}

export function downloadPeriodCsv(data: AppData, opts: { title: string; slug: string; from: string; to: string; today: string }): string {
  const rows = rowsInRange(data, opts.from, opts.to, opts.today);
  const name = periodFilename(opts.slug, opts.from, opts.to);
  downloadFile(name, buildCsv(rows, labelsOf(data), { summary: summarize(rows), title: `${opts.title}: ${opts.from} to ${opts.to}` }), "text/csv;charset=utf-8");
  return name;
}

/** "Send Report": download the CSV, then open a pre-addressed email with the summary. */
export function sendReport(
  data: AppData,
  opts: { kind: "daily" | "period"; title: string; slug?: string; from: string; to: string; today: string },
  notify: Notify,
) {
  const L = labelsOf(data);
  const filename =
    opts.kind === "daily"
      ? downloadDailyCsv(data, opts.today)
      : downloadPeriodCsv(data, { title: opts.title, slug: opts.slug ?? "Period", from: opts.from, to: opts.to, today: opts.today });
  const rows = rowsInRange(data, opts.from, opts.to, opts.today);
  const summary = summarize(rows);
  const extra: string[] = [];
  if (opts.kind === "daily") {
    const onSite = rows.filter((r) => r.status === "On Site").length;
    const autos = rows.filter((r) => r.status === "Auto Sign-Out").length;
    if (onSite) extra.push(`Still on site when sent: ${onSite}`);
    if (autos) extra.push(`Auto sign-outs at closing: ${autos}`);
  }
  const brand = brandOf(data.settings);
  const subject = `${brand.title} — ${opts.title} (${rangeLabel(opts.from, opts.to)})`;
  const body = emailBody({ title: opts.title, fromKey: opts.from, toKey: opts.to, summary, filename, L, brand, extra });
  const to = data.settings.recipientEmail;
  openMail(to, subject, body);
  notify(
    to
      ? `CSV downloaded — attach "${filename}" to the email addressed to ${to}.`
      : `CSV downloaded. Tip: save a Report Recipient Email in Period Reports & Settings.`,
  );
}
