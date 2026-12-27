import { plural, sentence } from "@shared/format";
import type { SemesterTree } from "@shared/types";
import { To } from "./about";
import { Line } from "./board";
import { StatusDot } from "./ui";

const tones = { ACTIVE: "green", UPCOMING: "amber", COMPLETED: "grey" } as const;

/** One semester with its subjects, and who teaches each of them. */
export const SemesterBlock = ({ semester }: { semester: SemesterTree }) => (
  <section className="border-t border-rule pt-3 first:border-0 first:pt-0">
    <div className="flex flex-wrap items-center gap-x-3 text-sm">
      <h3 className="font-medium">{semester.name}</h3>
      <StatusDot tone={tones[semester.status]}>{sentence(semester.status)}</StatusDot>
      <span className="ml-auto text-text-2">
        <To to={`/students?semesterId=${semester.id}`}>{plural(semester._count.students, "student")}</To>
      </span>
    </div>
    {semester.subjects.length === 0 ? (
      <p className="py-3 text-sm text-muted">No subjects yet</p>
    ) : (
      <ul>
        {semester.subjects.map(({ id, code, name, teacher, _count }) => (
          <Line
            key={id}
            to={`/subjects/${id}`}
            title={
              <>
                <span className="mr-2 text-muted">{code}</span>
                {name}
              </>
            }
            note={teacher ? `Taught by ${teacher.name}` : "No teacher yet"}
            value={_count.enrollments}
            valueNote={_count.enrollments === 1 ? "student" : "students"}
          />
        ))}
      </ul>
    )}
  </section>
);
