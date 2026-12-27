import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useState } from "react";

import { gradeFor, gradeLabel } from "@shared/format";
import { averageOf, defaultSubject, markProblem, parseMarks } from "@shared/marks";
import type { Marksheet } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { NoSubjects, NobodyEnrolled, SubjectPicker } from "../components/subject-picker";
import { Tabs, resultTabs } from "../components/tabs";
import { Button, Card, Failed, Input, Loading, Notice, PageHeader, useToast } from "../components/ui";
import { Unsaved } from "../components/unsaved";
import { api, queryClient } from "../lib/api";
import { useOptions, useSubmit, useUrlState, useUser } from "../lib/hooks";

const Sheet = ({ sheet }: { sheet: Marksheet }) => {
  const canMark = useUser().role === "teacher";
  const toast = useToast();
  const savedMarks = Object.fromEntries(sheet.students.map(({ id, result }) => [id, result ? String(result.marks) : ""]));
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [totalText, setTotalText] = useState(String(sheet.totalMarks));

  const marks: Record<string, string> = { ...savedMarks, ...changes };
  const total = parseMarks(totalText) || null;
  const problemWith = (id: string) => markProblem(marks[id]!, { total, saved: savedMarks[id]! });

  const entered = sheet.students.filter(({ id }) => marks[id]!.trim());
  const problems = sheet.students.filter(({ id }) => problemWith(id)).length;
  const dirty = totalText !== String(sheet.totalMarks) || sheet.students.some(({ id }) => marks[id] !== savedMarks[id]);
  const average = averageOf(total ? entered.flatMap(({ id }) => (problemWith(id) ? [] : [(parseMarks(marks[id]!)! / total) * 100])) : []);

  const { submit, busy, message } = useSubmit(async () => {
    const entries = entered.map(({ id }) => ({ studentId: id, marks: parseMarks(marks[id]!) }));
    await api("/marksheet", { method: "PUT", body: { subjectId: sheet.subject.id, totalMarks: total, marks: entries } });
    await queryClient.invalidateQueries();
    setChanges({});
    toast(`Marks saved for ${sheet.subject.name}`, { saved: true });
  });

  const move = (event: KeyboardEvent<HTMLInputElement>, row: number) => {
    const step = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const target = event.currentTarget.closest("tbody")?.querySelector<HTMLInputElement>(`[data-row="${row + step}"]`);
    target?.focus();
    target?.select();
  };

  return (
    <Card className="overflow-clip p-0!">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-rule px-5.5 py-4 max-md:px-4">
        <div className="mr-auto">
          <h2 className="font-medium">{sheet.subject.name}</h2>
          <p className="tnum text-[13px] text-muted">
            {entered.length} of {sheet.students.length} entered{average !== null && `, average ${average}%`}
            {!canMark && `, taught by ${sheet.subject.teacher?.name ?? "nobody yet"}`}
          </p>
        </div>
        {canMark && (
          <div className="w-32">
            <Input
              label="Total marks"
              inputMode="decimal"
              value={totalText}
              onChange={(event) => setTotalText(event.target.value)}
              error={total ? undefined : "Enter a number above 0"}
              className="tnum text-right"
            />
          </div>
        )}
      </div>
      <table className="w-full border-collapse">
        <thead className="text-left text-[13px] text-muted">
          <tr className="border-b border-rule">
            <th scope="col" className="w-px font-normal max-md:hidden">
              <span className="sr-only">Roll number</span>
            </th>
            <th scope="col" className="margin-rule h-10 px-3 font-normal max-md:pl-4">
              Student
            </th>
            <th scope="col" className="w-32 px-3 text-right font-normal max-md:w-24">
              Marks
            </th>
            <th scope="col" className="w-24 px-3 text-right font-normal max-md:hidden">
              Percent
            </th>
            <th scope="col" className="w-20 pr-5.5 text-right font-normal max-md:w-16 max-md:pr-4">
              Grade
            </th>
          </tr>
        </thead>
        <tbody>
          {sheet.students.map(({ id, name, registrationNumber, photoId }, row) => {
            const problem = problemWith(id);
            const value = parseMarks(marks[id]!);
            const known = value !== null && total !== null && !problem;
            const grade = known ? gradeFor(value, total) : null;
            return (
              <tr key={id} className="border-b border-rule last:border-0">
                <td className="tnum h-14 pr-3 pl-5.5 text-sm whitespace-nowrap text-muted max-md:hidden">{registrationNumber}</td>
                <th scope="row" className="margin-rule h-14 max-w-0 px-3 text-left font-normal max-md:pl-4">
                  <PersonLine person={{ id, name, photoId }} size={32}>
                    <span className="block truncate">{name}</span>
                    <span className={`block truncate text-[12px] leading-4 ${problem ? "text-danger-text" : "tnum text-muted md:hidden"}`}>
                      {problem || registrationNumber}
                    </span>
                  </PersonLine>
                </th>
                <td className={`px-3 ${canMark ? "" : "tnum text-right"}`}>
                  {!canMark ? (known ? `${value} / ${total}` : "–") : (
                    <input
                      data-row={row}
                      aria-label={`Marks for ${name}`}
                      aria-invalid={problem ? true : undefined}
                      inputMode="decimal"
                      autoComplete="off"
                      value={marks[id]}
                      onChange={(event) => setChanges({ ...changes, [id]: event.target.value })}
                      onKeyDown={(event) => move(event, row)}
                      className="tnum h-10 w-full rounded-xl bg-control px-3 text-right ring-1 ring-line transition-shadow duration-150 hover:ring-muted/50 focus:outline-2 focus:outline-accent aria-invalid:ring-absent max-md:h-10 max-md:text-base"
                    />
                  )}
                </td>
                <td className="tnum px-3 text-right text-text-2 max-md:hidden">{known ? `${Math.round((value / total) * 1000) / 10}%` : ""}</td>
                <td className={`tnum pr-5.5 text-right font-medium max-md:pr-4 ${grade === "F" ? "text-danger-text" : ""}`}>{grade && gradeLabel(grade)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {canMark && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-card px-5.5 py-3 max-lg:bottom-[calc(72px+env(safe-area-inset-bottom))] max-md:px-4">
          <p className="mr-auto text-[13px] text-muted max-md:hidden">Press Enter to go to the next student. Leave a mark empty to enter it later</p>
          {message && <Notice>{message}</Notice>}
          <Button disabled={!dirty || problems > 0 || !total || !entered.length} busy={busy} onClick={() => submit()} className="max-md:h-11! max-md:flex-1">
            {busy ? "Saving" : dirty || !entered.length ? "Save marks" : "Saved"}
          </Button>
        </div>
      )}
      <Unsaved when={dirty && !busy} what="The marks you changed on this sheet haven't been saved." />
    </Card>
  );
};

export const Results = () => {
  const { role } = useUser();
  const url = useUrlState();
  const options = useOptions();
  const subjectId = url.get("subject") || defaultSubject(options.data);

  const sheet = useQuery({
    queryKey: ["marksheet", subjectId],
    queryFn: () => api<{ data: Marksheet }>("/marksheet", { query: { subjectId } }).then(({ data }) => data),
    enabled: Boolean(subjectId),
  });

  return (
    <>
      <PageHeader title="Results">
        <Tabs items={resultTabs} />
      </PageHeader>
      {options.isPending ? (
        <Loading />
      ) : options.error ? (
        <Failed error={options.error} retry={options.refetch} />
      ) : options.data.subjects.length === 0 ? (
        <NoSubjects role={role} />
      ) : (
        <>
          <div className="mb-4 max-w-80 max-sm:max-w-none">
            <SubjectPicker options={options.data} value={subjectId} onChange={(subject) => url.set({ subject })} />
          </div>
          {sheet.isPending ? (
            <Card>
              <Loading rows={10} />
            </Card>
          ) : sheet.error ? (
            <Card>
              <Failed error={sheet.error} retry={sheet.refetch} />
            </Card>
          ) : sheet.data.students.length === 0 ? (
            <Card>
              <NobodyEnrolled />
            </Card>
          ) : (
            <Sheet key={`${subjectId} ${sheet.data.totalMarks}`} sheet={sheet.data} />
          )}
        </>
      )}
    </>
  );
};
