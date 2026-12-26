import { monthOf, percent, shortDay, statusLabel } from "@shared/format";
import { groupBy } from "@shared/group";
import { attendanceRate } from "@shared/marks";
import type { AttendanceStatus, Id } from "@shared/types";
import { View } from "react-native";

import { useColors } from "@/lib/theme";
import { Quiet } from "./board";
import { Mark } from "./marks";
import { Text } from "./text";

/** Every mark of one student, month by month, the way a register shows them. */
export const MarkHistory = ({ days }: { days: { id: Id; date: string; status: AttendanceStatus; subject: string }[] }) => {
  const colors = useColors();
  if (!days.length) return <Quiet>No attendance yet</Quiet>;
  return [...groupBy(days, ({ date }) => date.slice(0, 7))].map(([month, entries], index) => (
    <View key={month} style={{ borderTopWidth: index ? 1 : 0, borderColor: colors.rule, paddingTop: index ? 10 : 0, paddingBottom: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <Text size="sm" tone="muted">
          {monthOf(`${month}-01`)}
        </Text>
        <Text size="sm" tnum tone="muted">
          {percent(attendanceRate(entries))}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 2 }}>
        {[...entries].reverse().map(({ id, date, status, subject }) => (
          <View key={id} accessible accessibilityLabel={`${shortDay(date)}, ${subject}: ${statusLabel[status]}`}>
            <Mark status={status} size={20} />
          </View>
        ))}
      </View>
    </View>
  ));
};
