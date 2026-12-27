import { genders } from "@shared/resources";
import type { Id, OpenClass } from "@shared/types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { Input, SearchBox, Select } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, Failed, Loading, Notice, Page, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useDebounced, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["open-classes"] }), queryClient.invalidateQueries({ queryKey: ["student-home"] })]);

const Ask = ({ row, onClose }: { row: OpenClass; onClose: () => void }) => {
  const toast = useToast();
  const [registrationNumber, setRegistration] = useState("");
  const [gender, setGender] = useState("");
  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/student/requests", { method: "POST", body: { subjectId: row.id, ...(row.isNew && { registrationNumber, gender }) } });
    await refresh();
    toast("Request sent", { saved: true });
    onClose();
  });
  const shown = fields.registrationNumber || fields.gender;
  return (
    <Sheet
      title={`Join ${row.name}`}
      note={`${row.teacher} decides whether to add you`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={row.isNew && (!registrationNumber.trim() || !gender)} onPress={() => submit()}>
            Send request
          </Button>
        </>
      }
    >
      {row.isNew ? (
        <>
          <Input label="Registration number" value={registrationNumber} onChangeText={setRegistration} error={fields.registrationNumber} hint="As it is on your student card, like FA26-BCS-014" maxLength={40} autoCapitalize="characters" autoCorrect={false} />
          <Select label="Gender" value={gender} choices={genders} onChange={setGender} error={fields.gender} />
          <Text size="sm" tone="text2">
            Your name and email address are sent along with these. If the teacher accepts, they also get the picture, phone number and address on your card.
          </Text>
        </>
      ) : (
        <Text tone="text2">You're already in {row.teacher}'s records, so there is nothing to fill in.</Text>
      )}
      {message && !shown ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

const ClassLine = ({ row, last, onAsk }: { row: OpenClass; last: boolean; onAsk: () => void }) => {
  const colors = useColors();
  const toast = useToast();
  const { submit, busy } = useSubmit(async (id: Id) => {
    try {
      await api(`/student/requests/${id}`, { method: "DELETE" });
      await refresh();
      toast("Request withdrawn");
    } catch (error) {
      toast((error as Error).message);
    }
  });
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderColor: colors.rule }}>
      <View style={{ flex: 1 }}>
        <Text medium numberOfLines={2}>
          {row.name}
        </Text>
        <Text size="sm" tone="text2" numberOfLines={1}>
          {row.teacher}
        </Text>
        <Text size="sm" tone="muted" numberOfLines={1}>
          {row.code}, {row.course}, {row.semester}
        </Text>
      </View>
      {row.standing === "ENROLLED" ? (
        <StatusDot tone="green">In this class</StatusDot>
      ) : row.standing === "DECLINED" ? (
        <StatusDot tone="red">Declined</StatusDot>
      ) : row.standing === "PENDING" ? (
        <View style={{ alignItems: "flex-end", gap: 8 }}>
          <StatusDot tone="amber">Waiting</StatusDot>
          <Button small variant="secondary" busy={busy} onPress={() => submit(row.requestId!)}>
            Withdraw
          </Button>
        </View>
      ) : (
        <Button small label={`Ask to join ${row.name}`} onPress={onAsk}>
          Ask to join
        </Button>
      )}
    </View>
  );
};

export default function FindClass() {
  const [text, setText] = useState("");
  const [asking, setAsking] = useState<OpenClass | null>(null);
  const search = useDebounced(text.trim());
  const query = useQuery({
    queryKey: ["open-classes", search],
    queryFn: () => api<{ data: OpenClass[] }>("/student/classes", { query: { search } }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
  const rows = query.data;
  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching && !query.isPlaceholderData}>
      <SearchBox value={text} onChange={setText} placeholder="Teacher, class or code" />
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        Ask to join, and the teacher adds you
      </Text>
      <Card flush style={{ opacity: query.isPlaceholderData ? 0.6 : 1 }}>
        {!rows ? (
          query.error ? (
            <Failed error={query.error} retry={query.refetch} />
          ) : (
            <Loading rows={5} />
          )
        ) : rows.length ? (
          rows.map((row, index) => <ClassLine key={row.id} row={row} last={index === rows.length - 1} onAsk={() => setAsking(row)} />)
        ) : (
          <Empty drawing="search" title={search ? "No open class matches" : "No class is open at the moment"}>
            {search ? "Try the teacher's full name, or the code on your timetable." : "Teachers choose which classes take requests. Ask yours to open the class, or to add your email address to your record."}
          </Empty>
        )}
      </Card>
      {asking && <Ask row={asking} onClose={() => setAsking(null)} />}
    </Page>
  );
}
