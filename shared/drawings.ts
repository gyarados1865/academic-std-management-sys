import type { ResourceName } from "./resources";

/** Line drawings for the website and the app, in a 240 by 180 box. Each layer drifts a little on its own. */
export type Ink = "text" | "accent" | "present" | "late" | "absent";
export type Stroke = {
  d: string;
  ink?: Ink;
  fill?: "soft" | "paper" | "accent";
  width?: number;
  /** Drawn with the pen when the picture appears, and again when it is tapped. */
  pen?: boolean;
};
export type Layer = { depth: number; strokes: Stroke[] };

const tick = (x: number, y: number): Stroke => ({ d: `M${x} ${y}c2 1.5 3.5 3.5 4.5 6c2.5-6 6-10.5 11-14`, ink: "present", width: 3, pen: true });
const cross = (x: number, y: number): Stroke => ({ d: `M${x} ${y - 6}l12 12M${x + 12} ${y - 6}l-12 12`, ink: "absent", width: 3, pen: true });
const late = (x: number, y: number): Stroke => ({ d: `M${x + 1} ${y - 7}v13h10`, ink: "late", width: 3, pen: true });
const rule = (d: string): Stroke => ({ d, width: 1.2 });

export const drawings = {
  /** The register, open, with a pen over it. */
  register: [
    {
      depth: 2,
      strokes: [
        { d: "M20 46h200a6 6 0 0 1 6 6v98a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V52a6 6 0 0 1 6-6Z", fill: "accent" },
        { d: "M24 36c34-7 70-5 96 6v106c-26-11-62-13-96-6Z", fill: "paper" },
        { d: "M216 36c-34-7-70-5-96 6v106c26-11 62-13 96-6Z", fill: "paper" },
        rule("M58 54c18-1 34 1 50 6"),
        rule("M58 76c18-1 34 1 50 6"),
        rule("M58 98c18-1 34 1 50 6"),
        rule("M58 120c18-1 34 1 50 6"),
        { d: "M48 33v106", ink: "absent", width: 1.4 },
        rule("M132 70c22-8 46-10 74-7"),
        rule("M132 92c22-8 46-10 74-7"),
        rule("M132 114c22-8 46-10 74-7"),
      ],
    },
    {
      depth: 4,
      strokes: [tick(136, 58), tick(160, 53), tick(185, 51), tick(136, 80), cross(161, 75), tick(185, 73), tick(136, 102), tick(160, 97), late(186, 95), tick(136, 124)],
    },
    {
      depth: 13,
      strokes: [
        { d: "M172 122l34-62 14 8-34 62-16 12Z", fill: "accent" },
        { d: "M172 122l14 8M201 69l14 8", width: 1.6 },
      ],
    },
  ],
  /** A cap on a pile of books. */
  graduate: [
    {
      depth: 2,
      strokes: [
        { d: "M46 142h140a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H46Z", fill: "accent" },
        { d: "M46 142c-8 0-8 20 0 20", fill: "paper" },
        { d: "M62 122h128v20H62a10 10 0 0 1 0-20Z", fill: "soft" },
        { d: "M70 128h108M70 134h84", width: 1.2 },
      ],
    },
    {
      depth: 9,
      strokes: [
        { d: "M78 72v30c0 18 84 18 84 0V72", fill: "soft" },
        { d: "M120 28l82 30-82 32-82-32Z", fill: "accent" },
        { d: "M120 58l68 7v34", width: 1.8 },
        { d: "M183 99h10l4 18h-18Z", fill: "paper" },
      ],
    },
  ],
  /** A marked paper. */
  marksheet: [
    {
      depth: 2,
      strokes: [
        { d: "M58 24h96l24 24v112H58Z", fill: "paper" },
        { d: "M154 24v24h24", fill: "soft" },
        rule("M74 62h42"),
        rule("M74 84h34"),
        rule("M74 106h46"),
        rule("M74 128h30"),
      ],
    },
    { depth: 4, strokes: [tick(138, 62), tick(138, 84), cross(139, 105)] },
    {
      depth: 11,
      strokes: [
        { d: "M206 126a28 28 0 1 1-56 0a28 28 0 1 1 56 0Z", fill: "accent" },
        { d: "M164 138l8-22 8 22M167 131h10M187 118v9M182.5 122.5h9", width: 2.6, pen: true },
      ],
    },
  ],
  /** A glass over a list of names. */
  search: [
    {
      depth: 2,
      strokes: [
        { d: "M46 28h132a8 8 0 0 1 8 8v108a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V36a8 8 0 0 1 8-8Z", fill: "paper" },
        ...[52, 80, 108].flatMap((y): Stroke[] => [{ d: `M70 ${y}a8 8 0 1 1-16 0a8 8 0 1 1 16 0Z`, fill: "soft", width: 1.6 }, rule(`M80 ${y - 3}h46M80 ${y + 4}h28`)]),
        rule("M54 132h70"),
      ],
    },
    {
      depth: 13,
      strokes: [
        { d: "M186 100a30 30 0 1 1-60 0a30 30 0 1 1 60 0Z", fill: "soft" },
        { d: "M178 122l28 30", ink: "accent", width: 8 },
        { d: "M140 92c3-7 8-10 15-11", width: 1.8, pen: true },
      ],
    },
  ],
  /** The front of a school. */
  school: [
    {
      depth: 2,
      strokes: [
        { d: "M52 84h136v64H52Z", fill: "paper" },
        { d: "M40 148h160v12H40Z", fill: "soft" },
        { d: "M66 92v56M92 92v56M148 92v56M174 92v56", width: 5, ink: "accent" },
        { d: "M106 148v-34a14 14 0 0 1 28 0v34", fill: "soft" },
      ],
    },
    {
      depth: 5,
      strokes: [
        { d: "M40 84l80-40 80 40Z", fill: "accent" },
        { d: "M120 74m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0", fill: "paper", width: 1.6 },
      ],
    },
    {
      depth: 10,
      strokes: [
        { d: "M120 44V16", width: 2 },
        { d: "M120 17c10-5 16 5 28 0v14c-12 5-18-5-28 0", fill: "soft", pen: true },
      ],
    },
  ],
  /** A page that flew away. */
  plane: [
    { depth: 3, strokes: [{ d: "M22 150c22-22 40 14 62-10c8-9 2-20-8-16c-12 5-2 24 18 14", width: 1.6, pen: true }] },
    {
      depth: 12,
      strokes: [
        { d: "M74 96L212 34l-46 106-34-24Z", fill: "paper" },
        { d: "M212 34L112 108l4 38 16-30Z", fill: "accent" },
        { d: "M212 34l-80 82", width: 1.6 },
      ],
    },
  ],
  /** A month with some days marked. */
  calendar: [
    {
      depth: 2,
      strokes: [
        { d: "M52 38h136a8 8 0 0 1 8 8v102a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8V46a8 8 0 0 1 8-8Z", fill: "paper" },
        { d: "M44 66V46a8 8 0 0 1 8-8h136a8 8 0 0 1 8 8v20Z", fill: "accent" },
        { d: "M80 28v20M160 28v20", width: 3.4 },
        rule("M44 96h152M44 126h152M82 66v90M120 66v90M158 66v90"),
      ],
    },
    { depth: 6, strokes: [tick(55, 82), tick(93, 82), cross(133, 81), tick(169, 82), tick(55, 112), late(96, 111), tick(131, 112)] },
  ],
} satisfies Record<string, Layer[]>;

export type DrawingName = keyof typeof drawings;

/** The drawing on a list that is still empty. */
export const drawingOf: Record<ResourceName, DrawingName> = {
  students: "graduate",
  teachers: "school",
  departments: "school",
  courses: "graduate",
  semesters: "calendar",
  subjects: "register",
  enrollments: "calendar",
  attendances: "register",
  results: "marksheet",
};
