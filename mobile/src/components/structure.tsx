import { plural, sentence } from "@shared/format";
import type { SemesterTree } from "@shared/types";
import { View } from "react-native";

import { useColors } from "@/lib/theme";
import { useOpen } from "./about";
import { Line } from "./board";
import { Text } from "./text";
import { StatusDot } from "./ui";

const tones = { ACTIVE: "green", UPCOMING: "amber", COMPLETED: "grey" } as const;

/** One semester with its subjects, and who teaches each of them. */
export const SemesterBlock = ({ semester: { name, status, subjects, _count }, first }: { semester: SemesterTree; first: boolean }) => {
  const colors = useColors();
  const open = useOpen();
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderColor: colors.rule, paddingTop: first ? 0 : 14, marginTop: first ? 0 : 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 2 }}>
        <Text medium size="sm">
          {name}
        </Text>
        <StatusDot tone={tones[status]}>{sentence(status) ?? ""}</StatusDot>
        <Text size="sm" tone="text2" style={{ marginLeft: "auto" }}>
          {plural(_count.students, "student")}
        </Text>
      </View>
      {subjects.length === 0 && (
        <Text size="sm" tone="muted" style={{ paddingVertical: 10 }}>
          No subjects yet
        </Text>
      )}
      {subjects.map((subject) => (
        <Line
          key={subject.id}
          onPress={open(`/subjects/${subject.id}`)}
          title={subject.name}
          note={`${subject.code}, ${subject.teacher ? subject.teacher.name : "no teacher yet"}`}
          value={String(subject._count.enrollments)}
          valueNote={subject._count.enrollments === 1 ? "student" : "students"}
        />
      ))}
    </View>
  );
};
