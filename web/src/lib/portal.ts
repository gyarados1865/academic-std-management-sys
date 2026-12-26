import { isPortal } from "@shared/portals";
import type { Portal } from "@shared/types";

const KEY = "sms-portal";

/** The portal this browser used last, so the sign-in page opens on the right one. */
export const lastPortal = (): Portal | null => {
  const saved = localStorage.getItem(KEY);
  return isPortal(saved) ? saved : null;
};
export const rememberPortal = (portal: Portal) => localStorage.setItem(KEY, portal);

const inside = (path: string, portal: string) => path === portal || path.startsWith(`${portal}/`);

/** Whether a page belongs to this account's portal. The API has the last word on what is in it. */
export const canOpen = (role: Portal, path: string) => {
  if (path === "/account") return true;
  if (inside(path, "/student")) return role === "student";
  if (inside(path, "/admin")) return role === "admin";
  return role === "teacher";
};
