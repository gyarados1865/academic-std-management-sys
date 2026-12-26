import { allowanceLine, isBelow, rateOf, recentOf } from "@shared/student";
import type { StudentClass, StudentHome } from "@shared/types";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { useStudentHome, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";
import { Mark } from "./marks";
import { Meter } from "./motion";
import { Text } from "./text";
import { Button, Card, Empty, Failed, Loading, Page } from "./ui";

/** Every student page starts from the same data, and has the same ways of not having any. */
export const StudentPage = ({ children }: { children: (home: StudentHome) => ReactNode }) => {
  const query = useStudentHome();
  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      {query.data ? children(query.data) : query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}
    </Page>
  );
};

export const NoRecords = () => {
  const router = useRouter();
  const { email } = useUser();
  return (
    <Card>
      <Empty drawing="register" title="No teacher has you in their records yet" action={<Button onPress={() => router.navigate("/student/classes")}>Find a class</Button>}>
        {`Your attendance and marks appear here once a teacher saves ${email} on your record. You can also ask to join a class yourself.`}
      </Empty>
    </Card>
  );
};

/** One class: how much of it was attended, the latest marks, and what that leaves room for. */
export const ClassRow = ({ row, home, index }: { row: StudentClass; home: StudentHome; index: number }) => {
  const colors = useColors();
  const rate = rateOf(row.attendance);
  const below = isBelow(row);
  const recent = recentOf(home.days, row.id).reverse();
  return (
    <View style={{ paddingVertical: 14, gap: 8, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text medium numberOfLines={1}>
            {row.name}
          </Text>
          <Text size="sm" tone="muted" numberOfLines={1}>
            {row.code}, {row.teacher}
          </Text>
        </View>
        <Text medium tnum tone={below ? "danger" : "text"}>
          {rate === null ? "–" : `${rate}%`}
        </Text>
      </View>
      {rate !== null && <Meter value={rate} color={below ? colors.absent : colors.present} minimum={row.minimumAttendance} delay={index * 60} style={{ marginVertical: 4 }} />}
      {recent.length > 0 && (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", gap: 2 }}>
          {recent.map((status, position) => (
            <Mark key={position} status={status} size={17} />
          ))}
        </View>
      )}
      <Text size="sm" tone={below ? "danger" : "text2"}>
        {allowanceLine(row.attendance, row.minimumAttendance)}
      </Text>
    </View>
  );
};
