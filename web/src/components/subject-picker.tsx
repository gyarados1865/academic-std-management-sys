import { Link } from "react-router";

import type { Options } from "../lib/types";
import { Card, Empty, Select, buttonClass } from "./ui";

export const SubjectPicker = ({ options, value, onChange }: { options: Options; value: string; onChange: (id: string) => void }) => (
  <Select label="Subject" value={value} onChange={(event) => onChange(event.target.value)}>
    {options.subjects.map(({ id, name, code }) => (
      <option key={id} value={id}>
        {code} {name}
      </option>
    ))}
  </Select>
);

/** The first subject that has students, so the page opens on something useful. */
export const defaultSubject = (options?: Options) => (options?.subjects.find(({ _count }) => _count.enrollments > 0) ?? options?.subjects[0])?.id ?? "";

export const NoSubjects = () => (
  <Card>
    <Empty
      title="Add a subject first"
      action={
        <Link to="/subjects" className={buttonClass()}>
          Go to subjects
        </Link>
      }
    >
      Each subject has its own register and marksheet.
    </Empty>
  </Card>
);

export const NobodyEnrolled = () => (
  <Empty
    title="Nobody is enrolled in this subject"
    action={
      <Link to="/enrollments" className={buttonClass()}>
        Enroll students
      </Link>
    }
  >
    Choose the students who take it, and they'll appear here.
  </Empty>
);
