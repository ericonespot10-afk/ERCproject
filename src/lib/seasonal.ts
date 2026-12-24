import { zonedCalendar } from "./time";

export type Season = "holiday" | "spring" | "summer" | "fall";

/**
 * The seasonal flair for the given instant, by the America/Edmonton calendar, or null when
 * none applies (Jan 6 – Mar 19):
 *   holiday Dec 1 – Jan 5 · spring Mar 20 – Jun 20 · summer Jun 21 – Sep 21 · fall Sep 22 – Nov 30
 */
export function currentSeason(ms: number): Season | null {
  const { month, day } = zonedCalendar(ms);
  const md = month * 100 + day;
  if (md >= 1201 || md <= 105) return "holiday";
  if (md >= 320 && md <= 620) return "spring";
  if (md >= 621 && md <= 921) return "summer";
  if (md >= 922 && md <= 1130) return "fall";
  return null;
}

export const SEASON_GREETING: Record<Season, { text: string; icon: string }> = {
  holiday: { text: "Happy Holidays from all of us at the ERC!", icon: "❄" },
  spring: { text: "Happy Spring!", icon: "🌸" },
  summer: { text: "Enjoy the summer!", icon: "☀️" },
  fall: { text: "Happy Fall!", icon: "🍂" },
};
