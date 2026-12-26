import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";

import type { DrawingName } from "@shared/drawings";
import { gradeFor, gradeLabel } from "@shared/format";
import type { Marks } from "@shared/marks";
import type { AttendanceStatus, RegisterStudent } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { Drawing } from "../components/drawing";
import { Brand, Logo } from "../components/logo";
import { Mark, Strip } from "../components/marks";
import { Meter } from "../components/meter";
import { Reveal } from "../components/motion";
import { MarkKey, RegisterGrid } from "../components/register";
import { ThemeSwitch } from "../components/theme-switch";
import { Card, buttonClass } from "../components/ui";
import { useSession } from "../lib/auth";

const letters: Record<string, AttendanceStatus> = { P: "PRESENT", A: "ABSENT", L: "LATE" };
const recent = (text: string) => [...text].map((letter) => letters[letter]!);

/** The last twelve school days, so the example always looks like this week. */
const schoolDays = () => {
  const days: string[] = [];
  const date = new Date();
  while (days.length < 12) {
    if (date.getDay() !== 0 && date.getDay() !== 6) days.unshift(date.toLocaleDateString("en-CA"));
    date.setDate(date.getDate() - 1);
  }
  return days;
};
const days = schoolDays();
const today = days.at(-1)!;

const sample: [string, string, string][] = [
  ["Ayesha Malik", "PPPPPLPPPPP", "P"],
  ["Hamza Sheikh", "PPAPPPPPPPP", "P"],
  ["Zainab Raza", "PPPPPPPPLPP", "P"],
  ["Usman Tariq", "APPAPPPAPAP", "A"],
  ["Fatima Noor", "PPPPPPPPPPP", "P"],
  ["Bilal Ahmed", "PLPPPAPPPPP", "P"],
  ["Mahnoor Ali", "PPPPPPPPPPP", "L"],
  ["Saad Qureshi", "PPPAPPPPAPP", "P"],
];
const students: RegisterStudent[] = sample.map(([name, past], index) => ({
  id: String(index),
  name,
  registrationNumber: `CS-${String(index + 1).padStart(2, "0")}`,
  marks: Object.fromEntries([...past].map((letter, day) => [days[day]!, letters[letter]!])),
  attended: [...past].filter((letter) => letter !== "A").length,
  classes: past.length,
}));

const Register = () => {
  const [marks, setMarks] = useState<Marks>(() => Object.fromEntries(sample.map(([, , now], index) => [index, letters[now]])));
  return (
    <figure className="overflow-hidden rounded-[20px] bg-card shadow-float ring-1 ring-line">
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule px-5 py-4 max-md:px-4">
        <span className="font-medium">Database Systems</span>
        <span className="font-mono text-[13px] text-muted">CS-301</span>
        <span className="ml-auto text-[13px] text-muted max-lg:hidden">An example. Click today's column to mark it</span>
        <MarkKey />
      </figcaption>
      <RegisterGrid days={days} date={today} students={students} marks={marks} minimum={75} drawIn onMark={(id, status) => setMarks((all) => ({ ...all, [id]: status }))} />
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
                  className="h-9 w-16 rounded-lg bg-card px-3 text-right font-mono ring-1 ring-line focus:outline-2 focus:outline-accent max-md:text-base"
                />
              </td>
              <td className={`w-12 text-right font-mono ${valid && gradeFor(value, 100) === "F" ? "text-danger-text" : ""}`}>{valid ? gradeLabel(gradeFor(value, 100)) : "–"}</td>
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
          <span className="tnum font-mono text-lg">{minimum}%</span>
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
              <span className={`tnum w-10 text-right font-mono text-[13px] transition-colors duration-200 ${short ? "text-danger-text" : ""}`}>{rate}%</span>
            </li>
          );
        })}
      </ul>
    </>
  );
};

const access: [string, boolean, boolean, boolean][] = [
  ["Names, attendance and marks", true, false, false],
  ["How many records there are", true, false, true],
  ["Download and clear", true, false, false],
];

/** Who can see what, as enforced by the API. */
const Access = () => (
  <table className="w-full text-sm">
    <thead>
      <tr className="border-b border-rule text-[13px] text-muted">
        <th className="h-10 text-left font-normal">Your workspace</th>
        <th className="w-18 font-normal">You</th>
        <th className="w-18 font-normal">Others</th>
        <th className="w-18 font-normal">Admins</th>
      </tr>
    </thead>
    <tbody>
      {access.map(([label, ...allowed]) => (
        <tr key={label} className="border-b border-rule last:border-0">
          <th scope="row" className="h-13 pr-3 text-left font-normal">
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

/** Drawings have room around them. This lines their left edge up with the words below. */
const edges: Partial<Record<DrawingName, string>> = { calendar: "-ml-9", marksheet: "-ml-12", school: "-ml-8" };

/** Words and a drawing on one side, something to try on the other. */
const Feature = ({ title, text, drawing, flipped, children }: { title: string; text: string; drawing: DrawingName; flipped?: boolean; children: ReactNode }) => (
  <Reveal>
    <section
      className={`mx-auto grid max-w-[1200px] gap-x-20 gap-y-10 px-6 py-16 max-md:px-4 max-md:py-10 lg:items-center ${flipped ? "lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"}`}
    >
      <div className={`rise ${flipped ? "lg:order-last" : ""}`}>
        <Drawing name={drawing} className={`mb-8 w-52 ${edges[drawing]}`} />
        <h2 className="text-[32px] leading-[38px] font-medium tracking-[-0.015em] max-md:text-[28px] max-md:leading-[34px]">{title}</h2>
        <p className="mt-3 max-w-[46ch] text-base leading-6 text-text-2">{text}</p>
      </div>
      <Card className="rise p-6! max-sm:p-4!">{children}</Card>
    </section>
  </Reveal>
);

export const Landing = () => {
  const { data: session } = useSession();
  useEffect(() => {
    document.title = "Academic: attendance and results for your classes";
  }, []);

  const start = session ? (
    <Link to="/overview" className={buttonClass("primary", true)}>
      Open your workspace
    </Link>
  ) : (
    <Link to="/sign-up" className={buttonClass("primary", true)}>
      Create account
    </Link>
  );

  return (
    <>
      <header className="mx-auto flex h-18 max-w-[1200px] items-center gap-4 px-6 max-md:gap-2 max-md:px-4">
        <Link to="/" className="mr-auto rounded-lg">
          <Brand />
        </Link>
        <ThemeSwitch className="max-md:size-11!" />
        {session ? (
          <Link to="/overview" className={buttonClass("secondary")}>
            Overview
          </Link>
        ) : (
          <Link to="/sign-in" className="rounded text-text-2 transition-colors duration-150 hover:text-text">
            Sign in
          </Link>
        )}
      </header>

      <main>
        <section className="mx-auto max-w-[1200px] px-6 pt-10 max-md:px-4 max-md:pt-6">
          <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="rise">
              <h1 className="max-w-[17ch] text-[56px] leading-[60px] font-medium tracking-[-0.025em] text-balance max-md:text-[36px] max-md:leading-[42px]">
                Attendance and results, kept like a good register
              </h1>
              <p className="mt-5 max-w-[52ch] text-lg leading-7 text-text-2 max-md:text-base max-md:leading-6">
                Mark a whole class on one page, enter results once, and see which students are falling behind while there is still time to help.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {start}
                {!session && (
                  <Link to="/sign-in" className={buttonClass("secondary", true)}>
                    Sign in
                  </Link>
                )}
              </div>
            </div>
            <Drawing name="graduate" className="mx-auto w-full max-w-105 max-lg:max-w-64 max-lg:justify-self-start" delay={400} />
          </div>
          <Reveal className="mt-12 max-md:mt-10">
            <Register />
          </Reveal>
        </section>

        <div className="mt-20 rounded-t-[32px] bg-page py-12 max-md:mt-12">
          <Feature
            drawing="calendar"
            title="Notice absences early"
            text="Set your own minimum attendance. Anyone who drops below it is listed with their last twelve classes, so a bad week looks different from a bad term. Move the slider to try it."
          >
            <Minimum />
          </Feature>
          <Feature
            flipped
            drawing="marksheet"
            title="Grades work themselves out"
            text="Type the marks for a class and the grades appear beside them. Change a mark here to see it."
          >
            <Marksheet />
          </Feature>
          <Feature
            drawing="school"
            title="Your records stay yours"
            text="Every account has its own private workspace, ready as soon as you sign up. Download everything or delete it whenever you like."
          >
            <Access />
          </Feature>

          <Reveal>
            <section className="mx-auto grid max-w-[1200px] justify-items-start gap-x-20 gap-y-8 px-6 py-16 max-md:px-4 max-md:py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
              <Logo className="rise w-56 max-md:w-40" />
              <div className="rise">
                <h2 className="text-[32px] leading-[38px] font-medium tracking-[-0.015em] max-md:text-[28px] max-md:leading-[34px]">Look around with an example term</h2>
                <p className="mt-3 mb-7 max-w-[46ch] text-base leading-6 text-text-2">
                  One press fills a new workspace with sample students, registers and results. Clear it when you're ready to add your own.
                </p>
                {start}
              </div>
            </section>
          </Reveal>
        </div>
      </main>

      <footer className="border-t border-line bg-page">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-6 py-8 text-sm text-text-2 max-md:px-4">
          <span className="mr-auto">Academic, a student management system</span>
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
