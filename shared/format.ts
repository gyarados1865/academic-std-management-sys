import type { AttendanceStatus, Grade } from "./types";

/** Calendar days have no time zone, so they are always read and written as UTC. */
const utc = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
const formats = {
  day: utc({ day: "numeric", month: "short", year: "numeric" }),
  short: utc({ day: "numeric", month: "short" }),
  month: utc({ month: "short", year: "numeric" }),
  weekday: utc({ weekday: "short" }),
  long: utc({ weekday: "long", day: "numeric", month: "long" }),
};
const asDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00Z` : value);

export const day = (value?: string | null) => (value ? formats.day.format(asDate(value)) : "");
export const shortDay = (value: string) => formats.short.format(asDate(value));
export const monthOf = (value: string) => formats.month.format(asDate(value));
export const weekday = (value: string) => formats.weekday.format(asDate(value));
export const longDay = (value: string) => formats.long.format(asDate(value));
export const dayNumber = (value: string) => asDate(value).getUTCDate();

const localIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Today where the person is, not in UTC. */
export const today = () => localIso(new Date());
export const daysAgo = (count: number) => {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return localIso(date);
};

export const when = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

const relative = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;
export const ago = (value: string) => {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return relative(minutes, "minute");
  if (minutes < 60 * 24) return relative(Math.round(minutes / 60), "hour");
  if (minutes < 60 * 24 * 2) return "yesterday";
  if (minutes < 60 * 24 * 30) return relative(Math.round(minutes / 60 / 24), "day");
  return day(value);
};

export const number = (value: number) => value.toLocaleString("en-GB");
export const plural = (count: number, one: string, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`;
export const percent = (value: number | null) => (value === null ? "–" : `${value}%`);

const grades: Record<Grade, string> = { A_PLUS: "A+", A: "A", B_PLUS: "B+", B: "B", C_PLUS: "C+", C: "C", D: "D", F: "F" };
export const gradeLabel = (grade: Grade) => grades[grade];
export const GRADES = Object.keys(grades) as Grade[];

/** Matches the scale in server/src/lib/grades.js, so the sheet can show a grade before it is saved. */
export const gradeFor = (marks: number, total: number): Grade => {
  const score = (marks / total) * 100;
  const scale: [number, Grade][] = [[90, "A_PLUS"], [80, "A"], [75, "B_PLUS"], [70, "B"], [65, "C_PLUS"], [60, "C"], [50, "D"]];
  return scale.find(([minimum]) => score >= minimum)?.[1] ?? "F";
};

export const statusLabel: Record<AttendanceStatus, string> = { PRESENT: "Present", ABSENT: "Absent", LATE: "Late" };

/** "ENROLLED" → "Enrolled" */
export const sentence = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();

const actions: Record<string, string> = {
  "account.created": "Created an account",
  "signed.in": "Signed in",
  "password.reset": "Reset their password",
  "register.marked": "Marked a register",
  "marks.entered": "Entered marks",
  "data.exported": "Exported their department",
  "data.cleared": "Cleared their department",
  "sample.added": "Added sample data",
  "profile.updated": "Changed their card or picture",
  "request.sent": "Asked to join a department",
  "request.accepted": "Accepted a request",
  "request.declined": "Declined a request",
  "admin.user.approved": "Approved an account",
  "admin.user.disapproved": "Disapproved an account",
  "admin.user.suspended": "Suspended an account",
  "admin.user.restored": "Restored an account",
  "admin.user.updated": "Changed an account's role",
  "admin.user.signed-out": "Signed an account out",
  "admin.user.deleted": "Deleted an account",
  "admin.department.created": "Added a department",
  "admin.department.updated": "Changed a department",
  "admin.department.deleted": "Deleted a department",
};
const verbs: Record<string, string> = { "record.created": "Added", "record.updated": "Changed", "record.deleted": "Deleted" };
const plurals: Record<string, string> = { attendance: "attendance records" };

export const activityLabel = ({ action, resource, count }: { action: string; resource: string | null; count: number }) => {
  if (action in verbs && resource) {
    const article = /^[aeiou]/.test(resource) ? "an" : "a";
    return `${verbs[action]} ${count === 1 ? `${article} ${resource === "attendance" ? "attendance record" : resource}` : `${count} ${plurals[resource] ?? `${resource}s`}`}`;
  }
  return actions[action] ?? action;
};
/** Totals across many events: "Students added". */
export const activityTotalLabel = ({ action, resource }: { action: string; resource: string | null }) => {
  const past: Record<string, string> = { "record.created": "added", "record.updated": "changed", "record.deleted": "deleted" };
  if (action in past && resource) return `${sentence((plurals[resource] ?? `${resource}s`).toUpperCase())} ${past[action]}`;
  const totals: Record<string, string> = {
    "account.created": "Accounts created",
    "signed.in": "Sign-ins",
    "password.reset": "Passwords reset",
    "register.marked": "Attendance marks",
    "marks.entered": "Exam marks entered",
    "data.exported": "Exports",
    "data.cleared": "Records cleared",
    "sample.added": "Sample departments",
    "profile.updated": "Cards and pictures changed",
    "request.sent": "Requests to join",
    "request.accepted": "Requests accepted",
    "request.declined": "Requests declined",
  };
  return totals[action] ?? actions[action] ?? action;
};

/** "Chrome on Windows", from what the browser says about itself. */
export const deviceName = (agent?: string | null) => {
  if (!agent) return "Unknown device";
  if (/okhttp/i.test(agent)) return "Android app";
  if (/cfnetwork/i.test(agent)) return "iPhone app";
  const browser = /edg\//i.test(agent) ? "Edge" : /firefox/i.test(agent) ? "Firefox" : /opr\//i.test(agent) ? "Opera" : /chrome|crios/i.test(agent) ? "Chrome" : /safari/i.test(agent) ? "Safari" : "Browser";
  const system = /android/i.test(agent) ? "Android" : /iphone|ipad/i.test(agent) ? "iOS" : /windows/i.test(agent) ? "Windows" : /mac os/i.test(agent) ? "macOS" : /linux/i.test(agent) ? "Linux" : "";
  return system ? `${browser} on ${system}` : browser;
};
