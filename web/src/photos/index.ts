import archwayLarge from "./archway-1440.webp";
import archway from "./archway-720.webp";
import campusLarge from "./campus-1440.webp";
import campus from "./campus-720.webp";
import classLarge from "./class-1440.webp";
import classPhoto from "./class-720.webp";
import classroomLarge from "./classroom-1440.webp";
import classroom from "./classroom-720.webp";
import columnsLarge from "./columns-1440.webp";
import columns from "./columns-720.webp";
import graduationLarge from "./graduation-1440.webp";
import graduation from "./graduation-720.webp";
import lecturerLarge from "./lecturer-1440.webp";
import lecturer from "./lecturer-720.webp";
import libraryLarge from "./library-1440.webp";
import library from "./library-720.webp";
import markingLarge from "./marking-1440.webp";
import marking from "./marking-720.webp";
import groupLarge from "./study-group-1440.webp";
import group from "./study-group-720.webp";

const pair = (small: string, large: string, width = 1440) => ({ src: small, srcSet: `${small} 720w, ${large} ${width}w` });

/** Photographs from Unsplash, under its free licence. The README names who took them. */
export const photos = {
  class: pair(classPhoto, classLarge, 1353),
  classroom: pair(classroom, classroomLarge),
  marking: pair(marking, markingLarge),
  graduation: pair(graduation, graduationLarge),
  group: pair(group, groupLarge),
  campus: pair(campus, campusLarge),
  archway: pair(archway, archwayLarge),
  lecturer: pair(lecturer, lecturerLarge),
  columns: pair(columns, columnsLarge),
  library: pair(library, libraryLarge),
};
export type PhotoName = keyof typeof photos;
