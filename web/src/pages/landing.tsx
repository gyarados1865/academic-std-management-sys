import { useEffect, useState } from "react";
import { Link } from "react-router";

import { gradeFor, gradeLabel } from "@shared/format";
import type { Marks } from "@shared/marks";
import type { AttendanceStatus, RegisterStudent } from "@shared/types";
import { Brand, Mark, Strip } from "../components/marks";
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
    <figure className="overflow-hidden rounded-t-2xl bg-card shadow-float ring-1 ring-line">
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
              <td className="h-14">{name}</td>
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

const falling: [string, string, number][] = [
  ["Usman Tariq", "PAPAPPLAPAPA", 64],
  ["Rabia Hassan", "PPAPAAPPLPAP", 68],
  ["Noor Fatima", "PPAPPAPPAPPP", 73],
];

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
        <section className="mx-auto max-w-[1200px] px-6 pt-14 max-md:px-4 max-md:pt-8">
          <h1 className="max-w-[17ch] text-[56px] leading-[60px] font-medium tracking-[-0.025em] text-balance max-md:text-[36px] max-md:leading-[42px]">
            Attendance and results, kept like a good register
          </h1>
          <p className="mt-5 max-w-[56ch] text-lg leading-7 text-text-2 max-md:text-base max-md:leading-6">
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
          <div className="mt-14 max-md:mt-10">
            <Register />
          </div>
        </section>

        <div className="border-t border-line bg-deep">
          <section className="mx-auto grid max-w-[1200px] gap-x-16 gap-y-10 px-6 py-24 max-md:px-4 max-md:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
            <div>
              <h2 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">Notice absences early</h2>
              <p className="mt-3 max-w-[46ch] text-text-2">
                Set your own minimum attendance. Anyone who drops below it is listed with their last twelve classes, so a bad week looks different from a bad term.
              </p>
            </div>
            <Card>
              <p className="mb-2 font-medium">Below 75% attendance</p>
              <ul>
                {falling.map(([name, marks, rate]) => (
                  <li key={name} className="flex h-12 items-center gap-4 border-b border-rule last:border-0">
                    <span className="mr-auto">{name}</span>
                    <Strip recent={recent(marks)} />
                    <span className="tnum w-10 text-right font-mono text-[13px]">{rate}%</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>

          <section className="mx-auto grid max-w-[1200px] gap-x-16 gap-y-10 px-6 pb-24 max-md:px-4 max-md:pb-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
            <Card className="lg:order-first">
              <Marksheet />
            </Card>
            <div className="max-lg:order-first">
              <h2 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">Grades work themselves out</h2>
              <p className="mt-3 max-w-[46ch] text-text-2">Type the marks for a class and the grades appear beside them. Change a mark here to see it.</p>
            </div>
          </section>

          <section className="mx-auto grid max-w-[1200px] gap-x-16 gap-y-10 px-6 pb-24 max-md:px-4 max-md:pb-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
            <div>
              <h2 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">Your records stay yours</h2>
              <p className="mt-3 max-w-[46ch] text-text-2">
                Every account has its own private workspace, ready as soon as you sign up. Download everything or delete it whenever you like.
              </p>
            </div>
            <Card>
              <Access />
            </Card>
          </section>
        </div>
      </main>

      <footer className="border-t border-line">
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
