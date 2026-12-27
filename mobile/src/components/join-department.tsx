import { ago } from "@shared/format";
import { requestPlace } from "@shared/student";
import type { Id, OpenDepartment, OwnRequest, TeacherHome } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import Building2 from "lucide-react-native/icons/building-2";
import Hourglass from "lucide-react-native/icons/hourglass";
import { View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";
import { CardHead } from "./board";
import { Text } from "./text";
import { WideTile } from "./tile";
import { useToast } from "./toast";
import { Button, Card, Empty, Failed, Loading, Notice, StatusDot } from "./ui";

/** A request that nobody has answered yet, and the way to take it back. Used in both portals. */
export const WaitingRequest = ({ request, path }: { request: OwnRequest; path: "/student/request" | "/teacher/request" }) => {
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api(path, { method: "DELETE" });
    await queryClient.invalidateQueries();
    toast("Request withdrawn");
  });
  return (
    <Card style={{ gap: 12 }}>
      <WideTile tone="peach" icon={Hourglass} title={requestPlace(request)}>
        {`Waiting for the head of ${request.department.name}, sent ${ago(request.createdAt)}`}
      </WideTile>
      {message ? <Notice>{message}</Notice> : null}
      <Button variant="secondary" busy={busy} onPress={() => submit()}>
        Withdraw
      </Button>
    </Card>
  );
};

const DepartmentRow = ({ row, first, declined }: { row: OpenDepartment; first: boolean; declined: boolean }) => {
  const colors = useColors();
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async (departmentId: Id) => {
    await api("/teacher/request", { method: "POST", body: { departmentId } });
    await queryClient.invalidateQueries({ queryKey: ["teacher-home"] });
    toast("Request sent", { saved: true });
  });
  return (
    <View style={{ gap: 12, paddingVertical: 14, borderTopWidth: first ? 0 : 1, borderColor: colors.rule }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}>
          <Building2 size={18} color={colors.text} strokeWidth={1.6} />
        </View>
        <View style={{ flex: 1 }}>
          <Text medium>{row.name}</Text>
          <Text size="sm" tone="muted">
            {row.code}, headed by {row.head}
          </Text>
        </View>
        {declined ? (
          <StatusDot tone="red">Declined</StatusDot>
        ) : (
          <Button small variant="secondary" busy={busy} label={`Ask to join ${row.name}`} onPress={() => submit(row.id)}>
            Ask to join
          </Button>
        )}
      </View>
      {row.description && (
        <Text size="sm" tone="text2" numberOfLines={3}>
          {row.description}
        </Text>
      )}
      {message ? <Notice>{message}</Notice> : null}
    </View>
  );
};

/** Every department with a head, for a teacher to ask for a place in. */
export const JoinDepartment = ({ home: { records, request } }: { home: TeacherHome }) => {
  const query = useQuery({ queryKey: ["departments"], queryFn: () => api<{ data: OpenDepartment[] }>("/teacher/departments").then(({ data }) => data) });
  // One request at a time, so there is nothing to choose from until it is answered.
  if (request?.status === "PENDING") return <WaitingRequest request={request} path="/teacher/request" />;

  const joined = new Set(records.map(({ department }) => department.id));
  const others = query.data?.filter(({ id }) => !joined.has(id)) ?? [];
  return (
    <Card>
      <CardHead title={records.length ? "Other departments" : "Departments"} note="The head decides, and then gives you your subjects" />
      {!query.data ? (
        query.error ? (
          <Failed error={query.error} retry={query.refetch} />
        ) : (
          <Loading rows={3} />
        )
      ) : others.length ? (
        others.map((row, index) => <DepartmentRow key={row.id} row={row} first={index === 0} declined={request?.status === "DECLINED" && request.department.id === row.id} />)
      ) : (
        <Empty drawing="school" title={records.length ? "No other department" : "No department yet"}>
          {records.length ? "You're already in every department there is." : "Departments appear here once their heads have set them up."}
        </Empty>
      )}
    </Card>
  );
};
