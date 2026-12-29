import type { ActivityDay, ISODate, PlatformStats } from "@/types";

export interface DayTotals {
  date: ISODate;
  actions: number;
  /** Los que salieron. */
  emails: number;
  failedEmails: number;
  failedLogins: number;
  /** Los emails y los inicios de sesión que fallaron, juntos. */
  failures: number;
}

/** La actividad de cada día con sus emails (spec 081): llegan de dos consultas y se juntan por la fecha. */
export function joinDays(days: ActivityDay[], emails: PlatformStats["health"]["emailsByDay"]): DayTotals[] {
  const byDate = new Map(emails.map((day) => [day.date, day]));
  return days.map(({ date, actions, failedLogins }) => {
    const { sent = 0, failed = 0 } = byDate.get(date) ?? {};
    return { date, actions, emails: sent, failedEmails: failed, failedLogins, failures: failed + failedLogins };
  });
}
