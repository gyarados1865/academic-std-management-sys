import { Link } from "react-router";

import type { Options, Portal } from "@shared/types";
import { Card, Empty, Select, buttonClass } from "./ui";

const choices = (subjects: Options["subjects"]) =>
  subjects.map(({ id, name, code }) => (
    <option key={id} value={id}>
      {code} {name}
    </option>
  ));

/** A head of department who also teaches finds their own subjects first. An admin finds them by department. */
export const SubjectPicker = ({ options: { subjects, departments }, value, onChange }: { options: Options; value: string; onChange: (id: string) => void }) => {
  const mine = subjects.filter((subject) => subject.mine);
  const others = subjects.filter((subject) => !subject.mine);
  return (
    <Select label="Subject" value={value} onChange={(event) => onChange(event.target.value)}>
      {mine.length && others.length ? (
        <>
          <optgroup label="You teach">{choices(mine)}</optgroup>
          <optgroup label="Others teach">{choices(others)}</optgroup>
        </>
      ) : departments.length > 1 ? (
        departments.map(({ id, name }) => (
          <optgroup key={id} label={name}>
            {choices(subjects.filter(({ departmentId }) => departmentId === id))}
          </optgroup>
        ))
      ) : (
        choices(subjects)
      )}
    </Select>
  );
};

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
    ) : role === "admin" ? (
      <Empty drawing="register" title="No subjects yet">
        Once the heads of department add some, their registers and marksheets open here.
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
