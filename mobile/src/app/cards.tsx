import { type CardInfo, cardLabel, studentCard, teacherCard } from "@shared/card";
import { choicesFor, resources } from "@shared/resources";
import type { Row } from "@shared/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";

import { Filter, SearchBox } from "@/components/fields";
import { CardSheet, IdCard } from "@/components/id-card";
import { RecordForm } from "@/components/record-form";
import { Text } from "@/components/text";
import { Button, Empty, Failed, Loading, Segmented } from "@/components/ui";
import { useDebounced, useList, useOptions, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const make = { students: studentCard, teachers: teacherCard };
type Of = keyof typeof make;
const inset = { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 28, width: "100%", maxWidth: 560, alignSelf: "center" } as const;

const Whose = ({ of, onChange }: { of: Of; onChange: (of: Of) => void }) => <Segmented<Of> label="Whose cards" value={of} onChange={onChange} options={[["students", "Students"], ["teachers", "Teachers"]]} />;

const People = ({ of, onChange }: { of: Of; onChange: (of: Of) => void }) => {
  const router = useRouter();
  const colors = useColors();
  const isHead = useUser().role === "hod";
  const { data: options } = useOptions();
  const [search, setSearch] = useState("");
  const [semesterId, setSemester] = useState("");
  const [showing, setShowing] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const config = resources[of];
  const term = useDebounced(search.trim());
  const filtered = Boolean(term || semesterId);
  const list = useList(config.path, { search: term, ...(semesterId && { semesterId }), sortBy: "name", sortOrder: "asc" });
  const { rows, total } = list;
  const cardOf = (row: Row): CardInfo => make[of](row);

  return (
    <>
      <FlatList
        data={rows}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={4}
        windowSize={7}
        contentContainerStyle={inset}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isPlaceholderData && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} colors={[colors.accent]} tintColor={colors.muted} progressBackgroundColor={colors.card} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && void list.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 12 }}>
            <Whose of={of} onChange={onChange} />
            {(rows.length > 0 || filtered || list.isPending) && (
              <>
                <SearchBox value={search} onChange={setSearch} placeholder={config.search} />
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  {of === "students" && <Filter label="Semester" value={semesterId} choices={choicesFor({ from: "semesters" }, options)} onChange={setSemester} />}
                  <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
                    {total} {total === 1 ? "card" : "cards"}
                  </Text>
                </View>
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          list.isPending ? (
            <Loading rows={8} />
          ) : list.error ? (
            <Failed error={list.error} retry={list.refetch} />
          ) : filtered ? (
            <Empty drawing="search" title="Nothing matches">
              Try a different search or another semester.
            </Empty>
          ) : (
            <Empty drawing="register" title={`No ${of} yet`} action={isHead ? <Button onPress={() => router.navigate(of === "students" ? "/hod/requests" : "/hod/teachers")}>{of === "students" ? "Go to requests" : "Go to teachers"}</Button> : undefined}>
              Everyone in the department gets a card with their photo, {of === "students" ? "roll number" : "employee ID"}, phone number and address.
            </Empty>
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={{ paddingVertical: 16 }} /> : undefined}
        renderItem={({ item }) => {
          const card = cardOf(item);
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={cardLabel(card)} onPress={() => setShowing(item)} style={({ pressed }) => ({ marginBottom: 12, opacity: pressed || list.isPlaceholderData ? 0.75 : 1 })}>
              <IdCard card={card} />
            </Pressable>
          );
        }}
      />
      {showing && (
        <CardSheet
          card={cardOf(showing)}
          onClose={() => setShowing(null)}
          onEdit={
            isHead
              ? () => {
                  setEditing(showing);
                  setShowing(null);
                }
              : undefined
          }
        />
      )}
      {editing && <RecordForm config={config} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
};

/** The cards of everyone in the department. */
export default function Cards() {
  const colors = useColors();
  const [of, setOf] = useState<Of>("students");
  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <People key={of} of={of} onChange={setOf} />
    </View>
  );
}
