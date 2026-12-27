import { type ReactNode, useEffect, useState } from "react";

import { portals } from "@shared/portals";
import { allowanceLine, rateOf } from "@shared/student";
import type { AttendanceStatus, Portal } from "@shared/types";
import { type PhotoName, photos } from "../photos";
import { PersonLine } from "./avatar";
import { Mark } from "./marks";
import { Meter } from "./meter";
import { Photo } from "./photo";
import { useTitle } from "./ui";

/** Every portal has one photograph, used wherever it is offered or opened. */
export const portalPhoto: Record<Portal, { name: PhotoName; position: string; tile: string }> = {
  student: { name: "archway", position: "42% 60%", tile: "50% 55%" },
  teacher: { name: "lecturer", position: "82% 50%", tile: "80% 70%" },
  hod: { name: "columns", position: "62% 50%", tile: "70% 60%" },
  admin: { name: "library", position: "50% 60%", tile: "50% 60%" },
};

/** Choosing a portal by its photograph. Radio buttons underneath, so the arrow keys work. */
export const PortalPicker = ({ options, value, onChange }: { options: Portal[]; value: Portal; onChange: (portal: Portal) => void }) => (
  <fieldset>
    <legend className="sr-only">Portal</legend>
    <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((portal) => {
        const { name, tile } = portalPhoto[portal];
        const chosen = portal === value;
        return (
          <label
            key={portal}
            className={`group relative block cursor-pointer overflow-hidden rounded-[20px] bg-control transition-shadow duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent ${
              chosen ? "ring-2 ring-text" : "hover:bg-bar"
            }`}
          >
            <input type="radio" name="portal" value={portal} checked={chosen} onChange={() => onChange(portal)} className="sr-only" />
            <span className="block h-18 overflow-hidden">
              <img
                src={photos[name].src}
                alt=""
                className={`photo size-full object-cover transition-opacity duration-200 ${chosen ? "" : "opacity-80 group-hover:opacity-100"}`}
                style={{ objectPosition: tile }}
              />
            </span>
            {chosen && (
              <span className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-card shadow-float" aria-hidden>
                <Mark status="PRESENT" size={18} drawn />
              </span>
            )}
            <span className={`block py-2 text-center text-sm transition-colors duration-150 ${chosen ? "font-medium" : "text-text-2"}`}>{portals[portal].label}</span>
          </label>
        );
      })}
    </div>
  </fieldset>
);

const term: AttendanceStatus[] = ["PRESENT", "PRESENT", "PRESENT", "LATE", "PRESENT", "ABSENT", "PRESENT", "PRESENT", "PRESENT", "PRESENT"];
const termCounts = { present: 8, late: 1, absent: 1 };
const today: [string, AttendanceStatus][] = [
  ["Ayesha Malik", "PRESENT"],
  ["Hamza Sheikh", "LATE"],
  ["Usman Tariq", "ABSENT"],
];
const people: [string, number][] = [
  ["Students", 184],
  ["Teachers", 12],
  ["HODs", 4],
];
const teaching: [subject: string, teacher: string][] = [
  ["Database Systems", "Dr. Nadia Aslam"],
  ["Operating Systems", "Imran Rafiq"],
  ["Data Structures", "Dr. Salman Akhtar"],
];

const Slip = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <div className="rise surface rounded-3xl p-5 shadow-float">
    <p className="mb-3 flex items-baseline gap-3">
      <span className="mr-auto truncate font-medium">{title}</span>
      <span className="tnum text-text-2">{note}</span>
    </p>
    {children}
  </div>
);

/** A corner of each portal, lying on its photograph. */
const slips: Record<Portal, () => ReactNode> = {
  student: () => (
    <Slip title="Database Systems" note={`${rateOf(termCounts)}%`}>
      <span className="flex justify-between border-y border-rule py-2">
        {term.map((status, index) => (
          <Mark key={index} status={status} size={20} drawn delay={260 + index * 70} />
        ))}
      </span>
      <p className="mt-3 text-[13px] leading-5 text-text-2">{allowanceLine(termCounts, 75)}</p>
    </Slip>
  ),
  teacher: () => (
    <Slip title="Operating Systems" note="CS-303">
      <ul>
        {today.map(([name, status], index) => (
          <li key={name} className="flex h-11 items-center border-t border-rule">
            <span className="mr-auto">
              <PersonLine person={{ id: name, name }} size={28}>
                {name}
              </PersonLine>
            </span>
            <Mark status={status} drawn delay={320 + index * 160} />
          </li>
        ))}
      </ul>
    </Slip>
  ),
  hod: () => (
    <Slip title="Semester 5" note="BSCS">
      <ul>
        {teaching.map(([subject, name]) => (
          <li key={subject} className="flex min-h-13 items-center border-t border-rule">
            <PersonLine person={{ id: name, name }} size={28}>
              <span className="block truncate leading-5">{subject}</span>
              <span className="block truncate text-[13px] leading-4 text-text-2">{name}</span>
            </PersonLine>
          </li>
        ))}
      </ul>
    </Slip>
  ),
  admin: () => (
    <Slip title="Accounts" note={String(people.reduce((sum, [, count]) => sum + count, 0))}>
      <ul className="space-y-2.5">
        {people.map(([label, count], index) => (
          <li key={label} className="flex items-center gap-3 text-sm">
            <span className="w-18 text-text-2">{label}</span>
            <Meter value={Math.max(3, (count / people[0]![1]) * 100)} delay={200 + index * 90} className="flex-1" />
            <span className="tnum w-8 text-right">{count}</span>
          </li>
        ))}
      </ul>
    </Slip>
  ),
};

/** The photograph beside a form. Choosing another portal fades from one to the next. */
export const PortalScene = ({ portal }: { portal: Portal | null }) => {
  const { name, position } = portal ? portalPhoto[portal] : { name: "campus" as const, position: "50% 50%" };
  const [seen, setSeen] = useState([{ name, position }]);
  if (!seen.some((photo) => photo.name === name)) setSeen([...seen, { name, position }]);

  // The others are fetched ahead, so a change never shows an empty frame.
  const choosing = portal !== null;
  useEffect(() => {
    if (!choosing) return;
    for (const { name: other } of Object.values(portalPhoto)) {
      const image = new Image();
      image.sizes = "50vw";
      image.srcset = photos[other].srcSet;
    }
  }, [choosing]);

  const Example = portal && slips[portal];
  return (
    <>
      {seen.map((photo) => (
        <Photo
          key={photo.name}
          first
          name={photo.name}
          alt=""
          sizes="(min-width: 640px) 50vw, 100vw"
          position={photo.position}
          className={`fade-in absolute! inset-0 transition-opacity duration-500 ${photo.name === name ? "" : "opacity-0"}`}
        />
      ))}
      {Example && (
        <div key={portal} className="absolute inset-x-4 bottom-4 max-w-88 max-sm:hidden lg:inset-x-6 lg:bottom-6">
          <Example />
        </div>
      )}
    </>
  );
};

/** The top of a portal's front page: its photograph, with the title on a card. */
export const Banner = ({ portal, title, note, lead, children }: { portal: Portal; title: string; note?: ReactNode; lead?: ReactNode; children?: ReactNode }) => {
  useTitle(title);
  const { name, position } = portalPhoto[portal];
  return (
    <header className="relative">
      <Photo first name={name} alt="" sizes="(min-width: 1280px) 640px, 100vw" position={position} className="h-72 rounded-[28px] max-sm:h-52 max-sm:rounded-3xl" />
      <div className="rise surface absolute inset-x-3 bottom-3 flex sm:max-w-150 flex-wrap items-center gap-x-4 gap-y-3 rounded-[20px] p-4 shadow-float">
        {lead}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl leading-7 font-medium tracking-[-0.02em]">{title}</h1>
          {note && <p className="mt-0.5 text-sm text-text-2">{note}</p>}
        </div>
        {children}
      </div>
    </header>
  );
};
