import { cardWords } from "@shared/card";
import { ago } from "@shared/format";
import { requestPlace } from "@shared/student";
import type { Id, JoinRequest, Options, OwnDepartment } from "@shared/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { CardHead } from "@/components/board";
import { Input } from "@/components/fields";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Checkbox, Empty, Failed, Loading, Notice, Page, Segmented, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useDepartment, useOptions, useRequests, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const Request = ({ request, department }: { request: JoinRequest; department: OwnDepartment }) => {
  const router = useRouter();
  const toast = useToast();
  const { id, kind, user, semester, record, createdAt, status, suggestedNumber } = request;
  const [number, setNumber] = useState(suggestedNumber ?? "");
  const pending = status === "PENDING";
  const place = requestPlace({ semester, department });
  const { submit, busy, fields, message } = useSubmit(async (answer: "accept" | "decline") => {
    await api(`/department/requests/${id}/${answer}`, { method: "POST", body: answer === "accept" && !record ? { number } : {} });
    await queryClient.invalidateQueries();
    toast(answer === "accept" ? `${user.name} is now in ${place}` : "Request declined", { saved: answer === "accept" });
  });
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar person={{ id, name: user.name }} size={42} />
        <View style={{ flex: 1 }}>
          <Text medium numberOfLines={1}>
            {user.name}
          </Text>
          <Text size="sm" tone="muted" numberOfLines={1}>
            {user.email}
          </Text>
        </View>
        {!pending && <StatusDot tone="red">Declined</StatusDot>}
      </View>
      <View style={{ gap: 2 }}>
        <Text>
          {kind === "student" ? place : "Wants to join as a teacher"}
          <Text tone="muted">, {ago(createdAt)}</Text>
        </Text>
        <Text size="sm" tone="text2">
          {record
            ? `Already here as ${record.name}, ${record.number}${record.semester ? `, now in ${record.semester}` : ""}`
            : kind === "student"
              ? "New here. Accepting enrolls them in every subject of the semester"
              : "New here. Once accepted, choose which subjects they teach"}
        </Text>
      </View>
      {!record && <Input label={cardWords[kind].field} value={number} onChangeText={setNumber} error={fields.number} maxLength={40} autoCapitalize="characters" autoCorrect={false} tnum />}
      {message && !fields.number ? <Notice>{message}</Notice> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button small busy={busy} disabled={!record && !number.trim()} label={`Accept ${user.name}`} onPress={() => submit("accept")}>
          {pending ? "Accept" : "Accept after all"}
        </Button>
        {pending && (
          <Button small variant="secondary" disabled={busy} label={`Decline ${user.name}`} onPress={() => submit("decline")}>
            Decline
          </Button>
        )}
        {record && kind === "student" && (
          <Button small variant="quiet" onPress={() => router.push(`/students/${record.id}`)}>
            Open record
          </Button>
        )}
      </View>
    </Card>
  );
};

/** Which semesters students can find and ask for. */
const OpenSemesters = ({ options }: { options: Options }) => {
  const router = useRouter();
  const colors = useColors();
  const semesters = options.semesters.filter(({ status }) => status !== "COMPLETED");
  const { submit, message } = useSubmit(async (id: Id, openToRequests: boolean) => {
    const show = (value: boolean) =>
      queryClient.setQueryData<Options>(["options"], (now) => now && { ...now, semesters: now.semesters.map((row) => (row.id === id ? { ...row, openToRequests: value } : row)) });
    show(openToRequests);
    try {
      await api(`/semesters/${id}`, { method: "PATCH", body: { openToRequests } });
    } catch (error) {
      show(!openToRequests);
      throw error;
    }
  });
  return (
    <Card>
      <CardHead title="Open for enrollment" note="Students can only ask for the semesters you leave open" />
      {semesters.length === 0 && (
        <Button variant="secondary" onPress={() => router.push("/records/semesters")}>
          Add a semester first
        </Button>
      )}
      {semesters.map(({ id, name, course, status, openToRequests }, index) => (
        <View key={id} style={{ paddingVertical: 5, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
          <Checkbox label={name} note={status === "UPCOMING" ? `${course.code}, upcoming` : course.code} checked={openToRequests} onChange={(open) => void submit(id, open)} />
        </View>
      ))}
      {message ? <Notice>{message}</Notice> : null}
    </Card>
  );
};

export default function Requests() {
  const requests = useRequests();
  const options = useOptions();
  const department = useDepartment();
  const [status, setStatus] = useState<JoinRequest["status"]>("PENDING");
  const refresh = () => Promise.all([requests.refetch(), options.refetch(), department.refetch()]);
  const failed = [requests, options, department].find(({ data, error }) => !data && error)?.error;
  if (failed || !requests.data || !options.data || !department.data) return <Page>{failed ? <Failed error={failed} retry={refresh} /> : <Loading rows={8} />}</Page>;

  const shown = requests.data.filter((request) => request.status === status);
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== "web"} keyboardVerticalOffset={100} style={{ flex: 1 }}>
      <Page refresh={refresh} refreshing={requests.isRefetching}>
        <Segmented label="Show" value={status} onChange={setStatus} options={[["PENDING", "Waiting"], ["DECLINED", "Declined"]]} />
        {shown.map((request) => (
          <Request key={request.id} request={request} department={department.data!} />
        ))}
        {shown.length === 0 && (
          <Card>
            <Empty drawing="graduate" title={status === "PENDING" ? "No requests waiting" : "Nothing declined"}>
              {status === "PENDING" && "When a student chooses one of your semesters, or a teacher wants to join, you decide here."}
            </Empty>
          </Card>
        )}
        <OpenSemesters options={options.data} />
      </Page>
    </KeyboardAvoidingView>
  );
}
