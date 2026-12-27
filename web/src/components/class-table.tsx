import { Link } from "react-router";

import { gradeLabel } from "@shared/format";
import type { Marksheet } from "@shared/types";
import { PersonLine } from "./avatar";
import { Meter } from "./meter";

type Row = Marksheet["students"][number] & { rate: number | null };

/** Everyone in a class, with their attendance and their result. */
export const ClassTable = ({ students, minimum }: { students: Row[]; minimum: number }) =>
  students.length === 0 ? (
    <p className="py-12 text-center text-sm text-muted">Nobody takes this subject yet</p>
  ) : (
    <table className="w-full border-collapse">
      <thead>
        <tr className="text-[13px] text-muted">
          <th scope="col" className="h-10 pl-5.5 text-left font-normal max-sm:pl-5">
            Name
          </th>
          <th scope="col" className="px-3 text-right font-normal">
            Attendance
          </th>
          <th scope="col" className="px-3 text-right font-normal max-sm:hidden">
            Marks
          </th>
          <th scope="col" className="pr-5.5 text-right font-normal max-sm:pr-5">
            Grade
          </th>
        </tr>
      </thead>
      <tbody>
        {students.map(({ rate, result, ...student }, index) => {
          const short = rate !== null && rate < minimum;
          return (
            <tr key={student.id} className="border-t border-line transition-colors duration-150 hover:bg-raised/60">
              <td className="h-15 py-2 pr-2 pl-5.5 max-sm:pl-5">
                <Link to={`/students/${student.id}`} className="group block w-fit rounded">
                  <PersonLine person={student} size={36}>
                    <span className="block underline decoration-transparent underline-offset-4 transition-colors duration-150 group-hover:decoration-muted">{student.name}</span>
                    <span className="block text-[13px] leading-5 text-muted">{student.registrationNumber}</span>
                  </PersonLine>
                </Link>
              </td>
              <td className="w-40 px-3 text-right max-sm:w-26">
                {rate === null ? (
                  <span className="text-muted">–</span>
                ) : (
                  <>
                    <span className={`tnum ${short ? "text-danger-text" : ""}`}>{rate}%</span>
                    <Meter value={rate} tone={short ? "absent" : "accent"} minimum={minimum} delay={Math.min(index, 12) * 30} className="mt-1.5" />
                  </>
                )}
              </td>
              <td className="tnum w-32 px-3 text-right whitespace-nowrap text-text-2 max-sm:hidden">{result ? `${result.marks} / ${result.totalMarks}` : "–"}</td>
              <td className={`tnum w-20 pr-5.5 text-right max-sm:pr-5 ${result?.grade === "F" ? "text-danger-text" : ""}`}>{result ? gradeLabel(result.grade) : <span className="text-muted">–</span>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
