import { ago } from "@shared/format";
import type { JoinRequest, Options } from "@shared/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { CardHead } from "@/components/board";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Checkbox, Empty, Failed, Loading, Notice, Page, Segmented, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useOptions, useRequests, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const matchLine = ({ match: { kind, student }, registrationNumber }: JoinRequest) => {
  if (kind === "email") return `Already in your records as ${student!.name}`;
  if (kind === "link") return `${registrationNumber} is ${student!.name} in your records. Accepting saves this email address there, which shows them that record`;
  if (kind === "clash") return `${registrationNumber} is ${student!.name} in your records, with another email address. Change the address there first if it's the same person`;
  return `New to your records. Accepting adds them as ${registrationNumber}`;
};

const Request = ({ request }: { request: JoinRequest }) => {
  const router = useRouter();
  const toast = useToast();
  const { id, user, subject, createdAt, status, match } = request;
  const pending = status === "PENDING";
  const { submit, busy, message } = useSubmit(async (answer: "accept" | "decline") => {
    await api(`/requests/${id}/${answer}`, { method: "POST" });
    await queryClient.invalidateQueries();
    toast(answer === "accept" ? `${user.name} is now in ${subject.name}` : "Request declined", { saved: answer === "accept" });
  });
  return (
    <Card style={{ gap: 12 }}>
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
          {subject.name}
          <Text tone="muted">
            {"  "}
            {subject.code}, {ago(createdAt)}
          </Text>
        </Text>
        <Text size="sm" tone={match.kind === "clash" ? "danger" : "text2"}>
          {matchLine(request)}
        </Text>
      </View>
      {message ? <Notice>{message}</Notice> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button small busy={busy} disabled={match.kind === "clash"} onPress={() => submit("accept")}>
          {pending ? "Accept" : "Accept after all"}
        </Button>
        {pending && (
          <Button small variant="secondary" disabled={busy} onPress={() => submit("decline")}>
            Decline
          </Button>
        )}
        {match.student && (
          <Button small variant="quiet" onPress={() => router.push(`/students/${match.student!.id}`)}>
            Open record
          </Button>
        )}
      </View>
    </Card>
  );
};

/** Which classes students can find and ask to join. Every class starts closed. */
const OpenClasses = ({ options: { subjects } }: { options: Options }) => {
  const router = useRouter();
  const colors = useColors();
  const { submit, busy, message } = useSubmit(async (subjectIds: string[], open: boolean) => {
    const show = (value: boolean) =>
      queryClient.setQueryData<Options>(["options"], (now) => now && { ...now, subjects: now.subjects.map((row) => (subjectIds.includes(row.id) ? { ...row, openToRequests: value } : row)) });
    show(open);
    try {
      await api("/requests/open", { method: "PUT", body: { subjectIds, open } });
    } catch (error) {
      show(!open);
      throw error;
    }
  });
  const allOpen = subjects.every(({ openToRequests }) => openToRequests);
  return (
    <Card>
      <CardHead title="Classes taking requests">
        {subjects.length > 1 && (
          <Button small variant="secondary" busy={busy} onPress={() => submit(subjects.filter(({ openToRequests }) => openToRequests === allOpen).map(({ id }) => id), !allOpen)}>
            {allOpen ? "Close all" : "Open all"}
          </Button>
        )}
      </CardHead>
      <Text size="sm" tone="text2" style={{ marginBottom: 8 }}>
        Any student account can find an open class by its name, its code or the teacher's name.
      </Text>
      {subjects.length === 0 && (
        <Button variant="secondary" onPress={() => router.push("/records/subjects")}>
          Add a subject first
        </Button>
      )}
      {subjects.map(({ id, code, name, openToRequests }, index) => (
        <View key={id} style={{ paddingVertical: 5, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
          <Checkbox label={name} note={code} checked={openToRequests} onChange={(open) => void submit([id], open)} />
        </View>
      ))}
      {message ? <Notice>{message}</Notice> : null}
    </Card>
  );
};

export default function Requests() {
  const requests = useRequests();
  const options = useOptions();
  const [status, setStatus] = useState<JoinRequest["status"]>("PENDING");
  const refresh = () => Promise.all([requests.refetch(), options.refetch()]);
  const failed = (!requests.data && requests.error) || (!options.data && options.error);
  if (failed || !requests.data || !options.data) return <Page>{failed ? <Failed error={failed} retry={refresh} /> : <Loading rows={8} />}</Page>;

  const shown = requests.data.filter((request) => request.status === status);
  const anyOpen = options.data.subjects.some(({ openToRequests }) => openToRequests);
  return (
    <Page refresh={refresh} refreshing={requests.isRefetching}>
      <Segmented label="Show" value={status} onChange={setStatus} options={[["PENDING", "Waiting"], ["DECLINED", "Declined"]]} />
      {shown.map((request) => (
        <Request key={request.id} request={request} />
      ))}
      {shown.length === 0 && (
        <Card>
          <Empty drawing="graduate" title={status === "PENDING" ? "No requests waiting" : "Nothing declined"}>
            {status === "PENDING" && (anyOpen ? "When a student asks to join an open class, you decide here." : "Your classes are closed. Open one, and students can ask to join it.")}
          </Empty>
        </Card>
      )}
      <OpenClasses options={options.data} />
    </Page>
  );
}
