"use client";

import { useEffect } from "react";
import type { Labels } from "@/lib/labels";
import type { PeriodSummary, ReportRow } from "@/lib/reports";
import type { Brand } from "@/lib/types";
import { fmtHours, formatDateTime, formatKeyShort, formatTime } from "@/lib/time";

export interface PrintJob {
  id: number;
  kind: "daily" | "period";
  subtitle: string;
  rows: ReportRow[];
  summary: PeriodSummary;
  printedAt: number;
  L: Labels;
  brand: Brand;
}

const th = "border border-black px-2 py-1 text-left font-bold";
const td = "border border-black px-2 py-1 align-top";

function SummaryTables({ s, L }: { s: PeriodSummary; L: Labels }) {
  return (
    <>
      <h3 className="mt-5 mb-1 text-[11pt] font-bold">Summary by {L.One}</h3>
      <table className="w-full border-collapse text-[10pt]">
        <thead>
          <tr>
            <th className={th}>{L.One} Name</th>
            <th className={`${th} w-40 text-right`}>Total Days Attended</th>
            <th className={`${th} w-32 text-right`}>Total Hours</th>
          </tr>
        </thead>
        <tbody>
          {s.byStudent.map((x) => (
            <tr key={x.id}>
              <td className={td}>{x.name}</td>
              <td className={`${td} text-right`}>{x.days}</td>
              <td className={`${td} text-right`}>{fmtHours(x.hours)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="mt-5 mb-1 text-[11pt] font-bold">Summary by Program</h3>
      <table className="w-full border-collapse text-[10pt]">
        <thead>
          <tr>
            <th className={th}>Program</th>
            <th className={`${th} w-28 text-right`}>Total {L.Many}</th>
            <th className={`${th} w-36 text-right`}>Days Attended</th>
            <th className={`${th} w-32 text-right`}>Total Hours</th>
          </tr>
        </thead>
        <tbody>
          {s.byProgram.map((x) => (
            <tr key={x.id}>
              <td className={td}>{x.name}</td>
              <td className={`${td} text-right`}>{x.students}</td>
              <td className={`${td} text-right`}>{x.days}</td>
              <td className={`${td} text-right`}>{fmtHours(x.hours)}</td>
            </tr>
          ))}
          <tr className="font-bold">
            <td className={td}>Grand Total</td>
            <td className={`${td} text-right`}>{s.uniqueStudents}</td>
            <td className={`${td} text-right`}>{s.studentDays}</td>
            <td className={`${td} text-right`}>{fmtHours(s.totalHours)}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

function signOutCell(r: ReportRow) {
  if (r.signOut !== null) return `${formatTime(r.signOut)}${r.status === "Auto Sign-Out" ? " (auto)" : ""}`;
  return r.status === "On Site" ? "(on site)" : "(missing)";
}

/** Rendered off-screen; only visible in @media print. Always black on white. */
export default function PrintArea({ job }: { job: PrintJob | null }) {
  useEffect(() => {
    if (!job) return;
    // Wait a frame so the print markup is committed before the dialog opens.
    const id = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(id);
  }, [job]);

  if (!job) return null;
  const { rows, summary, L } = job;
  const missing = rows.filter((r) => r.status === "Missing Sign-Out");
  const autos = rows.filter((r) => r.status === "Auto Sign-Out").length;

  return (
    <div className="print-area hidden bg-white text-black print:block">
      <header className="border-b-2 border-black pb-2">
        <h1 className="text-[16pt] font-bold">{job.brand.title}</h1>
        <p className="text-[11pt] font-semibold">
          {job.brand.org} — {L.One} Attendance Log
        </p>
        <div className="mt-1 flex justify-between text-[10pt]">
          <span>{job.subtitle}</span>
          <span>Printed {formatDateTime(job.printedAt)} (Mountain Time)</span>
        </div>
      </header>

      {job.kind === "daily" ? (
        <>
          <table className="mt-3 w-full border-collapse text-[10pt]">
            <thead>
              <tr>
                <th className={`${th} w-8`}>#</th>
                <th className={th}>{L.One} Name</th>
                <th className={th}>Program</th>
                <th className={`${th} w-24`}>Sign In</th>
                <th className={`${th} w-28`}>Sign Out</th>
                <th className={`${th} w-20 text-right`}>Hours</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td className={td} colSpan={6}>
                    No attendance recorded.
                  </td>
                </tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.logId}>
                  <td className={td}>{i + 1}</td>
                  <td className={td}>{r.studentName}</td>
                  <td className={td}>{r.program}</td>
                  <td className={td}>{formatTime(r.signIn)}</td>
                  <td className={td}>{signOutCell(r)}</td>
                  <td className={`${td} text-right`}>{r.hours !== null ? fmtHours(r.hours) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[10pt]">
            <strong>Total {L.Many}:</strong> {summary.uniqueStudents} &nbsp;·&nbsp; <strong>Entries:</strong> {summary.totalEntries}{" "}
            &nbsp;·&nbsp; <strong>Total Hours:</strong> {fmtHours(summary.totalHours)}
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-[10pt]">
            <strong>Total {L.Many}:</strong> {summary.uniqueStudents} &nbsp;·&nbsp; <strong>Days Attended:</strong>{" "}
            {summary.studentDays} &nbsp;·&nbsp; <strong>Sign-ins:</strong> {summary.totalEntries} &nbsp;·&nbsp;{" "}
            <strong>Total Hours:</strong> {fmtHours(summary.totalHours)}
          </p>
          <SummaryTables s={summary} L={L} />
          {missing.length > 0 && (
            <p className="mt-3 text-[9pt] italic">
              Note: {missing.length} entr{missing.length === 1 ? "y has" : "ies have"} no sign-out and count as 0 hours (first:{" "}
              {formatKeyShort(missing[0].date)}).
            </p>
          )}
        </>
      )}
      {autos > 0 && (
        <p className="mt-1 text-[9pt] italic">
          (auto) = signed out by staff using &quot;Sign Out All Remaining&quot; at closing; {autos} entr{autos === 1 ? "y" : "ies"}.
        </p>
      )}

      <div className="mt-12 grid grid-cols-2 gap-12 text-[10pt] break-inside-avoid">
        <div>
          <div className="h-10 border-b border-black" />
          <div className="mt-1">Supervisor Signature</div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="h-10 border-b border-black" />
            <div className="mt-1">Printed Name</div>
          </div>
          <div>
            <div className="h-10 border-b border-black" />
            <div className="mt-1">Date</div>
          </div>
        </div>
      </div>
    </div>
  );
}
