import type { Id } from "./types";

/** What it takes to show someone's picture. */
export type Person = { id: Id; name: string; photoId?: string | null };

/** The side of a stored photo, in pixels. */
export const PHOTO_SIZE = 384;

/** The photoId changes with every upload, so an old picture is never shown from a cache. */
export const photoPath = ({ id, photoId }: Person) => (photoId ? `/api/students/${encodeURIComponent(id)}/photo?v=${encodeURIComponent(photoId)}` : null);

/** Students read their own photo from their own address. */
export const ownPhotoPath = ({ id, photoId }: Person) => (photoId ? `/api/student/photo/${encodeURIComponent(id)}?v=${encodeURIComponent(photoId)}` : null);

/** "Ayesha Malik" → "AM" */
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
};

/** One of five tints, always the same one for the same person. */
export const TINTS = 5;
export const tintOf = (name: string) => [...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7) % TINTS;
