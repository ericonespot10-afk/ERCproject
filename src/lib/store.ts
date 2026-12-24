"use client";

import { useSyncExternalStore } from "react";
import { cleanLabel, makeLabels } from "./labels";
import { dateKey } from "./time";
import {
  type AppData,
  type LogEntry,
  type Settings,
  type Student,
  type ThemeId,
  BRAND_MAX_LENGTH,
  DEFAULT_ADMIN_PIN,
  DEFAULT_LABEL,
  DEFAULT_PROGRAMS,
  THEME_IDS,
} from "./types";

/* ------------------------------------------------------------------ */
/* Storage keys                                                        */
/* ------------------------------------------------------------------ */

const KEYS = {
  students: "erc.students.v1",
  logs: "erc.logs.v1",
  settings: "erc.settings.v1",
  background: "erc.background.v1",
} as const;

/** Repeat taps by the same person within this window are treated as accidental. */
export const DOUBLE_TAP_WINDOW_MS = 2 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* Validation (never trust what is in localStorage or a backup file)   */
/* ------------------------------------------------------------------ */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isPin = (v: unknown): v is string => isStr(v) && /^\d{4}$/.test(v);
export const isEmail = (v: string) => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(v);
const isTheme = (v: unknown): v is ThemeId => isStr(v) && (THEME_IDS as readonly string[]).includes(v);
const isBackground = (v: unknown): v is string => isStr(v) && /^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length < 3_000_000;

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseStudent(v: unknown): Student | null {
  if (!isObj(v)) return null;
  if (!isStr(v.id) || !v.id || !isStr(v.fullName) || !v.fullName.trim() || !isPin(v.pin)) return null;
  const now = Date.now();
  return {
    id: v.id,
    fullName: v.fullName.trim().slice(0, 120),
    pin: v.pin,
    program: isStr(v.program) && v.program.trim() ? v.program.trim() : "General / Drop-In",
    archived: v.archived === true,
    createdAt: isNum(v.createdAt) ? v.createdAt : now,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : now,
  };
}

function parseLog(v: unknown): LogEntry | null {
  if (!isObj(v)) return null;
  if (!isStr(v.id) || !v.id || !isStr(v.studentId) || !isNum(v.signIn)) return null;
  const signOut = isNum(v.signOut) && v.signOut >= v.signIn ? v.signOut : null;
  return {
    id: v.id,
    studentId: v.studentId,
    studentName: isStr(v.studentName) ? v.studentName : "Unknown",
    program: isStr(v.program) && v.program ? v.program : "General / Drop-In",
    dateKey: dateKey(v.signIn),
    signIn: v.signIn,
    signOut,
    manual: v.manual === true,
    autoSignOut: signOut !== null && v.autoSignOut === true ? true : undefined,
    editedAt: isNum(v.editedAt) ? v.editedAt : undefined,
  };
}

/** Trimmed, single-line, length-capped branding text. Blank means "use the default". */
function cleanBrand(v: unknown): string {
  return isStr(v) ? v.replace(/\s+/g, " ").trim().slice(0, BRAND_MAX_LENGTH) : "";
}

function parseSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const programs = Array.isArray(s.programs)
    ? Array.from(new Set(s.programs.filter(isStr).map((p) => p.trim()).filter(Boolean)))
    : [];
  return {
    adminPin: isPin(s.adminPin) ? s.adminPin : DEFAULT_ADMIN_PIN,
    lastBackupAt: isNum(s.lastBackupAt) ? s.lastBackupAt : null,
    programs: programs.length ? programs : [...DEFAULT_PROGRAMS],
    participantLabel: isStr(s.participantLabel) ? cleanLabel(s.participantLabel) : DEFAULT_LABEL,
    theme: isTheme(s.theme) ? s.theme : "emerald",
    soundOn: s.soundOn !== false,
    holidayFlair: s.holidayFlair !== false,
    kioskTitle: cleanBrand(s.kioskTitle),
    orgName: cleanBrand(s.orgName),
    recipientEmail: isStr(s.recipientEmail) && isEmail(s.recipientEmail.trim()) ? s.recipientEmail.trim() : "",
  };
}

function parseList<T extends { id: string }>(v: unknown, parse: (x: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  const seen = new Set<string>();
  for (const item of v) {
    const parsed = parse(item);
    if (parsed && !seen.has(parsed.id)) {
      seen.add(parsed.id);
      out.push(parsed);
    }
  }
  return out;
}

function safeRead(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function load(): AppData {
  const bg = safeRead(KEYS.background);
  return {
    students: parseList(safeRead(KEYS.students), parseStudent),
    logs: parseList(safeRead(KEYS.logs), parseLog).sort((a, b) => a.signIn - b.signIn),
    settings: parseSettings(safeRead(KEYS.settings)),
    background: isBackground(bg) ? bg : null,
  };
}

/* ------------------------------------------------------------------ */
/* External store                                                      */
/* ------------------------------------------------------------------ */

let state: AppData | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function getSnapshot(): AppData {
  if (!state) state = load();
  return state;
}

const getServerSnapshot = (): AppData | null => null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep multiple tabs / windows on the same device in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith("erc.")) {
      state = load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Returns null during server rendering / before hydration, then the device data. */
export function useAppData(): AppData | null {
  return useSyncExternalStore<AppData | null>(subscribe, getSnapshot, getServerSnapshot);
}

export class StorageError extends Error {}

/** Persists only the parts that changed (so the background image isn't rewritten on every sign-in). */
function commit(next: AppData) {
  const prev = state;
  try {
    const ls = window.localStorage;
    if (!prev || prev.students !== next.students) ls.setItem(KEYS.students, JSON.stringify(next.students));
    if (!prev || prev.logs !== next.logs) ls.setItem(KEYS.logs, JSON.stringify(next.logs));
    if (!prev || prev.settings !== next.settings) ls.setItem(KEYS.settings, JSON.stringify(next.settings));
    if (!prev || prev.background !== next.background) {
      if (next.background) ls.setItem(KEYS.background, JSON.stringify(next.background));
      else ls.removeItem(KEYS.background);
    }
  } catch {
    // Roll back to what is actually on disk so the UI never shows unsaved data.
    state = load();
    emit();
    throw new StorageError(
      "Could not save to this device's storage (it may be full). Download a backup, then clear old logs or remove the background image.",
    );
  }
  state = next;
  emit();
}

const current = () => getSnapshot();
const L = () => makeLabels(current().settings.participantLabel);

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

export function findActiveByPin(data: AppData, pin: string): Student | undefined {
  return data.students.find((s) => !s.archived && s.pin === pin);
}

/** The open entry from *today* (Edmonton) for an attendee, if they are currently signed in. */
export function openEntryToday(data: AppData, studentId: string, today: string) {
  for (let i = data.logs.length - 1; i >= 0; i--) {
    const l = data.logs[i];
    if (l.studentId === studentId && l.signOut === null && l.dateKey === today) return l;
  }
  return undefined;
}

/** The attendee's most recent kiosk action, if it happened within the double-tap window. */
export function recentAction(data: AppData, studentId: string, now: number): { kind: "in" | "out"; at: number } | null {
  let latest: { kind: "in" | "out"; at: number } | null = null;
  for (const l of data.logs) {
    if (l.studentId !== studentId) continue;
    if (!latest || l.signIn > latest.at) latest = { kind: "in", at: l.signIn };
    if (l.signOut !== null && l.signOut >= latest.at) latest = { kind: "out", at: l.signOut };
  }
  if (!latest || now - latest.at > DOUBLE_TAP_WINDOW_MS || latest.at > now + 1000) return null;
  return latest;
}

export function studentName(data: AppData, log: LogEntry): string {
  return data.students.find((s) => s.id === log.studentId)?.fullName ?? log.studentName;
}

/* ------------------------------------------------------------------ */
/* Kiosk actions                                                       */
/* ------------------------------------------------------------------ */

export function signIn(studentId: string): LogEntry {
  const data = current();
  const student = data.students.find((s) => s.id === studentId);
  if (!student) throw new Error(`${L().One} record not found.`);
  const now = Date.now();
  const today = dateKey(now);
  const existing = openEntryToday(data, studentId, today);
  if (existing) return existing;
  const entry: LogEntry = {
    id: newId(),
    studentId,
    studentName: student.fullName,
    program: student.program,
    dateKey: today,
    signIn: now,
    signOut: null,
    manual: false,
  };
  commit({ ...data, logs: [...data.logs, entry] });
  return entry;
}

export function signOut(studentId: string): LogEntry {
  const data = current();
  const now = Date.now();
  const open = openEntryToday(data, studentId, dateKey(now));
  if (!open) throw new Error("No open sign-in found for today.");
  const updated: LogEntry = { ...open, signOut: now };
  commit({ ...data, logs: data.logs.map((l) => (l.id === open.id ? updated : l)) });
  return updated;
}

/* ------------------------------------------------------------------ */
/* Admin: attendees                                                    */
/* ------------------------------------------------------------------ */

export type Result = { ok: true } | { ok: false; error: string };

function pinConflict(data: AppData, pin: string, exceptId?: string): Student | undefined {
  return data.students.find((s) => !s.archived && s.pin === pin && s.id !== exceptId);
}

export function addStudent(input: { fullName: string; pin: string; program: string }): Result {
  const data = current();
  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  if (!fullName) return { ok: false, error: `Please enter the ${L().one}'s full name.` };
  if (!isPin(input.pin)) return { ok: false, error: "PIN must be exactly 4 digits." };
  const clash = pinConflict(data, input.pin);
  if (clash) return { ok: false, error: `PIN ${input.pin} is already used by ${clash.fullName}.` };
  if (!input.program) return { ok: false, error: "Please choose a program." };
  const now = Date.now();
  const student: Student = {
    id: newId(),
    fullName,
    pin: input.pin,
    program: input.program,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  commit({ ...data, students: [...data.students, student] });
  return { ok: true };
}

export function updateStudent(
  id: string,
  patch: Partial<Pick<Student, "fullName" | "pin" | "program" | "archived">>,
): Result {
  const data = current();
  const s = data.students.find((x) => x.id === id);
  if (!s) return { ok: false, error: `${L().One} not found.` };
  const next: Student = { ...s, ...patch, updatedAt: Date.now() };
  next.fullName = next.fullName.trim().replace(/\s+/g, " ");
  if (!next.fullName) return { ok: false, error: "Name cannot be empty." };
  if (!isPin(next.pin)) return { ok: false, error: "PIN must be exactly 4 digits." };
  if (!next.archived) {
    const clash = pinConflict(data, next.pin, id);
    if (clash) {
      return { ok: false, error: `PIN ${next.pin} is already used by ${clash.fullName}. Choose a different PIN first.` };
    }
  }
  commit({ ...data, students: data.students.map((x) => (x.id === id ? next : x)) });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Admin: log entries                                                  */
/* ------------------------------------------------------------------ */

export function saveLogEntry(input: {
  id?: string;
  studentId: string;
  program: string;
  signIn: number;
  signOut: number | null;
}): Result {
  const data = current();
  const student = data.students.find((s) => s.id === input.studentId);
  if (!student) return { ok: false, error: `Please choose ${L().aOne}.` };
  if (!input.program) return { ok: false, error: "Please choose a program." };
  if (!Number.isFinite(input.signIn)) return { ok: false, error: "Sign-in time is invalid." };
  if (input.signOut !== null && input.signOut < input.signIn) {
    return { ok: false, error: "Sign-out time must be after the sign-in time." };
  }
  const now = Date.now();
  if (input.signIn > now + 60_000) return { ok: false, error: "Sign-in time cannot be in the future." };
  const key = dateKey(input.signIn);
  if (input.signOut === null) {
    const clash = data.logs.find(
      (l) => l.studentId === student.id && l.signOut === null && l.dateKey === key && l.id !== input.id,
    );
    if (clash) return { ok: false, error: `${student.fullName} already has an open entry on that day.` };
  }
  const base = {
    studentId: student.id,
    studentName: student.fullName,
    program: input.program,
    signIn: input.signIn,
    signOut: input.signOut,
    dateKey: key,
    manual: true,
    autoSignOut: undefined, // a staff-corrected time is no longer an automatic one
    editedAt: now,
  };
  if (input.id) {
    const existing = data.logs.find((l) => l.id === input.id);
    if (!existing) return { ok: false, error: "Entry not found." };
    const updated: LogEntry = { ...existing, ...base };
    const logs = data.logs.map((l) => (l.id === input.id ? updated : l)).sort((a, b) => a.signIn - b.signIn);
    commit({ ...data, logs });
  } else {
    const entry: LogEntry = { id: newId(), ...base };
    commit({ ...data, logs: [...data.logs, entry].sort((a, b) => a.signIn - b.signIn) });
  }
  return { ok: true };
}

export function closeEntry(logId: string, at: number = Date.now()): Result {
  const data = current();
  const log = data.logs.find((l) => l.id === logId);
  if (!log) return { ok: false, error: "Entry not found." };
  if (at < log.signIn) return { ok: false, error: "Sign-out time must be after the sign-in time." };
  commit({
    ...data,
    logs: data.logs.map((l) => (l.id === logId ? { ...l, signOut: at, manual: true, editedAt: Date.now() } : l)),
  });
  return { ok: true };
}

/** Closing time: signs out everyone still open *today*, tagged as Auto Sign-Out. Returns the count. */
export function signOutAllToday(): number {
  const data = current();
  const now = Date.now();
  const today = dateKey(now);
  let n = 0;
  const logs = data.logs.map((l) => {
    if (l.signOut !== null || l.dateKey !== today) return l;
    n++;
    return { ...l, signOut: Math.max(now, l.signIn), autoSignOut: true, editedAt: now };
  });
  if (n) commit({ ...data, logs });
  return n;
}

export function deleteEntry(logId: string) {
  const data = current();
  commit({ ...data, logs: data.logs.filter((l) => l.id !== logId) });
}

/** Removes log entries dated before `cutoffKey`. Attendees and PINs are never touched. */
export function clearLogsBefore(cutoffKey: string): number {
  const data = current();
  const keep = data.logs.filter((l) => l.dateKey >= cutoffKey);
  const removed = data.logs.length - keep.length;
  commit({ ...data, logs: keep });
  return removed;
}

/* ------------------------------------------------------------------ */
/* Admin: settings                                                     */
/* ------------------------------------------------------------------ */

export function setAdminPin(pin: string): Result {
  if (!isPin(pin)) return { ok: false, error: "Admin PIN must be exactly 4 digits." };
  const data = current();
  commit({ ...data, settings: { ...data.settings, adminPin: pin } });
  return { ok: true };
}

export function updateSettings(
  patch: Partial<Pick<Settings, "participantLabel" | "theme" | "soundOn" | "holidayFlair" | "kioskTitle" | "orgName" | "recipientEmail">>,
): Result {
  const data = current();
  const next: Settings = { ...data.settings };
  if (patch.participantLabel !== undefined) next.participantLabel = cleanLabel(patch.participantLabel);
  if (patch.theme !== undefined) {
    if (!isTheme(patch.theme)) return { ok: false, error: "Unknown color scheme." };
    next.theme = patch.theme;
  }
  if (patch.soundOn !== undefined) next.soundOn = patch.soundOn;
  if (patch.holidayFlair !== undefined) next.holidayFlair = patch.holidayFlair;
  if (patch.kioskTitle !== undefined) next.kioskTitle = cleanBrand(patch.kioskTitle);
  if (patch.orgName !== undefined) next.orgName = cleanBrand(patch.orgName);
  if (patch.recipientEmail !== undefined) {
    const e = patch.recipientEmail.trim();
    if (e && !isEmail(e)) return { ok: false, error: "That doesn't look like a valid email address." };
    next.recipientEmail = e;
  }
  commit({ ...data, settings: next });
  return { ok: true };
}

export function setBackground(dataUrl: string | null): Result {
  if (dataUrl !== null && !isBackground(dataUrl)) return { ok: false, error: "That image could not be used." };
  const data = current();
  try {
    commit({ ...data, background: dataUrl });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the image." };
  }
  return { ok: true };
}

export function addProgram(name: string): Result {
  const data = current();
  const p = name.trim().replace(/\s+/g, " ");
  if (!p) return { ok: false, error: "Program name cannot be empty." };
  if (data.settings.programs.some((x) => x.toLowerCase() === p.toLowerCase())) {
    return { ok: false, error: "That program already exists." };
  }
  commit({ ...data, settings: { ...data.settings, programs: [...data.settings.programs, p] } });
  return { ok: true };
}

export function removeProgram(name: string): Result {
  const data = current();
  if (data.settings.programs.length <= 1) return { ok: false, error: "Keep at least one program." };
  const inUse = data.students.filter((s) => !s.archived && s.program === name).length;
  if (inUse) {
    return { ok: false, error: `${inUse} active ${inUse === 1 ? L().one : L().many} in "${name}". Move them to another program first.` };
  }
  commit({ ...data, settings: { ...data.settings, programs: data.settings.programs.filter((p) => p !== name) } });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Backup & restore                                                    */
/* ------------------------------------------------------------------ */

export const BACKUP_APP_ID = "erc-attendance-kiosk";

export function buildBackup(): string {
  const data = current();
  const { programs, participantLabel, theme, soundOn, holidayFlair, kioskTitle, orgName, recipientEmail } = data.settings;
  return JSON.stringify(
    {
      app: BACKUP_APP_ID,
      version: 2,
      exportedAt: new Date().toISOString(),
      students: data.students,
      logs: data.logs,
      settings: { programs, participantLabel, theme, soundOn, holidayFlair, kioskTitle, orgName, recipientEmail },
      background: data.background,
    },
    null,
    2,
  );
}

export function markBackedUp() {
  const data = current();
  commit({ ...data, settings: { ...data.settings, lastBackupAt: Date.now() } });
}

export interface ParsedBackup {
  students: Student[];
  logs: LogEntry[];
  /** Only the settings the file actually contains (older backups have no appearance settings). */
  settings: Partial<Omit<Settings, "adminPin" | "lastBackupAt">> & { programs: string[] };
  /** undefined = the backup has no background info, so the current one is kept. */
  background: string | null | undefined;
  exportedAt: string | null;
  skipped: number;
}

export function parseBackup(text: string): { ok: true; backup: ParsedBackup } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (!isObj(raw) || !Array.isArray(raw.students) || !Array.isArray(raw.logs)) {
    return { ok: false, error: "This file does not look like an ERC attendance backup." };
  }
  const students = parseList(raw.students, parseStudent);
  const logs = parseList(raw.logs, parseLog).sort((a, b) => a.signIn - b.signIn);
  const parsed = parseSettings(raw.settings);
  // Make sure every program an attendee is in remains selectable.
  for (const s of students) if (!parsed.programs.includes(s.program)) parsed.programs.push(s.program);
  const rawSettings = isObj(raw.settings) ? raw.settings : {};
  const has = (k: string) => k in rawSettings;
  const skipped = raw.students.length - students.length + (raw.logs.length - logs.length);
  return {
    ok: true,
    backup: {
      students,
      logs,
      settings: {
        programs: parsed.programs,
        ...(has("participantLabel") && { participantLabel: parsed.participantLabel }),
        ...(has("theme") && { theme: parsed.theme }),
        ...(has("soundOn") && { soundOn: parsed.soundOn }),
        ...(has("holidayFlair") && { holidayFlair: parsed.holidayFlair }),
        ...(has("kioskTitle") && { kioskTitle: parsed.kioskTitle }),
        ...(has("orgName") && { orgName: parsed.orgName }),
        ...(has("recipientEmail") && { recipientEmail: parsed.recipientEmail }),
      },
      background: "background" in raw ? (isBackground(raw.background) ? raw.background : null) : undefined,
      exportedAt: isStr(raw.exportedAt) ? raw.exportedAt : null,
      skipped,
    },
  };
}

/** Replaces all attendees, logs and appearance with the backup. The current Admin PIN is kept. */
export function restoreBackup(b: ParsedBackup) {
  const data = current();
  commit({
    students: b.students,
    logs: b.logs,
    settings: { ...data.settings, ...b.settings },
    background: b.background === undefined ? data.background : b.background,
  });
}
