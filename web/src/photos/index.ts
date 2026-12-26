import campusLarge from "./campus-1440.webp";
import campus from "./campus-720.webp";
import classLarge from "./class-1440.webp";
import classPhoto from "./class-720.webp";
import classroomLarge from "./classroom-1440.webp";
import classroom from "./classroom-720.webp";
import graduationLarge from "./graduation-1440.webp";
import graduation from "./graduation-720.webp";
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
};
export type PhotoName = keyof typeof photos;
