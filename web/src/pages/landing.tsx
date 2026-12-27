import { ArrowRight } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";

import type { DrawingName } from "@shared/drawings";
import { gradeFor, gradeLabel, statusLabel } from "@shared/format";
import { STATUSES, attendanceRate } from "@shared/marks";
import { PUBLIC_PORTALS, portalName, portals } from "@shared/portals";
import type { AttendanceStatus, Portal } from "@shared/types";
import { AdminDoor } from "../components/admin-door";
import { Avatar, PersonLine } from "../components/avatar";
import { Drawing } from "../components/drawing";
import { Brand, Logo } from "../components/logo";
import { Mark, Strip } from "../components/marks";
import { Meter } from "../components/meter";
import { Reveal } from "../components/motion";
import { Photo } from "../components/photo";
import { portalPhoto } from "../components/portal";
import { ThemeSwitch } from "../components/theme-switch";
import { Card, buttonClass } from "../components/ui";
import { useSession } from "../lib/auth";
import type { PhotoName } from "../photos";

const letters: Record<string, AttendanceStatus> = { P: "PRESENT", A: "ABSENT", L: "LATE" };
const recent = (text: string) => [...text].map((letter) => letters[letter]!);

/** Where each student sits in the photograph, in percent, and the mark they start with. */
const seats: [left: number, top: number, status: AttendanceStatus][] = [
  [24.6, 75, "PRESENT"],
  [37.2, 64, "PRESENT"],
  [50, 46.5, "PRESENT"],
  [53.5, 81, "LATE"],
  [70.5, 66, "PRESENT"],
  [71, 38.5, "ABSENT"],
  [90.5, 63, "PRESENT"],
];

/** A photograph of a class, with a mark on every student. Pressing one changes it. */
const ClassPhoto = () => {
  const [marks, setMarks] = useState(() => seats.map(([, , status]) => status));
  const [touched, setTouched] = useState(false);
  const count = (status: AttendanceStatus) => marks.filter((mark) => mark === status).length;
  const next = (index: number) => {
    setTouched(true);
    setMarks(marks.map((mark, seat) => (seat === index ? STATUSES[(STATUSES.indexOf(mark) + 1) % STATUSES.length]! : mark)));
  };
  return (
    <figure className="relative h-full">
      <Photo first name="class" alt="A teacher talking to seven students in a lecture hall" sizes="(min-width: 1024px) 840px, 100vw" className="aspect-3/2 h-full w-full rounded-[28px] max-sm:rounded-3xl">
        {seats.map(([left, top], index) => {
          const status = marks[index]!;
          return (
            <button
              key={index}
              type="button"
              aria-label={`Student ${index + 1}: ${statusLabel[status]}. Press to change`}
              onClick={() => next(index)}
              className="rise absolute grid size-10 -translate-1/2 place-items-center rounded-full bg-card/95 shadow-float transition-[scale] duration-150 hover:scale-110 active:scale-95 after:absolute after:-inset-1 max-sm:size-8"
              style={{ left: `${left}%`, top: `${top}%`, "--delay": `${touched ? 0 : 500 + index * 110}ms` } as CSSProperties}
            >
              <Mark key={status} status={status} drawn delay={touched ? 0 : 620 + index * 110} size={22} />
            </button>
          );
        })}
      </Photo>
      <figcaption className="surface absolute top-3 left-3 flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-[13px] leading-5 max-sm:static max-sm:mt-3 max-sm:rounded-3xl">
        <span className="rounded-full bg-pill px-3 py-1 text-sm font-medium text-on-pill" aria-live="polite">
          {attendanceRate(marks.map((status) => ({ status })))}%<span className="sr-only"> attended</span>
        </span>
        {touched ? (
          <span className="tnum">
            {count("PRESENT")} present, {count("LATE")} late, {count("ABSENT")} absent
          </span>
        ) : (
          "Press a student to change their mark"
        )}
      </figcaption>
    </figure>
  );
};

const Marksheet = () => {
  const [scores, setScores] = useState<Record<string, string>>({ "Ayesha Malik": "87", "Hamza Sheikh": "74", "Usman Tariq": "46" });
  return (
    <table className="w-full">
      <thead className="sr-only">
        <tr>
          <th>Student</th>
          <th>Marks out of 100</th>
          <th>Grade</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(scores).map(([name, score]) => {
          const value = Number(score);
          const valid = score !== "" && value <= 100;
          return (
            <tr key={name} className="border-b border-rule last:border-0">
              <td className="h-14">
                <PersonLine person={{ id: name, name }} size={32}>
                  {name}
                </PersonLine>
              </td>
              <td className="w-20">
                <input
                  aria-label={`Marks for ${name}`}
                  inputMode="numeric"
                  value={score}
                  onChange={(event) => setScores({ ...scores, [name]: event.target.value.replace(/\D/g, "").slice(0, 3) })}
                  className="tnum h-10 w-18 rounded-xl bg-control px-3 text-right ring-1 ring-line focus:outline-2 focus:outline-accent max-md:text-base"
                />
              </td>
              <td className={`tnum w-12 text-right font-medium ${valid && gradeFor(value, 100) === "F" ? "text-danger-text" : ""}`}>{valid ? gradeLabel(gradeFor(value, 100)) : "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

const attending: [string, string, number][] = [
  ["Usman Tariq", "PAPAPPLAPAPA", 64],
  ["Rabia Hassan", "PPAPAAPPLPAP", 68],
  ["Noor Fatima", "PPAPPAPPAPPP", 73],
  ["Saad Qureshi", "PPPAPPPPAPPP", 79],
  ["Bilal Ahmed", "PLPPPPPPAPPP", 84],
  ["Zainab Raza", "PPPPPPPPLPPP", 91],
  ["Mahnoor Ali", "PPPPPPPPPPPP", 96],
];

/** Moving the minimum shows who falls below it. */
const Minimum = () => {
  const [minimum, setMinimum] = useState(75);
  const below = attending.filter(([, , rate]) => rate < minimum).length;
  return (
    <>
      <label className="block">
        <span className="flex items-baseline gap-3">
          <span className="mr-auto font-medium">Minimum attendance</span>
          <span className="text-[28px] leading-8 font-medium tracking-[-0.03em]">{minimum}%</span>
        </span>
        <input type="range" min={50} max={95} value={minimum} onChange={(event) => setMinimum(Number(event.target.value))} className="mt-3 block w-full" />
      </label>
      <p className="tnum mt-3 mb-2 border-b border-rule pb-4 text-sm text-text-2" aria-live="polite">
        {below === 0 ? "Everyone is above it" : `${below} of ${attending.length} students ${below === 1 ? "is" : "are"} below it`}
      </p>
      <ul>
        {attending.map(([name, marks, rate], index) => {
          const short = rate < minimum;
          return (
            <li key={name} className={`flex h-12 items-center gap-4 transition-opacity duration-200 ${short ? "" : "opacity-70"}`}>
              <span className="min-w-0 flex-1">
                <PersonLine person={{ id: name, name }} size={32}>
                  <span className="block truncate">{name}</span>
                </PersonLine>
              </span>
              <span className="max-sm:hidden">
                <Strip recent={recent(marks)} />
              </span>
              <Meter value={rate} tone={short ? "absent" : "present"} minimum={minimum} delay={index * 60} className="w-28 max-sm:w-20" />
              <span className={`tnum w-10 text-right transition-colors duration-200 ${short ? "text-danger-text" : ""}`}>{rate}%</span>
            </li>
          );
        })}
      </ul>
    </>
  );
};

const access: [string, ...boolean[]][] = [
  ["Courses, semesters and subjects", true, false, false, true],
  ["Marks of a whole class", true, true, false, true],
  ["One student's own marks", true, true, true, true],
  ["Changing any of it", true, true, false, false],
];

/** Who can see what, as enforced by the API. */
const Access = () => (
  <table className="w-full text-sm">
    <thead>
      <tr className="border-b border-rule text-[13px] text-muted">
        <th className="h-10 text-left font-normal">In a department</th>
        {["HOD", "Teacher", "Student", "Admin"].map((name) => (
          <th key={name} className="w-18 font-normal max-sm:w-13 max-sm:text-xs">
            {name}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {access.map(([label, ...allowed]) => (
        <tr key={label} className="border-b border-rule last:border-0">
          <th scope="row" className="h-13 py-2.5 pr-3 text-left font-normal">
            {label}
          </th>
          {allowed.map((yes, index) => (
            <td key={index}>
              <span className="grid place-items-center" role="img" aria-label={yes ? "Yes" : "No"}>
                <span aria-hidden>
                  <Mark status={yes ? "PRESENT" : "ABSENT"} size={20} />
                </span>
              </span>
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

/** The three ways in, each with its photograph. */
const Portals = () => (
  <Reveal>
    <section className="mx-auto max-w-[1440px] px-3 py-16 max-md:px-4 max-md:py-10">
      <h2 className="px-1 text-[38px] leading-[44px] font-medium tracking-[-0.035em] text-balance max-md:text-[30px] max-md:leading-9">One register, seen from three sides</h2>
      <p className="mt-3 max-w-[60ch] px-1 text-base leading-6 text-text-2">An admin opens each department and picks a teacher as its head. The head sets up the courses and lets students in, teachers mark, and students see it straight away.</p>
      <ul className="mt-8 grid gap-3.5 sm:grid-cols-3">
        {PUBLIC_PORTALS.map((portal, index) => (
          <li key={portal} className="rise" style={{ "--delay": `${index * 90}ms` } as CSSProperties}>
            <Link to={`/sign-in?portal=${portal}`} className="group surface block h-full overflow-hidden rounded-[28px] max-sm:rounded-3xl">
              <Photo name={portalPhoto[portal].name} alt="" position={portalPhoto[portal].position} sizes="(min-width: 640px) 470px, 100vw" className="aspect-3/2 max-sm:aspect-2/1" />
              <span className="flex items-center gap-4 p-5 max-sm:p-4">
                <span className="mr-auto min-w-0">
                  <span className="block text-lg leading-7 font-medium">{portals[portal].label}</span>
                  <span className="block text-sm text-text-2">{portals[portal].does}</span>
                </span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised transition-colors duration-150 group-hover:bg-pill group-hover:text-on-pill">
                  <ArrowRight size={20} strokeWidth={1.5} aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  </Reveal>
);

type Picture = { name: PhotoName; alt: string; position?: string };

/** Words and a picture on one side, something to try on the other. */
const Feature = ({
  title,
  text,
  drawing,
  photo,
  flipped,
  children,
}: {
  title: string;
  text: string;
  drawing: DrawingName;
  photo?: Picture;
  flipped?: boolean;
  children: ReactNode;
}) => (
  <Reveal>
    <section
      className={`mx-auto grid max-w-[1280px] gap-x-20 gap-y-10 px-6 py-16 max-md:px-4 max-md:py-10 lg:items-center ${flipped ? "lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"}`}
    >
      <div className={`rise ${flipped ? "lg:order-last" : ""}`}>
        {photo ? (
          <div className="relative mb-12">
            <Photo {...photo} sizes="(min-width: 1024px) 480px, 100vw" className="aspect-3/2 rounded-[28px] max-sm:rounded-3xl" />
            <span className="absolute -right-3 -bottom-7 surface rounded-3xl p-2.5 shadow-float max-md:right-3">
              <Drawing name={drawing} className="w-28 max-md:w-24" />
            </span>
          </div>
        ) : (
          <Drawing name={drawing} className="mb-8 -ml-8 w-52" />
        )}
        <h2 className="text-[38px] leading-[44px] font-medium tracking-[-0.035em] text-balance max-md:text-[30px] max-md:leading-9">{title}</h2>
        <p className="mt-3 max-w-[46ch] text-base leading-6 text-text-2">{text}</p>
      </div>
      <Card className="rise p-7! max-sm:p-5!">{children}</Card>
    </section>
  </Reveal>
);

export const Landing = () => {
  const { data: session } = useSession();
  useEffect(() => {
    document.title = "SMS: student management for attendance and results";
  }, []);

  const role = (session?.user.role ?? "student") as Portal;
  const home = portals[role].home;
  const [way, wayLabel] = session ? [home, `Open your ${portalName[role]} portal`] : ["/sign-up", "Create account"];

  return (
    <>
      <header className="mx-auto max-w-[1440px] px-4 lg:px-3 lg:pt-3">
        <div className="flex h-17 items-center gap-2 lg:surface lg:h-18 lg:rounded-[28px] lg:pr-3.5 lg:pl-4">
          <Link to="/" className="mr-auto rounded-full">
            <Brand />
          </Link>
          {!session && <AdminDoor className="size-10.5!" />}
          <ThemeSwitch className="size-10.5! bg-control text-text! hover:bg-bar!" />
          {session ? (
            <Link
              to={home}
              aria-label={`Your portal, ${session.user.name}, signed in as ${portals[role].label}`}
              className="flex h-10.5 items-center gap-2.5 rounded-full bg-control pr-4 transition-colors duration-150 hover:bg-bar"
            >
              <Avatar person={{ id: session.user.id, name: session.user.name, photoId: session.user.photoId, from: "self" }} size={42} />
              <span className="leading-[17px]">
                <span className="block max-w-36 truncate text-sm font-medium max-sm:hidden">{session.user.name}</span>
                <span className="block text-[13px] text-text-2">{portals[role].label}</span>
              </span>
            </Link>
          ) : (
            <Link to="/sign-in" className={`${buttonClass("secondary")} h-10.5!`}>
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[1440px] px-4 lg:px-3 lg:pt-3.5">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="hero-page hero flex flex-col rounded-[28px] p-9 max-xl:p-7 max-sm:rounded-3xl max-sm:p-6">
              <h1 className="rise max-w-[15ch] text-[54px] leading-[56px] font-medium tracking-[-0.045em] text-balance max-xl:text-[42px] max-xl:leading-[45px] max-sm:text-[36px] max-sm:leading-10">
                Attendance and results, kept like a good register
              </h1>
              <p className="rise mt-5 max-w-[42ch] text-[17px] leading-[26px] max-sm:text-base max-sm:leading-6">
                Mark a whole class on one page, enter results once, and see which students are falling behind while there is still time to help.
              </p>
              <div className="mt-auto flex flex-wrap gap-3 pt-10 max-sm:pt-8">
                <Link to={way} className="inline-flex h-12 items-center rounded-full bg-white px-6 font-medium text-[#17181a] transition-colors duration-150 hover:bg-[#ffe9df]">
                  {wayLabel}
                </Link>
                {!session && (
                  <Link to="/sign-in" className="hero-control inline-flex h-12 items-center rounded-full px-6 font-medium">
                    Sign in
                  </Link>
                )}
              </div>
            </div>
            <ClassPhoto />
          </div>
        </section>

        <div className="py-10 max-md:py-4">
          <Portals />
          <Feature
            drawing="calendar"
            photo={{ name: "classroom", alt: "An empty classroom with a green board" }}
            title="Notice absences early"
            text="Each department sets its own minimum attendance. Anyone who drops below it is listed with their last twelve classes, so a bad week looks different from a bad term. Move the slider to try it."
          >
            <Minimum />
          </Feature>
          <Feature
            flipped
            drawing="marksheet"
            photo={{ name: "marking", alt: "A hand writing in a notebook with a red pen" }}
            title="Grades work themselves out"
            text="Type the marks for a class and the grades appear beside them. Change a mark here to see it."
          >
            <Marksheet />
          </Feature>
          <Feature
            drawing="school"
            title="Everyone sees only their part"
            text="A department belongs to its head. Teachers reach the subjects they were given, students only their own attendance and marks. Admins approve accounts and can look at everything, without changing a mark."
          >
            <Access />
          </Feature>

          <Reveal>
            <section className="mx-auto max-w-[1440px] px-4 py-12 max-md:py-8 lg:px-3">
              <div className="surface grid gap-3.5 rounded-[36px] p-3.5 max-sm:rounded-[28px] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                <Photo name="graduation" alt="Seven graduates throwing their caps at sunset" sizes="(min-width: 1024px) 800px, 100vw" className="rise aspect-3/2 rounded-3xl lg:aspect-auto lg:h-full" />
                <div className="rise flex flex-col justify-center p-10 max-xl:p-7 max-sm:p-4">
                  <Logo className="mb-8 w-52 max-md:w-40" />
                  <h2 className="text-[38px] leading-[44px] font-medium tracking-[-0.035em] text-balance max-md:text-[30px] max-md:leading-9">Look around with an example term</h2>
                  <p className="mt-3 mb-7 max-w-[46ch] text-base leading-6 text-pretty text-text-2">
                    One press fills a new department with sample teachers, students, registers and results. Clear it when you're ready to add your own.
                  </p>
                  <Link to={way} className={`${buttonClass("primary", true)} self-start`}>
                    {wayLabel}
                  </Link>
                </div>
              </div>
            </section>
          </Reveal>
        </div>
      </main>

      <footer>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-3 px-4 pt-2 pb-8 text-sm text-text-2 lg:px-4">
          <span className="mr-auto">SMS, a student management system</span>
          <a href="/api/docs" className="rounded hover:text-text">
            API reference
          </a>
          <a href="https://github.com/gyarados1865/academic-std-management-sys" className="rounded hover:text-text">
            Source code
          </a>
        </div>
      </footer>
    </>
  );
};
