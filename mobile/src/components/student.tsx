import { allowanceLine, classLine, isBelow, rateOf, recentOf, requestPlace } from "@shared/student";
import type { StudentClass, StudentHome } from "@shared/types";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { useOwnRequest, useStudentHome } from "@/lib/hooks";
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
  const { data: request } = useOwnRequest();
  const waiting = request?.status === "PENDING";
  return (
    <Card>
      <Empty
        drawing={waiting ? "calendar" : "school"}
        title={waiting ? "Your request is on its way" : "Choose your semester to begin"}
        action={<Button onPress={() => router.navigate("/student/enroll")}>{waiting ? "See your request" : "Choose semester"}</Button>}
      >
        {waiting
          ? `The head of ${request.department.name} decides about ${requestPlace(request)}. Your subjects and teachers appear here as soon as they accept.`
          : "Ask to be enrolled in it, and all its subjects and teachers come along. Your attendance and marks then appear here."}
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
            {classLine(row)}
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
