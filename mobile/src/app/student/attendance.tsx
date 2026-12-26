import { allowanceLine, countParts, rateOf, summaryOf } from "@shared/student";
import type { StudentHome } from "@shared/types";
import { useLocalSearchParams, useRouter } from "expo-router";

import { CardHead } from "@/components/board";
import { Shares } from "@/components/charts";
import { Select } from "@/components/fields";
import { MarkHistory } from "@/components/history";
import { Stat, StatGrid } from "@/components/stats";
import { ClassRow, NoRecords, StudentPage } from "@/components/student";
import { Text } from "@/components/text";
import { Card } from "@/components/ui";

const Attendance = ({ home }: { home: StudentHome }) => {
  const router = useRouter();
  const { class: asked = "" } = useLocalSearchParams<{ class?: string }>();
  const { classes, days } = home;
  if (!home.records.length) return <NoRecords />;

  const chosen = classes.find(({ id }) => id === asked);
  const shown = chosen ? days.filter(({ subjectId }) => subjectId === chosen.id) : days;
  const { counts, total, rate } = summaryOf({ ...home, classes: chosen ? [chosen] : classes });
  const withMarks = classes.filter(({ attendance }) => rateOf(attendance) !== null);
  return (
    <>
      {classes.length > 1 && (
        <Select label="Class" value={chosen?.id ?? ""} choices={[["", "All classes"], ...classes.map(({ id, code, name }): [string, string] => [id, `${code} ${name}`])]} onChange={(id) => router.setParams({ class: id || undefined })} />
      )}
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        {chosen ? allowanceLine(chosen.attendance, chosen.minimumAttendance) : "Late still counts as attended"}
      </Text>
      <StatGrid>
        <Stat label="Attendance" value={rate} unit="%" />
        <Stat label="Present" value={counts.present}>{`of ${total}`}</Stat>
        <Stat label="Late" value={counts.late} />
        <Stat label="Absent" value={counts.absent} />
      </StatGrid>
      {total > 0 && (
        <Card>
          <CardHead title="Share of classes" />
          <Shares name="Share of classes" parts={countParts(counts)} />
        </Card>
      )}
      {!chosen && withMarks.length > 0 && (
        <Card>
          <CardHead title="By class" />
          {withMarks.map((row, index) => (
            <ClassRow key={row.id} row={row} home={home} index={index} />
          ))}
        </Card>
      )}
      <Card>
        <CardHead title="Every mark" />
        <MarkHistory days={shown} />
      </Card>
    </>
  );
};

export default function StudentAttendance() {
  return <StudentPage>{(home) => <Attendance home={home} />}</StudentPage>;
}
