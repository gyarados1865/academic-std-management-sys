import { Link } from "react-router";

import type { Options, Portal } from "@shared/types";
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

export const NoSubjects = ({ role }: { role: Portal }) => (
  <Card>
    {role === "hod" ? (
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
    ) : (
      <Empty drawing="register" title="You don't have a subject yet">
        The head of department chooses who teaches what. Yours appear here as soon as you get one.
      </Empty>
    )}
  </Card>
);

export const NobodyEnrolled = () => (
  <Empty drawing="graduate" title="Nobody takes this subject yet">
    Students appear here by themselves once the head of department lets them into its semester.
  </Empty>
);
