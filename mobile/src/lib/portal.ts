import { isPortal } from "@shared/portals";
import type { Portal } from "@shared/types";
import type { Href } from "expo-router";

import { storage } from "./storage";

const KEY = "portal";

/** The portal this phone used last, so the sign-in screen opens on the right one. */
export const lastPortal = (): Portal | null => {
  const saved = storage.getItem(KEY);
  return isPortal(saved) ? saved : null;
};
export const rememberPortal = (portal: Portal) => storage.setItem(KEY, portal);

/** The portal chosen on the sign-in screen, until the session says which one the account has. */
export const door: { wanted: Portal | null } = { wanted: null };

/** A session kept from an older version of the app may still have the first name for teachers. */
export const portalOf = (role: unknown): Portal => (role === "student" || role === "admin" ? role : "teacher");

/** The website's pages have the same addresses here, except for the teacher's front page. */
export const screenOf = (link: string) => (link === "/overview" ? "/" : link) as Href;
