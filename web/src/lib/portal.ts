import { isPortal } from "@shared/portals";
import type { Portal } from "@shared/types";

const KEY = "sms-portal";

/** The portal this browser used last, so the sign-in page opens on the right one. Admins always go through their own door. */
export const lastPortal = (): Portal | null => {
  const saved = localStorage.getItem(KEY);
  return isPortal(saved) && saved !== "admin" ? saved : null;
};
export const rememberPortal = (portal: Portal) => localStorage.setItem(KEY, portal);

const inside = (path: string, page: string) => path === page || path.startsWith(`${page}/`);

const shared = ["/overview", "/attendance", "/results", "/students", "/analytics", "/department", "/card"];
const pages: Record<Portal, string[]> = {
  student: ["/student"],
  teacher: [...shared, "/subjects"],
  hod: [...shared, "/requests", "/teachers", "/courses", "/semesters", "/subjects", "/enrollments", "/cards"],
  admin: ["/admin", "/analytics", "/students", "/teachers", "/courses", "/semesters", "/subjects", "/enrollments", "/attendance", "/results", "/cards"],
};

/** Whether a page belongs to this account's portal. The API has the last word on what is in it. */
export const canOpen = (role: Portal, path: string) => ["/account", ...pages[role]].some((page) => inside(path, page));
