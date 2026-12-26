import { Link } from "react-router";

import type { Options } from "@shared/types";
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

export const NoSubjects = () => (
  <Card>
    <Empty
      drawing="register"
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
    drawing="graduate"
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
