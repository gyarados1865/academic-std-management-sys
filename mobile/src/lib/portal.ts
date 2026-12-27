import { isPortal } from "@shared/portals";
import type { Portal } from "@shared/types";
import type { Href } from "expo-router";

import { storage } from "./storage";

const KEY = "portal";

/** The portal this phone used last, so the sign-in screen opens on the right one. Admins always go through their own door. */
export const lastPortal = (): Portal | null => {
  const saved = storage.getItem(KEY);
  return isPortal(saved) && saved !== "admin" ? saved : null;
};
export const rememberPortal = (portal: Portal) => storage.setItem(KEY, portal);

/** The portal chosen on the sign-in screen, until the session says which one the account has. */
export const door: { wanted: Portal | null } = { wanted: null };

/** A session kept from an older version of the app may still have the first name for teachers. */
export const portalOf = (role: unknown): Portal => (isPortal(role) ? role : "teacher");

/** The website's pages have the same addresses here, except for the front page of the staff and the tabs of a head. */
export const screenOf = (link: string, portal: Portal) => {
  const front = portal === "hod" ? "/hod" : "/";
  if (link === "/overview") return front as Href;
  return (portal === "hod" && link === "/requests" ? "/hod/requests" : link) as Href;
};
