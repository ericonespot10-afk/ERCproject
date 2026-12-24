import { DEFAULT_LABEL } from "./types";

/** Wording for the people who use the kiosk, derived from the "Participant Label" setting. */
export interface Labels {
  /** "Attendee" */
  One: string;
  /** "Attendees" */
  Many: string;
  /** "attendee" */
  one: string;
  /** "attendees" */
  many: string;
  /** "an attendee" / "a participant" */
  aOne: string;
}

export const LABEL_PRESETS = ["Attendee", "Participant", "Student"];

export function cleanLabel(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ").slice(0, 30);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : DEFAULT_LABEL;
}

function pluralize(word: string): string {
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + (word.endsWith("Y") ? "IES" : "ies");
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + "es";
  return word + "s";
}

export function makeLabels(raw: string): Labels {
  const One = cleanLabel(raw);
  // Pluralise only the last word ("Client Member" -> "Client Members").
  const parts = One.split(" ");
  parts[parts.length - 1] = pluralize(parts[parts.length - 1]);
  const Many = parts.join(" ");
  const one = One.toLowerCase();
  return { One, Many, one, many: Many.toLowerCase(), aOne: `${/^[aeiou]/i.test(one) ? "an" : "a"} ${one}` };
}
