import type { Id } from "./types";

/** Where the API keeps each kind of picture. */
const places = {
  /** People in a department. */
  students: (id: Id) => `students/${id}/photo`,
  teachers: (id: Id) => `teachers/${id}/photo`,
  /** Accounts, for admins. */
  users: (id: Id) => `admin/users/${id}/photo`,
  /** Someone's own record, as a student or as a teacher. */
  own: (id: Id) => `student/photo/${id}`,
  teaching: (id: Id) => `teacher/photo/${id}`,
  /** Whoever is signed in. */
  self: () => "account/photo",
};

/** What it takes to show someone's picture. */
export type Person = { id: Id; name: string; photoId?: string | null; from?: keyof typeof places };

/** The side of a stored photo, in pixels. */
export const PHOTO_SIZE = 384;

/** The photoId changes with every upload, so an old picture is never shown from a cache. */
export const photoPath = ({ id, photoId, from = "students" }: Person) => (photoId ? `/api/${places[from](encodeURIComponent(id))}?v=${encodeURIComponent(photoId)}` : null);

/** "Ayesha Malik" → "AM", and "Dr. Nadia Aslam" → "NA" */
export const initials = (name: string) => {
  const words = name
    .trim()
    .replace(/^(?:(?:dr|prof|engr|mr|mrs|ms|miss|sir)\.?\s+)+(?=\S)/i, "")
    .split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
};

/** One of five tints, always the same one for the same person. */
export const TINTS = 5;
export const tintOf = (name: string) => [...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7) % TINTS;
