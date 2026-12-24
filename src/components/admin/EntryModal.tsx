"use client";

import { useMemo, useState } from "react";
import Modal from "../Modal";
import { btn, input, label } from "../ui";
import type { Notify } from "./shared";
import { saveLogEntry, studentName } from "@/lib/store";
import { makeLabels } from "@/lib/labels";
import { isDateKey, isTimeValue, timeInputValue, zonedToEpoch } from "@/lib/time";
import type { AppData, LogEntry } from "@/lib/types";

export default function EntryModal({
  data,
  entry,
  defaultDate,
  onClose,
  notify,
}: {
  data: AppData;
  entry?: LogEntry;
  defaultDate: string;
  onClose: () => void;
  notify: Notify;
}) {
  const students = useMemo(
    () =>
      data.students
        .filter((s) => !s.archived || s.id === entry?.studentId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [data.students, entry?.studentId],
  );

  const L = makeLabels(data.settings.participantLabel);
  const [studentId, setStudentId] = useState(entry?.studentId ?? "");
  const [program, setProgram] = useState(entry?.program ?? "");
  const [date, setDate] = useState(entry?.dateKey ?? defaultDate);
  const [inTime, setInTime] = useState(entry ? timeInputValue(entry.signIn) : "09:00");
  const [outTime, setOutTime] = useState(entry?.signOut ? timeInputValue(entry.signOut) : "");
  const [error, setError] = useState<string | null>(null);

  const programs = useMemo(() => {
    const list = [...data.settings.programs];
    if (program && !list.includes(program)) list.unshift(program);
    return list;
  }, [data.settings.programs, program]);

  const save = () => {
    if (!studentId) return setError(`Please choose ${L.aOne}.`);
    if (!isDateKey(date)) return setError("Please choose a valid date.");
    if (!isTimeValue(inTime)) return setError("Please enter a sign-in time.");
    if (outTime && !isTimeValue(outTime)) return setError("Sign-out time is invalid.");
    const signIn = zonedToEpoch(date, inTime);
    const signOut = outTime ? zonedToEpoch(date, outTime) : null;
    const res = saveLogEntry({ id: entry?.id, studentId, program, signIn, signOut });
    if (!res.ok) return setError(res.error);
    notify(entry ? "Entry updated." : "Manual entry added.");
    onClose();
  };

  return (
    <Modal
      title={entry ? `Edit Entry — ${studentName(data, entry)}` : "Add Manual Entry"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} onClick={save}>
            Save Entry
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-5">
        <div className="col-span-2">
          <label className={label} htmlFor="entry-student">
            {L.One}
          </label>
          <select
            id="entry-student"
            className={input}
            value={studentId}
            disabled={!!entry}
            onChange={(e) => {
              setStudentId(e.target.value);
              const s = data.students.find((x) => x.id === e.target.value);
              if (s) setProgram(s.program);
            }}
          >
            <option value="">Choose {L.aOne}…</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2">
          <label className={label} htmlFor="entry-program">
            Program (for this entry)
          </label>
          <select id="entry-program" className={input} value={program} onChange={(e) => setProgram(e.target.value)}>
            <option value="">Choose a program…</option>
            {programs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2">
          <label className={label} htmlFor="entry-date">
            Date
          </label>
          <input id="entry-date" type="date" className={input} value={date} max={defaultDate} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="entry-in">
            Sign-In Time
          </label>
          <input id="entry-in" type="time" className={input} value={inTime} onChange={(e) => setInTime(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="entry-out">
            Sign-Out Time
          </label>
          <input id="entry-out" type="time" className={input} value={outTime} onChange={(e) => setOutTime(e.target.value)} />
        </div>
        <p className="col-span-2 text-base text-ink-500">
          Times are Mountain Time (America/Edmonton). Leave Sign-Out blank if the {L.one} is still on site.
        </p>
        {error && (
          <p className="col-span-2 rounded-xl bg-red-50 px-4 py-3 text-lg font-semibold text-red-800" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
