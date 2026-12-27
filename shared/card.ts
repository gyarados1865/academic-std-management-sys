import { type Person, photoPath } from "./people";
import type { Row } from "./types";

/** What an identity card says. Everything but the name can still be missing. */
export type CardInfo = {
  of: "student" | "teacher" | "hod";
  name: string;
  number: string | null;
  phone: string | null;
  address: string | null;
  /** The address of the picture. */
  photo: string | null;
  /** Whose card it is, for the tint behind their initials. */
  person: Person;
};

const card = (of: CardInfo["of"], person: Person, { number, phone, address }: { number?: string | null; phone?: string | null; address?: string | null }): CardInfo => ({
  of,
  name: person.name,
  number: number || null,
  phone: phone || null,
  address: address || null,
  photo: photoPath(person),
  person,
});

/** The cards of the people in a department. */
export const studentCard = (row: Row) => card("student", { id: row.id, name: row.name, photoId: row.photoId }, { ...row, number: row.registrationNumber });
export const teacherCard = (row: Row) => card("teacher", { id: row.id, name: row.name, photoId: row.photoId, from: "teachers" }, { ...row, number: row.employeeId });

type Self = { id: string; name: string; role?: string | null; photoId?: string | null; idNumber?: string | null; phone?: string | null; address?: string | null };

/** What a department keeps about the person who is signed in, as a student or as a teacher. */
export type OwnRecord = Person & { registrationNumber?: string; employeeId?: string; phone: string | null; address: string | null };

/**
 * Someone's own card. What they wrote themselves comes first, and their department's
 * record fills in the rest. Only the department can say what their number is.
 */
export const ownCard = (user: Self, records: OwnRecord[] = []): CardInfo => {
  const of = user.role === "student" || user.role === "hod" ? user.role : "teacher";
  const record = records[0];
  const pictured = records.find(({ photoId }) => photoId);
  const person: Person = user.photoId || !pictured ? { ...pick(user), from: "self" } : { ...pick(pictured), from: of === "student" ? "own" : "teaching" };
  return card(of, person, {
    number: record?.registrationNumber ?? record?.employeeId ?? user.idNumber,
    phone: user.phone || records.find(({ phone }) => phone)?.phone,
    address: user.address || records.find(({ address }) => address)?.address,
  });
};
const pick = ({ id, name, photoId }: Person): Person => ({ id, name, photoId });

export const cardWords = {
  student: { title: "Student card", number: "Roll no.", field: "Roll number" },
  teacher: { title: "Teacher card", number: "Employee ID", field: "Employee ID" },
  hod: { title: "Head of department", number: "Employee ID", field: "Employee ID" },
};

/** What someone could still add to their own card. */
export const missingFrom = ({ of, photo, number, phone, address }: CardInfo) =>
  [!photo && "your picture", !number && `your ${of === "student" ? "roll number" : "employee ID"}`, !phone && "your phone number", !address && "your address"].filter((word) => word !== false);

/** Read out instead of the drawing. */
export const cardLabel = ({ of, name, number, phone, address }: CardInfo) =>
  [`${cardWords[of].title}: ${name}`, number && `${cardWords[of].number} ${number}`, phone && `Phone ${phone}`, address && `Address ${address}`].filter(Boolean).join(". ");

/** "student-card-ayesha-malik" */
export const cardFile = ({ of, name }: CardInfo) =>
  `${of}-card-${name.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "sms"}`;

// --- The drawing. The website, the printed page, the picture to download and the app all draw this.

/** A bank card at 300 dots per inch. */
export const CARD = { width: 1012, height: 638, radius: 44, band: 196 };

type Light = { x: number; y: number; rx: number; ry: number; color: string };
export const cardLooks: Record<CardInfo["of"], { stops: string[]; lights: Light[] }> = {
  student: {
    stops: ["#d1440f", "#c93313", "#b51c0c"],
    lights: [
      { x: 1012, y: 0, rx: 560, ry: 210, color: "#ff9a58" },
      { x: 300, y: 214, rx: 520, ry: 130, color: "#f24a20" },
    ],
  },
  teacher: {
    stops: ["#5b4be0", "#4b3ccb", "#3626a6"],
    lights: [
      { x: 1012, y: 0, rx: 560, ry: 210, color: "#a79dff" },
      { x: 300, y: 214, rx: 520, ry: 130, color: "#6d5df2" },
    ],
  },
  hod: {
    stops: ["#17715a", "#125d4a", "#0b4636"],
    lights: [
      { x: 1012, y: 0, rx: 560, ry: 210, color: "#6fd0a8" },
      { x: 300, y: 214, rx: 520, ry: 130, color: "#1f8f70" },
    ],
  },
};
/** Ink, and the logo's colours. A card looks the same in both themes, as it does on paper. */
export const cardInk = { paper: "#ffffff", text: "#17181a", label: "#64676c", logo: ["#f03a17", "#ff9a3d", "#5b4be0"] };
export const cardTints = [
  ["#e2defe", "#4236b0"],
  ["#e3f5c1", "#3e580b"],
  ["#ffe3c4", "#7c3a05"],
  ["#fbe0e4", "#9d2f3b"],
  ["#dcebf9", "#1c567d"],
];

export const cardPhoto = { x: 56, y: 72, size: 320, radius: 48, border: 10 };
export const cardEmblem = { x: 846, y: 43, size: 110 };

/** How wide Geist's letters are, in hundredths of the text size. */
const widths = Object.entries({
  20: "',.",
  25: " !`i|",
  30: "():;Ijl",
  35: '"[]',
  40: "-1frt{}",
  45: "*\\^",
  50: "#/~",
  55: "+7<=>?TZ_acsvyz",
  60: "689EFJLYbdeghknopqux",
  65: "$&02345KPSX",
  70: "ABCDGHRUV",
  75: "NOQ",
  85: "w",
  90: "Mm",
  95: "@W%",
});
const widthOf = new Map(widths.flatMap(([width, letters]) => [...letters].map((letter): [string, number] => [letter, Number(width)])));
const measure = (text: string, size: number) => ([...text].reduce((sum, letter) => sum + (widthOf.get(letter) ?? 66), 0) * size) / 100;

const wrap = (text: string, width: number, size: number) => {
  const lines: string[] = [""];
  for (const word of text.split(/\s+/)) {
    const line = lines.at(-1)!;
    const longer = line ? `${line} ${word}` : word;
    if (!line || measure(longer, size) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
};
const shorten = (text: string, width: number, size: number) => {
  if (measure(text, size) <= width) return text;
  const letters = [...text];
  while (letters.length && measure(`${letters.join("")}…`, size) > width) letters.pop();
  return `${letters.join("").trimEnd()}…`;
};

/** The first size at which the text fits. If none does, the last one, cut short. */
const fit = (text: string, width: number, sizes: [size: number, lines: number][]) => {
  for (const [size, most] of sizes) {
    const lines = wrap(text, width, size);
    if (lines.length <= most && lines.every((line) => measure(line, size) <= width)) return { size, lines };
  }
  const [size, most] = sizes.at(-1)!;
  const lines = wrap(text, width, size);
  const kept = lines.slice(0, most);
  if (lines.length > most) kept[most - 1] = `${kept[most - 1]} ${lines[most]}`;
  return { size, lines: kept.map((line) => shorten(line, width, size)) };
};

export type CardText = { x: number; y: number; size: number; weight: 400 | 500; color: string; text: string };

/** Every line of text on a card, and where it goes. */
export const cardTexts = ({ of, name, number, phone, address }: CardInfo): CardText[] => {
  const words = cardWords[of];
  const left = cardPhoto.x;
  const right = 424;
  const wide = CARD.width - 56 - right;
  const block = (x: number, y: number, label: string, value: string | null, width: number, sizes: [number, number][]): CardText[] => {
    const { size, lines } = fit(value ?? "–", width, sizes);
    return [
      { x, y, size: 24, weight: 400, color: cardInk.label, text: label },
      ...lines.map((text, index): CardText => ({ x, y: y + 14 + size + index * Math.round(size * 1.24), size, weight: 500, color: cardInk.text, text })),
    ];
  };
  const title = fit(name, wide, [[56, 1], [48, 1], [40, 2], [32, 2]]);
  const twoLines = title.lines.length > 1;
  return [
    { x: right, y: 104, size: 42, weight: 500, color: "#ffffff", text: words.title },
    { x: right, y: 143, size: 25, weight: 400, color: "#ffffff", text: "School Management System" },
    ...title.lines.map((text, index): CardText => ({ x: right, y: (twoLines ? 256 : 284) + index * Math.round(title.size * 1.16), size: title.size, weight: 500, color: cardInk.text, text })),
    ...block(right, 352, "Phone", phone, wide, [[34, 1], [28, 1]]),
    ...block(right, 458, "Address", address, wide, [[32, 2], [26, 3]]),
    ...block(left, 458, words.number, number, cardPhoto.size, [[40, 1], [32, 1], [26, 2], [22, 2]]),
  ];
};
