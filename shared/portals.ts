import type { Account, Portal } from "./types";

/** The four sides of the product. Every account has exactly one of them. */
export const portals: Record<Portal, { label: string; home: string; does: string; signUpNote: string }> = {
  student: {
    label: "Student",
    home: "/student",
    does: "Enroll in your semester, then see your attendance and marks",
    signUpNote: "Once an admin approves your account, choose your course and semester. The head of department lets you in, and your subjects and teachers come with it.",
  },
  teacher: {
    label: "Teacher",
    home: "/overview",
    does: "Mark registers and enter results",
    signUpNote: "Once an admin approves your account, ask to join your department. Its head gives you the subjects you teach. If you run a department yourself, an admin then makes you its HOD.",
  },
  hod: {
    label: "HOD",
    home: "/overview",
    does: "Run your department's courses, semesters, subjects and teachers",
    signUpNote: "",
  },
  admin: {
    label: "Admin",
    home: "/admin",
    does: "Look after accounts and departments, and see every record",
    signUpNote: "",
  },
};
/** The three on the front page. Admins come in through a door of their own. */
export const PUBLIC_PORTALS: Portal[] = ["student", "teacher", "hod"];
/** The ones anyone can sign up for. A head of department starts as a teacher, and is given a department by an admin. */
export const SIGN_UP_PORTALS: Portal[] = ["student", "teacher"];
export const signUpPortal = (asked?: Portal | null): Portal => (asked === "teacher" || asked === "hod" ? "teacher" : "student");
export const PORTALS = Object.keys(portals) as Portal[];
export const isPortal = (value: unknown): value is Portal => PORTALS.includes(value as Portal);

/** The portals inside a sentence. */
export const portalName: Record<Portal, string> = { student: "student", teacher: "teacher", hod: "HOD", admin: "admin" };
export const accountKind: Record<Portal, string> = { student: "a student", teacher: "a teacher", hod: "an HOD", admin: "an admin" };

export type AccountStatus = "waiting" | "active" | "suspended" | "disapproved" | "unconfirmed";

/** The one state an account is in, in the order the API checks them. */
export const accountStatus = ({ suspendedAt, approval, emailVerified }: Pick<Account, "suspendedAt" | "approval" | "emailVerified">): AccountStatus => {
  if (suspendedAt) return "suspended";
  if (approval === "DISAPPROVED") return "disapproved";
  if (!emailVerified) return "unconfirmed";
  return approval === "PENDING" ? "waiting" : "active";
};
export const accountStatusLabel: Record<AccountStatus, string> = {
  waiting: "Waiting",
  active: "Active",
  suspended: "Suspended",
  disapproved: "Disapproved",
  unconfirmed: "Email not confirmed",
};

/** Said when someone signs in through the wrong door. */
export const wrongPortal = (role: Portal) => `This is ${accountKind[role]} account, so you're in the ${portalName[role]} portal`;
