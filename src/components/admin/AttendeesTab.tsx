"use client";

import { useMemo, useState, type FormEvent } from "react";
import Modal from "../Modal";
import { btn, card, input, label } from "../ui";
import { labelsOf, type Notify } from "./shared";
import { addStudent, isPin, openEntryToday, updateStudent } from "@/lib/store";
import type { Labels } from "@/lib/labels";
import { formatKeyShort } from "@/lib/time";
import type { AppData, Student } from "@/lib/types";

type Filter = "active" | "archived" | "all";

function randomFreePin(data: AppData): string | null {
  const used = new Set(data.students.filter((s) => !s.archived).map((s) => s.pin));
  if (used.size >= 10000) return null;
  const weak = new Set(["0000", "1111", "1234", "4321", "2222", "9999", data.settings.adminPin]);
  for (let i = 0; i < 500; i++) {
    const p = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    if (!used.has(p) && !weak.has(p)) return p;
  }
  for (let n = 0; n < 10000; n++) {
    const p = String(n).padStart(4, "0");
    if (!used.has(p)) return p;
  }
  return null;
}

function PinField({ id, value, onChange, onAuto }: { id: string; value: string; onChange: (v: string) => void; onAuto?: () => void }) {
  return (
    <div className="flex gap-2">
      <input
        id={id}
        className={`${input} tracking-[0.4em]`}
        value={value}
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
        placeholder="••••"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
      />
      {onAuto && (
        <button type="button" className={btn.secondary} title="Pick an unused PIN" onClick={onAuto}>
          Auto
        </button>
      )}
    </div>
  );
}

function AddModal({ data, L, onClose, notify }: { data: AppData; L: Labels; onClose: () => void; notify: Notify }) {
  const programs = data.settings.programs;
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [program, setProgram] = useState(programs[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const clash = pin.length === 4 ? data.students.find((s) => !s.archived && s.pin === pin) : undefined;

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const res = addStudent({ fullName: name, pin, program });
    if (!res.ok) return setError(res.error);
    notify(`${name.trim()} added with PIN ${pin}.`);
    onClose();
  };

  return (
    <Modal
      title={`Add ${L.One}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} disabled={!name.trim() || !isPin(pin) || !!clash} onClick={() => submit()}>
            Add {L.One}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5" autoComplete="off">
        <div>
          <label className={label} htmlFor="add-name">
            Full Name
          </label>
          <input
            id="add-name"
            className={input}
            value={name}
            autoFocus
            placeholder="e.g. Jordan Smith"
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </div>
        <div>
          <label className={label} htmlFor="add-pin">
            4-Digit PIN
          </label>
          <PinField
            id="add-pin"
            value={pin}
            onChange={(v) => {
              setPin(v);
              setError(null);
            }}
            onAuto={() => {
              const p = randomFreePin(data);
              if (p) setPin(p);
              else setError("No free PINs left.");
            }}
          />
          {clash && <p className="mt-2 text-lg font-semibold text-red-700">PIN {pin} is already used by {clash.fullName}.</p>}
        </div>
        <div>
          <label className={label} htmlFor="add-program">
            Current Program
          </label>
          <select id="add-program" className={input} value={program} onChange={(e) => setProgram(e.target.value)}>
            {programs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-lg font-semibold text-red-800" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  );
}

function EditModal({ student, onClose, notify }: { student: Student; onClose: () => void; notify: Notify }) {
  const [name, setName] = useState(student.fullName);
  const [pin, setPin] = useState(student.pin);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const res = updateStudent(student.id, { fullName: name, pin });
    if (!res.ok) return setError(res.error);
    notify("Saved.");
    onClose();
  };

  return (
    <Modal
      title={`Edit — ${student.fullName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} onClick={save}>
            Save
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label className={label} htmlFor="edit-name">
            Full Name
          </label>
          <input id="edit-name" className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div>
          <label className={label} htmlFor="edit-pin">
            4-Digit PIN
          </label>
          <PinField id="edit-pin" value={pin} onChange={setPin} />
        </div>
        <p className="text-base text-ink-500">Past attendance stays linked to this record. Name changes appear on all reports.</p>
        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-lg font-semibold text-red-800" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

export default function AttendeesTab({ data, today, notify }: { data: AppData; today: string; notify: Notify }) {
  const L = labelsOf(data);
  const programs = data.settings.programs;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("active");
  const [showPins, setShowPins] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);

  const stats = useMemo(() => {
    const m = new Map<string, { last: string; visits: number }>();
    for (const l of data.logs) {
      const s = m.get(l.studentId) ?? { last: l.dateKey, visits: 0 };
      s.visits += 1;
      if (l.dateKey > s.last) s.last = l.dateKey;
      m.set(l.studentId, s);
    }
    return m;
  }, [data.logs]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.students
      .filter((s) => (filter === "all" ? true : filter === "archived" ? s.archived : !s.archived))
      .filter((s) => !q || s.fullName.toLowerCase().includes(q) || s.program.toLowerCase().includes(q) || s.pin === q)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [data.students, query, filter]);

  const activeCount = data.students.filter((s) => !s.archived).length;
  const archivedCount = data.students.length - activeCount;

  const changeProgram = (s: Student, p: string) => {
    const res = updateStudent(s.id, { program: p });
    if (res.ok) notify(`${s.fullName} → ${p} (past attendance keeps its original program)`);
    else notify(res.error, "error");
  };

  const toggleArchive = (s: Student) => {
    if (!s.archived) {
      if (openEntryToday(data, s.id, today)) {
        notify(`${s.fullName} is signed in right now. Sign them out first.`, "error");
        return;
      }
      if (
        !window.confirm(
          `Archive ${s.fullName}?\n\nArchiving is only for duplicate or mistaken entries. Returning ${L.many} should stay active so they can reuse their PIN. Their attendance history is kept.`,
        )
      )
        return;
    }
    const res = updateStudent(s.id, { archived: !s.archived });
    if (res.ok) notify(s.archived ? `${s.fullName} restored.` : `${s.fullName} archived.`);
    else notify(res.error, "error");
  };

  return (
    <div className="space-y-6">
      <section className={`${card} flex flex-wrap items-center gap-4`}>
        <div className="mr-auto">
          <h2 className="text-3xl font-bold text-ink-900">{L.Many}</h2>
          <p className="text-lg text-ink-600">
            {activeCount} active · everyone stays active so returning {L.many} can reuse their PIN.
          </p>
        </div>
        <button type="button" className={`${btn.primary} min-h-16 px-8 text-xl`} onClick={() => setAdding(true)}>
          + Add {L.One}
        </button>
      </section>

      <section className={`${card} p-0!`}>
        <div className="flex flex-wrap items-center gap-4 border-b border-ink-200 p-5">
          <div className="relative w-full min-w-0 flex-1 sm:w-auto sm:min-w-72">
            <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-ink-400" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              className={`${input} pl-12!`}
              placeholder={`Search ${L.many} by name, program or PIN…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={`Search ${L.many}`}
            />
          </div>
          <select className={`${input} w-full! sm:w-64!`} value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Filter">
            <option value="active">Active {L.many}</option>
            <option value="archived">Archived / hidden ({archivedCount})</option>
            <option value="all">All {L.many}</option>
          </select>
          <button type="button" className={btn.secondary} onClick={() => setShowPins((v) => !v)}>
            {showPins ? "Hide PINs" : "Show PINs"}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-lg">
            <thead className="bg-ink-50 text-base whitespace-nowrap text-ink-600">
              <tr>
                <th className="px-5 py-3 font-semibold">{L.One} Name</th>
                <th className="px-5 py-3 font-semibold">PIN</th>
                <th className="px-5 py-3 font-semibold">Update Program</th>
                <th className="px-5 py-3 font-semibold">Last Visit</th>
                <th className="px-5 py-3 text-right font-semibold">Visits</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-ink-500">
                    {data.students.length === 0 ? `No ${L.many} yet — tap “+ Add ${L.One}” to add the first one.` : `No ${L.many} match “${query}”.`}
                  </td>
                </tr>
              )}
              {list.map((s) => {
                const st = stats.get(s.id);
                const onSite = !!openEntryToday(data, s.id, today);
                const options = programs.includes(s.program) ? programs : [s.program, ...programs];
                return (
                  <tr key={s.id} className={s.archived ? "bg-ink-50 text-ink-500" : ""}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-ink-900">{s.fullName}</div>
                      <div className="flex gap-2 text-sm">
                        {onSite && <span className="font-semibold text-brand-700">● On site</span>}
                        {s.archived && <span className="font-semibold text-ink-500">Archived</span>}
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono tracking-widest tabular-nums">{showPins ? s.pin : "••••"}</td>
                    <td className="px-5 py-2">
                      <select
                        className={`${input} w-64!`}
                        value={s.program}
                        disabled={s.archived}
                        onChange={(e) => changeProgram(s, e.target.value)}
                        aria-label={`Program for ${s.fullName}`}
                      >
                        {options.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{st ? formatKeyShort(st.last) : "—"}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{st?.visits ?? 0}</td>
                    <td className="px-5 py-2">
                      <div className="flex justify-end gap-2">
                        <button type="button" className={btn.secondary} onClick={() => setEditing(s)}>
                          Edit
                        </button>
                        <button type="button" className={btn.ghost} onClick={() => toggleArchive(s)}>
                          {s.archived ? "Restore" : "Archive"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-ink-200 px-5 py-3 text-base text-ink-500">
          Changing a program only affects future sign-ins — past attendance keeps the program it was recorded under. Archive is only for duplicates or mistakes.
        </p>
      </section>

      {adding && <AddModal data={data} L={L} onClose={() => setAdding(false)} notify={notify} />}
      {editing && <EditModal student={editing} onClose={() => setEditing(null)} notify={notify} />}
    </div>
  );
}
