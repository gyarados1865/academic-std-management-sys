import { gradeLabel } from "@shared/format";
import { isCurrent, scoreOf, summaryOf } from "@shared/student";
import type { StudentHome } from "@shared/types";
import { View } from "react-native";

import { CardHead, Quiet } from "@/components/board";
import { Meter } from "@/components/motion";
import { Stat, StatGrid } from "@/components/stats";
import { NoRecords, StudentPage } from "@/components/student";
import { Text } from "@/components/text";
import { Card } from "@/components/ui";
import { useColors } from "@/lib/theme";

const Results = ({ home }: { home: StudentHome }) => {
  const colors = useColors();
  if (!home.records.length) return <NoRecords />;

  const { average, results } = summaryOf(home);
  const marked = home.classes.filter(({ result }) => result).sort((a, b) => scoreOf(b.result!) - scoreOf(a.result!));
  const waiting = home.classes.filter((row) => isCurrent(row) && !row.result);
  const [best] = marked;
  return (
    <>
      <StatGrid>
        <Stat label="Average" value={average} unit="%" />
        <Stat label="Passed" value={marked.filter(({ result }) => result!.grade !== "F").length}>{`of ${results}`}</Stat>
        <Stat label="Best" value={best ? scoreOf(best.result!) : null} unit="%">
          {best?.name}
        </Stat>
        <Stat label="Not marked yet" value={waiting.length} />
      </StatGrid>
      <Card>
        <CardHead title="By subject" />
        {!marked.length && <Quiet>Marks appear here as soon as your teacher enters them</Quiet>}
        {marked.map(({ id, code, name, teacher, result }, index) => {
          const failed = result!.grade === "F";
          return (
            <View key={id} style={{ paddingVertical: 14, gap: 9, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>{name}</Text>
                  <Text size="sm" tone="muted" numberOfLines={1}>
                    {code}, {teacher}
                  </Text>
                </View>
                <Text tnum tone="text2">
                  {result!.marks} / {result!.totalMarks}
                </Text>
                <Text medium tnum size="lg" tone={failed ? "danger" : "text"} style={{ width: 32, textAlign: "right" }}>
                  {gradeLabel(result!.grade)}
                </Text>
              </View>
              <Meter value={scoreOf(result!)} color={failed ? colors.absent : colors.accent} delay={index * 60} />
              {result!.remarks && (
                <Text size="sm" tone="text2">
                  {result!.remarks}
                </Text>
              )}
            </View>
          );
        })}
      </Card>
      {waiting.length > 0 && marked.length > 0 && (
        <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
          Still to come: {waiting.map(({ name }) => name).join(", ")}
        </Text>
      )}
    </>
  );
};

export default function StudentResults() {
  return <StudentPage>{(home) => <Results home={home} />}</StudentPage>;
}
