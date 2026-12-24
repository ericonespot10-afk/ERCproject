import { zonedCalendar } from "./time";

/** True from December 1 through January 5, by the America/Edmonton calendar. */
export function isHolidaySeason(ms: number): boolean {
  const { month, day } = zonedCalendar(ms);
  return month === 12 || (month === 1 && day <= 5);
}

export const HOLIDAY_GREETING = "Happy Holidays from all of us at the ERC!";
