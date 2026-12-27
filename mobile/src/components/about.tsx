import { portals } from "@shared/portals";
import { type ResourceConfig, type ResourceName, canWrite, resources } from "@shared/resources";
import type { CardInfo } from "@shared/card";
import type { RecordAccount, Row as RecordRow } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import IdCardIcon from "lucide-react-native/icons/id-card";
import { type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useUser } from "@/lib/hooks";
import { deletePhoto, uploadPhoto } from "@/lib/photo";
import { canOpen, screenOf } from "@/lib/portal";
import { useColors } from "@/lib/theme";
import { AccountStatus } from "./approval";
import { Avatar, PhotoButton } from "./avatar";
import { CardSheet } from "./id-card";
import { RecordForm } from "./record-form";
import { DeleteRecord } from "./records";
import { Text } from "./text";
import { useToast } from "./toast";
import { Button, Card, Failed, HeaderButton, Loading, Page, Row, StatusDot } from "./ui";

/** What opens a page, or nothing for someone who can't see it. */
export const useOpen = () => {
  const router = useRouter();
  const { role } = useUser();
  return (page: string | null | undefined) => (page && canOpen(role, page) ? () => router.push(screenOf(page, role)) : undefined);
};

/** The page about a department: an admin has one for each, and its own people have theirs. */
export const useDepartmentPage = (id: string | undefined) => (useUser().role === "admin" ? `/admin/departments/${id}` : "/department");

export type Place = [label: string, value: string | null | undefined, note?: string | null | false, page?: string | null];

/** Where someone or something belongs. Pressing a line opens it. */
export const Places = ({ places }: { places: Place[] }) => {
  const colors = useColors();
  const open = useOpen();
  return (
    <Card flush>
      {places.map(([label, value, note, page], index) => {
        const onPress = open(page);
        return (
          <Row key={label} last={index === places.length - 1} disabled={!onPress} accessibilityRole={onPress ? "link" : undefined} onPress={onPress} style={{ minHeight: 60 }}>
            <View style={{ flex: 1 }}>
              <Text size="sm" tone="muted">
                {label}
              </Text>
              <Text medium={Boolean(value)} tone={value ? "text" : "muted"}>
                {value || "None yet"}
              </Text>
              {note ? (
                <Text size="sm" tone="text2">
                  {note}
                </Text>
              ) : null}
            </View>
            {onPress && <ChevronRight size={18} color={colors.muted} strokeWidth={1.5} />}
          </Row>
        );
      })}
    </Card>
  );
};

/** Whether the person can sign in, and as what. Only admins are told, so for others there is nothing here. */
export const accountFact = (account: RecordAccount | undefined, open: ReturnType<typeof useOpen>): [string, ReactNode] => [
  "Account",
  account === undefined ? null : !account ? (
    "None with this address"
  ) : (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open the account: ${portals[account.role].label}`} hitSlop={8} onPress={open(`/admin/users?user=${account.id}`)} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }}>
      <Text size="sm" tone="accentText">
        {portals[account.role].label}
      </Text>
      <AccountStatus user={account} />
    </Pressable>
  ),
];

/** The face, name and number of a student or teacher. */
export const PersonHead = ({ of, person, number, note, onCard }: { of: "students" | "teachers"; person: RecordRow & { name: string; photoId: string | null }; number: string; note?: string; onCard: () => void }) => {
  const { role } = useUser();
  const toast = useToast();
  const face = { id: person.id, name: person.name, photoId: person.photoId, from: of };
  const save = async (photo: string | null) => {
    await (photo ? uploadPhoto(`${of}/${person.id}`, photo) : deletePhoto(`${of}/${person.id}`));
    await queryClient.invalidateQueries();
    toast(photo ? "Photo saved" : "Photo removed", { saved: true });
  };
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18, paddingVertical: 6 }}>
        {role === "hod" ? <PhotoButton person={face} size={88} note={of === "teachers" ? "You, the admins and the teacher can see it" : undefined} onChange={save} /> : <Avatar person={face} size={88} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Text medium size="xl" accessibilityRole="header">
            {person.name}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14 }}>
            <Text size="sm" tnum tone="text2">
              {number}
            </Text>
            <StatusDot tone={person.isActive ? "green" : "grey"}>{person.isActive ? "Active" : "Inactive"}</StatusDot>
          </View>
          {note && (
            <Text size="sm" tone="text2">
              {note}
            </Text>
          )}
        </View>
      </View>
      {role !== "teacher" && (
        <Button variant="secondary" icon={IdCardIcon} onPress={onCard}>
          {of === "students" ? "Student card" : "Teacher card"}
        </Button>
      )}
    </>
  );
};

/** The name of a course, subject or department, and a line about it. */
export const TitleHead = ({ title, note }: { title: string; note: string }) => (
  <View style={{ gap: 4, paddingVertical: 6, paddingHorizontal: 4 }}>
    <Text medium size="xl" accessibilityRole="header">
      {title}
    </Text>
    <Text tone="text2">{note}</Text>
  </View>
);

type Paged = Extract<ResourceName, "students" | "teachers" | "courses" | "subjects">;

/** A screen about one record. Whoever may change it finds that here too. */
export const RecordPage = <T extends RecordRow>({ name, cardOf, children }: { name: Paged; cardOf?: (row: T) => CardInfo; children: (row: T, showCard: () => void) => ReactNode }) => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const config: ResourceConfig = resources[name];
  const writes = canWrite(config, useUser().role);
  const [dialog, setDialog] = useState<"card" | "edit" | "delete" | null>(null);
  const query = useQuery({
    queryKey: ["record", name, id],
    queryFn: () => api<{ data: T }>(`/${name}/${encodeURIComponent(id)}`).then(({ data }) => data),
    enabled: dialog !== "delete",
  });
  const row = query.data;
  const close = () => setDialog(null);
  const title = config.one[0]!.toUpperCase() + config.one.slice(1);
  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Stack.Screen options={{ title, headerRight: writes && row ? () => <HeaderButton onPress={() => setDialog("edit")}>Edit</HeaderButton> : undefined }} />
      {!row ? (
        query.error ? (
          <Failed error={query.error} retry={query.refetch} />
        ) : (
          <Loading rows={8} />
        )
      ) : (
        <>
          {children(row, () => setDialog("card"))}
          {writes && (
            <Button variant="danger" onPress={() => setDialog("delete")}>
              {`Delete ${config.one}`}
            </Button>
          )}
          {dialog === "card" && cardOf && <CardSheet card={cardOf(row)} onClose={close} onEdit={writes ? () => setDialog("edit") : undefined} />}
          {dialog === "edit" && <RecordForm config={config} row={row} onClose={close} />}
          {dialog === "delete" && <DeleteRecord config={config} row={row} onClose={close} onDeleted={() => router.back()} />}
        </>
      )}
    </Page>
  );
};
