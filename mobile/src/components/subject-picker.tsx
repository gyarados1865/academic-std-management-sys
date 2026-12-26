import { type Choice, choicesFor } from "@shared/resources";
import type { Options } from "@shared/types";
import { useRouter } from "expo-router";

import { Select } from "./fields";
import { Button, Card, Empty } from "./ui";

export const subjectChoices = (options: Options): Choice[] => choicesFor({ from: "subjects" }, options);

export const SubjectPicker = ({ options, value, onChange }: { options: Options; value: string; onChange: (id: string) => void }) => (
  <Select label="Subject" value={value} choices={subjectChoices(options)} onChange={onChange} />
);

export const NoSubjects = () => {
  const router = useRouter();
  return (
    <Card>
      <Empty drawing="register" title="Add a subject first" action={<Button onPress={() => router.push("/records/subjects")}>Go to subjects</Button>}>
        Each subject has its own register and marksheet.
      </Empty>
    </Card>
  );
};

export const NobodyEnrolled = () => {
  const router = useRouter();
  return (
    <Card>
      <Empty drawing="graduate" title="Nobody is enrolled in this subject" action={<Button onPress={() => router.push("/records/enrollments")}>Enroll students</Button>}>
        Choose the students who take it, and they'll appear here.
      </Empty>
    </Card>
  );
};
