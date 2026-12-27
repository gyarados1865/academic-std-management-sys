import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";

import { number, plural } from "@shared/format";
import { type Measure, defaultKind, groupKinds, groupLabels, groupPage, groupSize, measures, sortGroups } from "@shared/insights";
import type { Analytics, GroupKind } from "@shared/types";
import { To } from "./about";
import { Meter } from "./meter";
import { Card, Segmented, Select } from "./ui";

type Sort = { by: Measure | "students"; down: boolean };
const columns: { by: Sort["by"]; label: string; about: string; hides?: string; tight?: string }[] = [
  { by: "students", label: "Students", about: "Students taking it now", hides: "max-md:hidden" },
  { by: "rate", ...measures.rate },
  { by: "average", ...measures.average, tight: "max-sm:pr-5" },
  { by: "passRate", ...measures.passRate, hides: "max-sm:hidden" },
];

/** Departments, courses, subjects or teachers side by side. Pressing a heading puts the best, or the worst, first. */
export const Compare = ({ data, only }: { data: Analytics; only?: GroupKind[] }) => {
  const kinds = groupKinds(data).filter((kind) => !only || only.includes(kind));
  const [picked, setPicked] = useState<GroupKind | null>(null);
  const kind = picked && kinds.includes(picked) ? picked : kinds.includes(defaultKind(data)) ? defaultKind(data) : (kinds[0] ?? "subjects");
  const [{ by, down }, setSort] = useState<Sort>({ by: "rate", down: true });
  const rows = sortGroups(data.compare[kind] ?? [], by, down);
  const choices = kinds.map((key): [GroupKind, string] => [key, groupLabels[key].many]);

  return (
    <Card className="overflow-hidden px-0! pb-2!">
      <div className="mb-3 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-3 px-5.5 max-sm:px-5">
        <div className="mr-auto min-w-0">
          <h2 className="font-medium">Compare</h2>
          <p className="text-[13px] text-muted">Press a heading to sort</p>
        </div>
        {choices.length > 1 && (
          <>
            <div className="max-sm:hidden">
              <Segmented label="Compare" value={kind} onChange={setPicked} options={choices} />
            </div>
            <div className="w-36 sm:hidden">
              <Select hideLabel label="Compare" value={kind} onChange={(event) => setPicked(event.target.value as GroupKind)}>
                {choices.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">Nothing to compare yet</p>
      ) : (
        <div className="max-h-108 overflow-y-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-[13px] text-muted">
                <th scope="col" className="sticky top-0 z-10 h-10 bg-card pl-5.5 text-left font-normal max-sm:pl-5">
                  {groupLabels[kind].one}
                </th>
                {columns.map(({ by: key, label, about, hides = "", tight = "max-sm:pr-2" }) => (
                  <th
                    key={key}
                    scope="col"
                    title={about}
                    aria-sort={by === key ? (down ? "descending" : "ascending") : undefined}
                    className={`sticky top-0 z-10 bg-card px-3 text-right font-normal last:pr-5.5 max-sm:pl-2 ${tight} ${hides}`}
                  >
                    <button type="button" onClick={() => setSort({ by: key, down: by === key ? !down : true })} className={`inline-flex items-center gap-1 rounded align-middle whitespace-nowrap hover:text-text ${by === key ? "text-text" : ""}`}>
                      {by === key && (down ? <ArrowDown size={14} strokeWidth={1.5} aria-hidden /> : <ArrowUp size={14} strokeWidth={1.5} aria-hidden />)}
                      {label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((group, index) => (
                <tr key={group.id} className="border-t border-line transition-colors duration-150 hover:bg-raised/60">
                  <th scope="row" className="h-15 py-2 pr-2 pl-5.5 text-left font-normal max-sm:pl-5">
                    <To to={groupPage(kind, group.id)} className="block w-fit rounded underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
                      {group.name}
                    </To>
                    <span className="block text-[13px] leading-5 text-muted">
                      {group.code && <span className="mr-2">{group.code}</span>}
                      <span className="max-sm:hidden md:hidden">{groupSize(kind, group)}</span>
                      {kind !== "subjects" && <span className="max-md:hidden">{plural(group.subjects, "subject")}</span>}
                    </span>
                  </th>
                  {columns.map(({ by: key, hides = "", tight = "max-sm:pr-2" }) => {
                    const value = group[key];
                    const short = key === "rate" && value !== null && data.minimumAttendance !== null && value < data.minimumAttendance;
                    return (
                      <td key={key} className={`px-3 text-right last:pr-5.5 max-sm:pl-2 ${tight} ${key === "students" ? "w-24" : "w-36 max-sm:w-22"} ${hides}`}>
                        {key === "students" ? (
                          <span className="tnum">{number(group.students)}</span>
                        ) : value === null ? (
                          <span className="text-muted">–</span>
                        ) : (
                          <>
                            <span className={`tnum ${short ? "text-danger-text" : ""}`}>{value}%</span>
                            <Meter value={value} tone={short ? "absent" : "accent"} minimum={key === "rate" ? (data.minimumAttendance ?? undefined) : undefined} delay={Math.min(index, 12) * 30} className="mt-1.5" />
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
