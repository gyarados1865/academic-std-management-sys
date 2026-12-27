import { type Choice, choicesFor } from "@shared/resources";
import type { Options } from "@shared/types";
import { useRouter } from "expo-router";

import { useUser } from "@/lib/hooks";
import { Select } from "./fields";
import { Button, Card, Empty } from "./ui";

/** A head of department who also teaches finds their own subjects first. An admin finds them by department. */
export const subjectChoices = (options: Options): Choice[] => {
  const mine = options.subjects.filter((subject) => subject.mine);
  const others = options.subjects.filter((subject) => !subject.mine);
  const list = (subjects: Options["subjects"]) => choicesFor({ from: "subjects" }, { ...options, subjects });
  if (options.departments.length > 1) return options.departments.flatMap(({ id, code }) => list(options.subjects.filter(({ departmentId }) => departmentId === id)).map(([key, label]): Choice => [key, `${code}: ${label}`]));
  return mine.length && others.length ? [...list(mine).map(([id, label]): Choice => [id, `${label} (yours)`]), ...list(others)] : list(options.subjects);
};

export const SubjectPicker = ({ options, value, onChange }: { options: Options; value: string; onChange: (id: string) => void }) => (
  <Select label="Subject" value={value} choices={subjectChoices(options)} onChange={onChange} />
);

export const NoSubjects = () => {
  const router = useRouter();
  const { role } = useUser();
  return (
    <Card>
      {role === "admin" ? (
        <Empty drawing="register" title="No subjects yet">
          Once the heads of department add some, their registers and marksheets open here.
        </Empty>
      ) : role === "hod" ? (
        <Empty drawing="register" title="Add a subject first" action={<Button onPress={() => router.push("/records/subjects")}>Go to subjects</Button>}>
          Each subject has its own register and marksheet.
        </Empty>
      ) : (
        <Empty drawing="register" title="You don't have a subject yet">
          The head of department chooses who teaches what. Yours appear here as soon as you get one.
        </Empty>
      )}
    </Card>
  );
};

export const NobodyEnrolled = () => (
  <Card>
    <Empty drawing="graduate" title="Nobody takes this subject yet">
      Students appear here by themselves once the head of department lets them into its semester.
    </Empty>
  </Card>
);
