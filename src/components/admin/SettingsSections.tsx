"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Modal from "../Modal";
import { btn, card, input, label } from "../ui";
import { labelsOf, type Notify } from "./shared";
import { playChime } from "@/lib/chime";
import { compressBackground } from "@/lib/image";
import { cleanLabel, LABEL_PRESETS, makeLabels } from "@/lib/labels";
import { downloadFile } from "@/lib/reports";
import {
  addProgram,
  buildBackup,
  clearLogsBefore,
  isEmail,
  isPin,
  markBackedUp,
  parseBackup,
  removeProgram,
  restoreBackup,
  setAdminPin,
  setBackground,
  StorageError,
  updateSettings,
  type ParsedBackup,
} from "@/lib/store";
import { THEMES } from "@/lib/themes";
import { fileStamp, formatDateTime, formatKeyShort, isDateKey } from "@/lib/time";
import { BRAND_MAX_LENGTH, brandOf, DEFAULT_KIOSK_TITLE, DEFAULT_ORG_NAME, type AppData } from "@/lib/types";

const sec = `${card} scroll-mt-56`;
const h2 = "text-2xl font-bold text-ink-900";
const help = "mt-1 text-lg text-ink-600";

function storageUsageKb(data: AppData): number {
  return Math.round(
    (JSON.stringify(data.students).length + JSON.stringify(data.logs).length + (data.background?.length ?? 0)) / 1024,
  );
}

export default function SettingsSections({ data, today, notify }: { data: AppData; today: string; notify: Notify }) {
  const L = labelsOf(data);
  const s = data.settings;

  /* --- recipient email --- */
  const [email, setEmail] = useState(s.recipientEmail);
  const emailDirty = email.trim() !== s.recipientEmail;
  const saveEmail = () => {
    const r = updateSettings({ recipientEmail: email });
    if (r.ok) notify(email.trim() ? `Reports will be addressed to ${email.trim()}.` : "Saved recipient email cleared.");
    else notify(r.error, "error");
  };

  /* --- branding (kiosk title + organization) --- */
  const [kioskTitle, setKioskTitle] = useState(brandOf(s).title);
  const [orgName, setOrgName] = useState(brandOf(s).org);
  const brandDirty = kioskTitle.trim() !== brandOf(s).title || orgName.trim() !== brandOf(s).org;
  const saveBrand = () => {
    // Saving the default text (or a blank box) stores "", so the default keeps applying.
    const t = kioskTitle.trim() === DEFAULT_KIOSK_TITLE ? "" : kioskTitle;
    const o = orgName.trim() === DEFAULT_ORG_NAME ? "" : orgName;
    const r = updateSettings({ kioskTitle: t, orgName: o });
    if (!r.ok) return notify(r.error, "error");
    const b = brandOf({ kioskTitle: t, orgName: o });
    setKioskTitle(b.title);
    setOrgName(b.org);
    notify(`Header updated: “${b.title}” · ${b.org}`);
  };
  const resetBrand = () => {
    updateSettings({ kioskTitle: "", orgName: "" });
    setKioskTitle(DEFAULT_KIOSK_TITLE);
    setOrgName(DEFAULT_ORG_NAME);
    notify("Header reset to the default title and organization.");
  };

  /* --- label --- */
  const [customLabel, setCustomLabel] = useState(LABEL_PRESETS.includes(s.participantLabel) ? "" : s.participantLabel);
  const setLabel = (v: string) => {
    const r = updateSettings({ participantLabel: v });
    if (r.ok) notify(`Wording updated to “${cleanLabel(v)}” everywhere.`);
  };
  const preview = makeLabels(customLabel || s.participantLabel);

  /* --- background --- */
  const bgRef = useRef<HTMLInputElement>(null);
  const [bgBusy, setBgBusy] = useState(false);
  const onBackground = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBgBusy(true);
    try {
      const url = await compressBackground(file);
      const r = setBackground(url);
      if (r.ok) notify(`Kiosk background set (${Math.round(url.length / 1024)} KB after compression).`);
      else notify(r.error, "error");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not use that image.", "error");
    } finally {
      setBgBusy(false);
    }
  };

  /* --- backup / restore --- */
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const downloadBackup = () => {
    downloadFile(`ERC-Attendance-Backup-${fileStamp(Date.now())}.json`, buildBackup(), "application/json");
    try {
      markBackedUp();
      notify("Full backup downloaded. Keep it somewhere safe (USB drive or staff email).");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Backup downloaded, but the backup date could not be saved.", "error");
    }
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) return notify("That file is too large to be an attendance backup.", "error");
    const res = parseBackup(await file.text());
    if (!res.ok) return notify(res.error, "error");
    setPending(res.backup);
  };
  const doRestore = () => {
    if (!pending) return;
    try {
      restoreBackup(pending);
      notify(`Restored ${pending.students.length} ${L.many} and ${pending.logs.length} log entries.`);
    } catch (e) {
      notify(e instanceof StorageError ? e.message : "Restore failed.", "error");
    }
    setPending(null);
  };

  /* --- clear logs --- */
  const [cutoff, setCutoff] = useState(today);
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0);
  const [wipeText, setWipeText] = useState("");
  const cutoffValid = isDateKey(cutoff) && cutoff <= today;
  const toRemove = cutoffValid ? data.logs.filter((l) => l.dateKey < cutoff).length : 0;
  const closeWipe = () => {
    setWipeStep(0);
    setWipeText("");
  };
  const doWipe = () => {
    if (wipeText.trim() !== "WIPE") return;
    try {
      const n = clearLogsBefore(cutoff);
      notify(`Cleared ${n} log entries. All ${data.students.length} ${L.many} and PINs were kept.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not clear logs.", "error");
    }
    closeWipe();
  };

  /* --- admin PIN --- */
  const [curPin, setCurPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newPin2, setNewPin2] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const changePin = () => {
    if (curPin !== s.adminPin) return setPinError("Current Admin PIN is incorrect.");
    if (!isPin(newPin)) return setPinError("New PIN must be exactly 4 digits.");
    if (newPin !== newPin2) return setPinError("New PINs do not match.");
    const res = setAdminPin(newPin);
    if (!res.ok) return setPinError(res.error);
    setCurPin("");
    setNewPin("");
    setNewPin2("");
    setPinError(null);
    notify("Admin PIN changed.");
  };
  const pinInput = (id: string, value: string, set: (v: string) => void, text: string) => (
    <div>
      <label className={label} htmlFor={id}>
        {text}
      </label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        className={`${input} tracking-[0.4em]`}
        value={value}
        onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 4))}
      />
    </div>
  );

  /* --- programs --- */
  const [newProgram, setNewProgram] = useState("");

  const lastBackup = s.lastBackupAt ? formatDateTime(s.lastBackupAt) : "Never";

  return (
    <>
      <h2 className="pt-4 text-3xl font-bold text-ink-900">Settings</h2>

      {/* Report recipient */}
      <section id="sec-email" className={sec}>
        <h2 className={h2}>Report Recipient Email</h2>
        <p className={help}>“Send Daily Report” and “Send Period Report” will address the email here automatically.</p>
        <form
          className="mt-4 flex max-w-2xl flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            saveEmail();
          }}
        >
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            className={input}
            placeholder="supervisor@example.org"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Report recipient email"
          />
          <button type="submit" className={btn.primary} disabled={!emailDirty || (!!email.trim() && !isEmail(email.trim()))}>
            Save
          </button>
        </form>
        {email.trim() && !isEmail(email.trim()) && <p className="mt-2 text-base text-red-700">Enter a full address like name@example.org.</p>}
        {s.recipientEmail && !emailDirty && <p className="mt-2 text-base text-brand-700">✓ Saved: {s.recipientEmail}</p>}
      </section>

      {/* Appearance */}
      <section id="sec-appearance" className={sec}>
        <h2 className={h2}>Appearance</h2>

        <h3 className="mt-4 text-xl font-bold text-ink-900">Header Branding</h3>
        <p className="text-base text-ink-600">
          Shown in the kiosk header, on printed sheets and in report emails. Leave a box blank to use the default.
        </p>
        <form
          className="mt-3 grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            saveBrand();
          }}
        >
          <div>
            <label className={label} htmlFor="kiosk-title">
              Kiosk Title
            </label>
            <input
              id="kiosk-title"
              className={input}
              maxLength={BRAND_MAX_LENGTH}
              placeholder={DEFAULT_KIOSK_TITLE}
              value={kioskTitle}
              onChange={(e) => setKioskTitle(e.target.value)}
            />
          </div>
          <div>
            <label className={label} htmlFor="org-name">
              Organization / Subtitle
            </label>
            <input
              id="org-name"
              className={input}
              maxLength={BRAND_MAX_LENGTH}
              placeholder={DEFAULT_ORG_NAME}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-3 md:col-span-2">
            <button type="submit" className={btn.primary} disabled={!brandDirty}>
              Save Header
            </button>
            <button type="button" className={btn.secondary} disabled={!s.kioskTitle && !s.orgName} onClick={resetBrand}>
              Reset to Default
            </button>
          </div>
        </form>

        <h3 className="mt-6 border-t border-ink-200 pt-5 text-xl font-bold text-ink-900">Color Scheme</h3>
        <p className="text-base text-ink-600">Color scheme for the kiosk and dashboard. Printed sheets always stay black on white.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" role="radiogroup" aria-label="Color scheme">
          {THEMES.map((t) => {
            const active = s.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  updateSettings({ theme: t.id });
                  notify(`Color scheme: ${t.name}`);
                }}
                className={`overflow-hidden rounded-2xl text-left ring-2 transition active:scale-[0.98] ${
                  active ? "ring-4 ring-brand-600" : "ring-ink-200 hover:ring-ink-400"
                }`}
              >
                <div className="h-24" style={{ background: t.page }}>
                  <div className="flex h-9 items-center gap-2 px-3" style={{ background: t.header, borderBottom: `4px solid ${t.accent}` }}>
                    <span className="h-3 w-16 rounded-full" style={{ background: t.header === "#ffffff" || t.header === "#f3ebdf" ? "#1e293b" : "#ffffff", opacity: 0.7 }} />
                  </div>
                  <div className="flex gap-2 p-3">
                    <span className="h-8 flex-1 rounded-lg" style={{ background: t.brand }} />
                    <span className="h-8 w-8 rounded-lg" style={{ background: t.accent }} />
                  </div>
                </div>
                <div className="bg-surface px-3 py-2">
                  <div className="flex items-center gap-2 text-lg font-bold text-ink-900">
                    {active && <span aria-hidden>✓</span>}
                    {t.name}
                  </div>
                  <div className="text-sm text-ink-500">{t.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-5 border-t border-ink-200 pt-5">
          <div
            className="flex h-28 w-48 items-center justify-center overflow-hidden rounded-xl bg-ink-100 bg-cover bg-center text-sm text-ink-500 ring-1 ring-ink-200"
            style={data.background ? { backgroundImage: `url(${data.background})` } : undefined}
            aria-label={data.background ? "Current kiosk background" : "Default background"}
          >
            {!data.background && "Default background"}
          </div>
          <div className="min-w-64 flex-1">
            <h3 className="text-xl font-bold text-ink-900">Kiosk Background Image</h3>
            <p className="text-base text-ink-600">
              Photos are automatically resized (max 1600px wide) and compressed so they stay small. Text always sits on a frosted card so it
              stays readable.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <input ref={bgRef} type="file" accept="image/*" className="hidden" onChange={onBackground} />
              <button type="button" className={btn.primary} disabled={bgBusy} onClick={() => bgRef.current?.click()}>
                {bgBusy ? "Processing…" : "Set Kiosk Background Image"}
              </button>
              <button
                type="button"
                className={btn.secondary}
                disabled={!data.background}
                onClick={() => {
                  setBackground(null);
                  notify("Kiosk background reset to default.");
                }}
              >
                Reset to Default Background
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Label + sound */}
      <div id="sec-wording" className="grid scroll-mt-56 grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className={h2}>Participant Label</h2>
          <p className={help}>
            The word used everywhere — tabs, tables, print sheets and CSVs. Currently: <strong>{L.One}</strong> / <strong>{L.Many}</strong>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3" role="radiogroup" aria-label="Participant label presets">
            {LABEL_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={s.participantLabel === p}
                className={s.participantLabel === p ? btn.primary : btn.secondary}
                onClick={() => {
                  setCustomLabel("");
                  setLabel(p);
                }}
              >
                {p}
              </button>
            ))}
          </div>
          <form
            className="mt-4 flex gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (customLabel.trim()) setLabel(customLabel);
            }}
          >
            <input
              className={input}
              placeholder="Custom, e.g. Client"
              maxLength={30}
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              aria-label="Custom participant label"
            />
            <button type="submit" className={btn.secondary} disabled={!customLabel.trim() || cleanLabel(customLabel) === s.participantLabel}>
              Use
            </button>
          </form>
          {customLabel.trim() && (
            <p className="mt-2 text-base text-ink-500">
              Preview: “{preview.One} Name”, “Total {preview.Many}”, “+ Add {preview.One}”
            </p>
          )}
        </section>

        <section className={card}>
          <h2 className={h2}>Sound Chime</h2>
          <p className={help}>A soft chime plays when someone signs in or out. Works offline.</p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              role="switch"
              aria-checked={s.soundOn}
              aria-label="Sound chime"
              onClick={() => {
                updateSettings({ soundOn: !s.soundOn });
                if (!s.soundOn) playChime("in");
                notify(s.soundOn ? "Sound off." : "Sound on.");
              }}
              className={`relative h-14 w-28 shrink-0 rounded-full transition ${s.soundOn ? "bg-brand-600" : "bg-ink-300"}`}
            >
              <span className={`absolute top-1.5 left-1.5 h-11 w-11 rounded-full bg-white shadow transition-transform ${s.soundOn ? "translate-x-14" : ""}`} />
            </button>
            <span className="text-2xl font-bold text-ink-900">{s.soundOn ? "Sound On" : "Sound Off"}</span>
            <button type="button" className={`${btn.secondary} ml-auto`} onClick={() => playChime("in")}>
              ▶ Test Chime
            </button>
          </div>
        </section>

        <section className={`${card} lg:col-span-2`}>
          <h2 className={h2}>Seasonal Flair</h2>
          <p className={help}>
            A gentle, date-based touch on the kiosk with a matching greeting: snow for the holidays (Dec 1 – Jan 5), drifting petals in spring
            (Mar 20 – Jun 20), soft sparkles in summer (Jun 21 – Sep 21) and falling leaves in fall (Sep 22 – Nov 30). Nothing shows Jan 6 – Mar
            19. It never covers a custom background image and never appears on printed sheets.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              role="switch"
              aria-checked={s.holidayFlair}
              aria-label="Seasonal flair"
              onClick={() => {
                updateSettings({ holidayFlair: !s.holidayFlair });
                notify(s.holidayFlair ? "Seasonal flair off." : "Seasonal flair on.");
              }}
              className={`relative h-14 w-28 shrink-0 rounded-full transition ${s.holidayFlair ? "bg-brand-600" : "bg-ink-300"}`}
            >
              <span
                className={`absolute top-1.5 left-1.5 h-11 w-11 rounded-full bg-white shadow transition-transform ${s.holidayFlair ? "translate-x-14" : ""}`}
              />
            </button>
            <span className="text-2xl font-bold text-ink-900">{s.holidayFlair ? "On" : "Off"}</span>
            {s.holidayFlair && data.background && (
              <span className="text-base text-ink-500">Hidden while a custom background image is set.</span>
            )}
          </div>
        </section>
      </div>

      {/* Admin PIN */}
      <section id="sec-pin" className={sec}>
        <h2 className={h2}>Change Admin PIN</h2>
        <div className="mt-4 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
          {pinInput("cur-pin", curPin, setCurPin, "Current PIN")}
          {pinInput("new-pin1", newPin, setNewPin, "New PIN")}
          {pinInput("new-pin2", newPin2, setNewPin2, "Confirm New PIN")}
        </div>
        {pinError && (
          <p className="mt-3 text-lg font-semibold text-red-700" role="alert">
            {pinError}
          </p>
        )}
        <button type="button" className={`${btn.primary} mt-4`} onClick={changePin}>
          Update Admin PIN
        </button>
        {s.adminPin === "1234" && <p className="mt-3 text-base text-amber-800">You are still using the default Admin PIN (1234). Please change it.</p>}
      </section>

      {/* Backup / restore */}
      <div id="sec-backup" className="grid scroll-mt-56 grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className={h2}>Full JSON Backup</h2>
          <p className={help}>
            All attendance is saved <strong>only on this tablet</strong>. Download a backup at least every 60 days and store it somewhere safe.
          </p>
          <p className="mt-3 text-base text-ink-500">
            Last backup: <strong>{lastBackup}</strong> · {data.students.length} {L.many} · {data.logs.length} log entries · ~{storageUsageKb(data)} KB
          </p>
          <button type="button" className={`${btn.primary} mt-4`} onClick={downloadBackup}>
            Download Full JSON Backup
          </button>
        </section>
        <section className={card}>
          <h2 className={h2}>Restore from Backup</h2>
          <p className={help}>
            Replaces <strong>all</strong> {L.many} and logs on this device with a backup file. Your current Admin PIN is kept.
          </p>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
          <button type="button" className={`${btn.secondary} mt-4`} onClick={() => fileRef.current?.click()}>
            Restore from JSON Backup…
          </button>
        </section>
      </div>

      {/* Clear logs + programs */}
      <div id="sec-clear" className="grid scroll-mt-56 grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={`${card} border-red-200`}>
          <h2 className="text-2xl font-bold text-red-900">Clear Old Logs (Keep All {L.Many} &amp; PINs)</h2>
          <p className={help}>
            Deletes attendance entries dated <strong>before</strong> the date below. Every {L.one} profile and PIN stays intact.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div className="min-w-48 flex-1">
              <label className={label} htmlFor="cutoff">
                Delete logs dated before
              </label>
              <input id="cutoff" type="date" className={input} value={cutoff} max={today} onChange={(e) => setCutoff(e.target.value)} />
            </div>
            <button type="button" className={btn.danger} disabled={!cutoffValid || toRemove === 0} onClick={() => setWipeStep(1)}>
              Clear Old Logs
            </button>
          </div>
          <p className="mt-2 text-base text-ink-500">
            {cutoffValid ? `${toRemove} entr${toRemove === 1 ? "y" : "ies"} would be removed.` : "Choose a date on or before today."}
          </p>
        </section>

        <section className={card}>
          <h2 className={h2}>Programs</h2>
          <p className={help}>Choices for “Current Program”.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {s.programs.map((p) => (
              <span key={p} className="inline-flex items-center gap-1 rounded-full bg-ink-100 py-1 pr-1 pl-4 text-lg ring-1 ring-ink-200">
                {p}
                <button
                  type="button"
                  aria-label={`Remove ${p}`}
                  className="flex h-12 w-12 items-center justify-center rounded-full text-2xl text-ink-500 hover:bg-ink-200"
                  onClick={() => {
                    if (!window.confirm(`Remove the program "${p}"? Past attendance records keep their program name.`)) return;
                    const r = removeProgram(p);
                    if (r.ok) notify(`Removed "${p}".`);
                    else notify(r.error, "error");
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <form
            className="mt-4 flex gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const r = addProgram(newProgram);
              if (r.ok) {
                notify(`Added "${newProgram.trim()}".`);
                setNewProgram("");
              } else notify(r.error, "error");
            }}
          >
            <input className={input} placeholder="New program name" value={newProgram} onChange={(e) => setNewProgram(e.target.value)} aria-label="New program name" />
            <button type="submit" className={btn.secondary} disabled={!newProgram.trim()}>
              Add
            </button>
          </form>
        </section>
      </div>

      {pending && (
        <Modal
          title="Restore this backup?"
          onClose={() => setPending(null)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setPending(null)}>
                Cancel
              </button>
              <button type="button" className={btn.danger} onClick={doRestore}>
                Replace Data &amp; Restore
              </button>
            </>
          }
        >
          <div className="space-y-3 text-lg text-ink-700">
            <p>
              Backup from:{" "}
              <strong>
                {pending.exportedAt && !Number.isNaN(Date.parse(pending.exportedAt)) ? formatDateTime(Date.parse(pending.exportedAt)) : "unknown date"}
              </strong>
            </p>
            <p>
              Contains <strong>{pending.students.length}</strong> {L.many} and <strong>{pending.logs.length}</strong> log entries.
            </p>
            {pending.skipped > 0 && <p className="text-amber-800">{pending.skipped} invalid record(s) will be skipped.</p>}
            <p className="rounded-xl bg-amber-50 p-4 text-amber-900">
              This will <strong>replace</strong> the {data.students.length} {L.many} and {data.logs.length} log entries currently on this tablet.
              Consider downloading a backup of the current data first.
            </p>
            <button type="button" className={btn.secondary} onClick={downloadBackup}>
              Download Current Backup First
            </button>
          </div>
        </Modal>
      )}

      {wipeStep === 1 && (
        <Modal
          title="Before you clear logs…"
          onClose={closeWipe}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={closeWipe}>
                Cancel
              </button>
              <button type="button" className={btn.danger} onClick={() => setWipeStep(2)}>
                I Have a Backup — Continue
              </button>
            </>
          }
        >
          <div className="space-y-4 text-lg text-ink-700">
            <p>
              <strong>Please download a Full JSON Backup first.</strong> Deleted logs cannot be recovered without one.
            </p>
            <p>
              Last backup: <strong>{lastBackup}</strong>
            </p>
            <button type="button" className={btn.primary} onClick={downloadBackup}>
              Download Full JSON Backup Now
            </button>
          </div>
        </Modal>
      )}

      {wipeStep === 2 && (
        <Modal
          title="Confirm: Clear Old Logs"
          onClose={closeWipe}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={closeWipe}>
                Cancel
              </button>
              <button type="button" className={btn.danger} disabled={wipeText.trim() !== "WIPE"} onClick={doWipe}>
                Permanently Clear {toRemove} Entries
              </button>
            </>
          }
        >
          <div className="space-y-4 text-lg text-ink-700">
            <p>
              This deletes <strong>{toRemove}</strong> log entries dated before <strong>{cutoffValid ? formatKeyShort(cutoff) : cutoff}</strong>. All{" "}
              {data.students.length} {L.many} and their PINs will be kept.
            </p>
            <label className={label} htmlFor="wipe-confirm">
              Type WIPE to confirm
            </label>
            <input
              id="wipe-confirm"
              className={`${input} uppercase`}
              value={wipeText}
              autoComplete="off"
              autoCapitalize="characters"
              onChange={(e) => setWipeText(e.target.value.toUpperCase())}
              placeholder="WIPE"
            />
          </div>
        </Modal>
      )}
    </>
  );
}
