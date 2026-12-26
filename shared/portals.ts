import type { Account, Portal } from "./types";

/** The three sides of the product. An admin has a workspace too, so they can open two of them. */
export const portals: Record<Portal, { label: string; home: string; does: string; signUpNote: string }> = {
  student: {
    label: "Student",
    home: "/student",
    does: "See your attendance, marks and grades",
    signUpNote: "Use the address your teacher has for you. Once an admin approves your account, your attendance and marks are there.",
  },
  teacher: {
    label: "Teacher",
    home: "/overview",
    does: "Mark registers and enter results",
    signUpNote: "Once an admin approves your account, you get a private workspace for your own classes.",
  },
  admin: {
    label: "Admin",
    home: "/admin",
    does: "Look after accounts and the site",
    signUpNote: "",
  },
};
export const PORTALS = Object.keys(portals) as Portal[];
export const isPortal = (value: unknown): value is Portal => PORTALS.includes(value as Portal);

/** Which portals an account can open. The API decides this again on every request. */
export const portalsOf = (role: Portal): Portal[] => (role === "admin" ? ["admin", "teacher"] : [role]);

/** The portal to open after signing in: the one that was asked for, if the account has it. */
export const portalFor = (role: Portal, wanted?: Portal | null) => (wanted && portalsOf(role).includes(wanted) ? wanted : role);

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
export const wrongPortal = (role: Portal) => `This is ${role === "admin" ? "an" : "a"} ${role} account, so you're in the ${role} portal`;
