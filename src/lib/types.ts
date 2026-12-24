/** A person who signs in at the kiosk (shown as "Attendee" by default; label is configurable). */
export interface Student {
  id: string;
  fullName: string;
  /** Exactly 4 digits. Unique among active (non-archived) attendees. */
  pin: string;
  /** The program the attendee is currently enrolled in. */
  program: string;
  /** Archived records are hidden and cannot sign in (for duplicates / errors only). */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface LogEntry {
  id: string;
  studentId: string;
  /** Snapshot of the attendee's name when the entry was created (fallback if the record is removed). */
  studentName: string;
  /** Snapshot of the attendee's program at sign-in time. Never changes when they switch programs. */
  program: string;
  /** YYYY-MM-DD in America/Edmonton, derived from signIn. */
  dateKey: string;
  /** Epoch milliseconds. */
  signIn: number;
  /** Epoch milliseconds, or null while the attendee is still on site. */
  signOut: number | null;
  /** True when the entry was created or edited by staff. */
  manual: boolean;
  /** True when closed by "Sign Out All Remaining" (staff may want to correct the time). */
  autoSignOut?: boolean;
  editedAt?: number;
}

export const THEME_IDS = ["emerald", "skygold", "earth", "midnight"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface Settings {
  adminPin: string;
  lastBackupAt: number | null;
  programs: string[];
  /** Singular wording for participants, e.g. "Attendee", "Participant", "Student". */
  participantLabel: string;
  theme: ThemeId;
  soundOn: boolean;
  /** Automatic seasonal particles + greeting on the kiosk (see lib/seasonal). Name kept for saved-data compatibility. */
  holidayFlair: boolean;
  /** Kiosk header title. Empty = DEFAULT_KIOSK_TITLE. */
  kioskTitle: string;
  /** Organization / subtitle line. Empty = DEFAULT_ORG_NAME. */
  orgName: string;
  /** Default recipient for "Send Report" emails. Empty = none saved. */
  recipientEmail: string;
}

export interface AppData {
  students: Student[];
  logs: LogEntry[];
  settings: Settings;
  /** Compressed JPEG data URL for the kiosk background, or null for the default. */
  background: string | null;
}

export const DEFAULT_PROGRAMS = ["Admin Training", "Trades Prep", "Job Readiness", "General / Drop-In"];

export const DEFAULT_ADMIN_PIN = "1234";
export const DEFAULT_KIOSK_TITLE = "ERC Training Program Attendance";
export const DEFAULT_ORG_NAME = "Employment Resource Center";
export const BRAND_MAX_LENGTH = 80;

export interface Brand {
  title: string;
  org: string;
}

/** The title + organization to display, falling back to the defaults when left blank. */
export function brandOf(settings: Pick<Settings, "kioskTitle" | "orgName">): Brand {
  return {
    title: settings.kioskTitle.trim() || DEFAULT_KIOSK_TITLE,
    org: settings.orgName.trim() || DEFAULT_ORG_NAME,
  };
}
export const DEFAULT_LABEL = "Attendee";

export type LogStatus = "Completed" | "On Site" | "Missing Sign-Out" | "Auto Sign-Out";
