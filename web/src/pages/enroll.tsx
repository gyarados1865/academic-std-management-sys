import { useQuery } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { useState } from "react";

import { genders } from "@shared/resources";
import { requestPlace } from "@shared/student";
import type { Id, OpenSemester, Programme, StudentHome } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { CardHead } from "../components/board";
import { WaitingRequest } from "../components/join-department";
import { form } from "../components/section";
import { Button, Card, Empty, Failed, Loading, Notice, PageHeader, Select, StatusDot, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useOwnRequest, useStudentHome, useSubmit } from "../lib/hooks";

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;
const hoursIn = ({ subjects }: OpenSemester) => subjects.reduce((sum, { creditHours }) => sum + creditHours, 0);

/** What comes with a semester: every subject, and who teaches it. */
const Subjects = ({ semester }: { semester: OpenSemester }) => (
  <Card>
    <CardHead title={`What you'll take in ${semester.name}`} note={semester.subjects.length ? `${plural(semester.subjects.length, "subject")}, ${plural(hoursIn(semester), "credit hour")}` : undefined} />
    {semester.subjects.length ? (
      <ul>
        {semester.subjects.map(({ id, name, code, creditHours, teacher }) => (
          <li key={id} className="flex min-h-16 items-center gap-4 border-b border-rule py-2.5 last:border-0 last:pb-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{name}</span>
              <span className="block text-[13px] leading-5 text-muted">
                {code}, {plural(creditHours, "credit hour")}
              </span>
            </span>
            <span className="min-w-0 max-w-1/2 text-sm">
              {teacher ? (
                <PersonLine person={{ id: teacher, name: teacher }} size={28}>
                  {teacher}
                </PersonLine>
              ) : (
                <span className="text-muted">No teacher yet</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="py-8 text-center text-sm text-muted">Its subjects aren't chosen yet. You get them as soon as they are</p>
    )}
  </Card>
);

const Choose = ({ programmes, home, declinedId }: { programmes: Programme[]; home: StudentHome; declinedId?: Id }) => {
  const toast = useToast();
  const [departmentId, setDepartmentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [gender, setGender] = useState("");

  const mine = new Set(home.records.map(({ semester }) => semester?.id));
  const department = programmes.find(({ id }) => id === departmentId) ?? programmes.find(({ known }) => known) ?? programmes[0]!;
  const course = department.courses.find(({ id }) => id === courseId) ?? department.courses[0]!;
  const semester = course.semesters.find(({ id }) => id === semesterId) ?? course.semesters.find(({ id }) => !mine.has(id) && id !== declinedId) ?? course.semesters[0]!;
  const settled = mine.has(semester.id) || semester.id === declinedId;

  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/student/request", { method: "POST", body: { semesterId: semester.id, ...(!department.known && { gender }) } });
    await queryClient.invalidateQueries({ queryKey: ["own-request"] });
    toast("Request sent", { saved: true });
  });

  return (
    <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card>
        <form {...form(submit)} className="space-y-5">
          <Select label="Department" value={department.id} onChange={(event) => setDepartmentId(event.target.value)} hint={`Headed by ${department.head}`}>
            {programmes.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Select label="Course" value={course.id} onChange={(event) => setCourseId(event.target.value)} hint={plural(course.durationYears, "year")}>
            {department.courses.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <fieldset>
            <legend className="mb-1.5 text-sm text-text-2">Semester</legend>
            <div className="space-y-2">
              {course.semesters.map((row) => {
                const chosen = row.id === semester.id;
                return (
                  <label
                    key={row.id}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[20px] px-4 py-2 transition-shadow duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                      chosen ? "bg-raised ring-2 ring-text" : "ring-1 ring-line hover:ring-muted/60"
                    }`}
                  >
                    <input type="radio" name="semester" value={row.id} checked={chosen} onChange={() => setSemesterId(row.id)} className="sr-only" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{row.name}</span>
                      <span className="block text-[13px] leading-5 text-muted">{plural(row.subjects.length, "subject")}</span>
                    </span>
                    {mine.has(row.id) ? (
                      <StatusDot tone="green">You're here</StatusDot>
                    ) : row.id === declinedId ? (
                      <StatusDot tone="red">Declined</StatusDot>
                    ) : (
                      <StatusDot tone={row.status === "ACTIVE" ? "green" : "amber"}>{row.status === "ACTIVE" ? "Running" : "Upcoming"}</StatusDot>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {!department.known && (
            <Select label="Gender" value={gender} onChange={(event) => setGender(event.target.value)} error={fields.gender} hint="For your record in the department" required>
              <option value="" disabled>
                Choose
              </option>
              {genders.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
          {message && !fields.gender && <Notice>{message}</Notice>}
          <Button type="submit" busy={busy} disabled={settled} className="w-full">
            Ask to be enrolled
          </Button>
          <p className="text-sm text-text-2">
            {department.head} gets your name and email address. Once accepted, they also see the picture, phone number and address on your card, and give you a roll number.
          </p>
        </form>
      </Card>
      <Subjects semester={semester} />
    </div>
  );
};

/** Where a student asks for their semester. Its subjects and teachers come along by themselves. */
export const Enroll = () => {
  const home = useStudentHome();
  const request = useOwnRequest();
  const programmes = useQuery({ queryKey: ["programmes"], queryFn: () => api<{ data: Programme[] }>("/student/programmes").then(({ data }) => data) });
  const failed = [home, request, programmes].find(({ error }) => error);

  if (failed?.error) return <Failed error={failed.error} retry={failed.refetch} />;
  if (!home.data || request.data === undefined || !programmes.data) return <Loading rows={8} />;

  const waiting = request.data?.status === "PENDING" ? request.data : null;
  const asked = waiting && programmes.data.flatMap(({ courses }) => courses.flatMap(({ semesters }) => semesters)).find(({ id }) => id === waiting.semester?.id);

  return (
    <>
      <PageHeader title="Enroll" note="Choose your semester. Its subjects and teachers come with it" />
      <div className="space-y-3.5">
        {home.data.records.map(({ id, semester, department, registrationNumber }) => (
          <Card key={id}>
            <div className="flex items-center gap-4">
              <span className="tile tile-lime grid size-12 shrink-0 place-items-center rounded-2xl">
                <GraduationCap size={20} strokeWidth={1.6} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{semester ? `You're in ${semester.name} of ${semester.course.name}` : `You're in ${department}, without a semester`}</span>
                <span className="block text-sm text-text-2">
                  {department}, roll number <span className="tnum">{registrationNumber}</span>
                </span>
              </span>
            </div>
          </Card>
        ))}
        {request.data?.status === "DECLINED" && (
          <Notice>
            The head of {request.data.department.name} declined {requestPlace(request.data)}. You can ask for a different semester
          </Notice>
        )}
        {waiting ? (
          <>
            <WaitingRequest request={waiting} path="/student/request" />
            {asked && <Subjects semester={asked} />}
          </>
        ) : programmes.data.length ? (
          <Choose programmes={programmes.data} home={home.data} declinedId={request.data?.semester?.id} />
        ) : (
          <Card>
            <Empty drawing="school" title="No semester is open at the moment">
              A head of department opens a semester when students can enroll. Check again later.
            </Empty>
          </Card>
        )}
      </div>
    </>
  );
};
