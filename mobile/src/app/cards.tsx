import { type CardInfo, cardLabel, studentCard, teacherCard } from "@shared/card";
import { choicesFor, resources } from "@shared/resources";
import type { Row } from "@shared/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";

import { Filter, SearchBox } from "@/components/fields";
import { CardSheet, IdCard, OwnCard } from "@/components/id-card";
import { RecordForm } from "@/components/record-form";
import { Text } from "@/components/text";
import { Button, Empty, Failed, Loading, Segmented } from "@/components/ui";
import { useDebounced, useList, useOptions, useOwnCard } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

type Of = "students" | "teachers" | "yours";
const make = { students: studentCard, teachers: teacherCard };
const inset = { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 28, width: "100%", maxWidth: 560, alignSelf: "center" } as const;

const Whose = ({ of, onChange }: { of: Of; onChange: (of: Of) => void }) => <Segmented<Of> label="Whose cards" value={of} onChange={onChange} options={[["students", "Students"], ["teachers", "Teachers"], ["yours", "Yours"]]} />;

const People = ({ of, onChange }: { of: "students" | "teachers"; onChange: (of: Of) => void }) => {
  const router = useRouter();
  const colors = useColors();
  const { data: options } = useOptions();
  const [search, setSearch] = useState("");
  const [departmentId, setDepartment] = useState("");
  const [showing, setShowing] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const config = resources[of];
  const term = useDebounced(search.trim());
  const filtered = Boolean(term || departmentId);
  const list = useList(config.path, { search: term, departmentId, sortBy: "name", sortOrder: "asc" });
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
                  <Filter label="Department" value={departmentId} choices={choicesFor({ from: "departments" }, options)} onChange={setDepartment} />
                  <Text size="sm" tone="text2">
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
              Try a different search or another department.
            </Empty>
          ) : (
            <Empty drawing="register" title={`No ${of} yet`} action={<Button onPress={() => (of === "students" ? router.navigate("/students") : router.push("/records/teachers"))}>{`Go to ${of}`}</Button>}>
              Everyone you add gets a card with their photo, {of === "students" ? "roll number" : "staff number"}, phone number and address.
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
          onEdit={() => {
            setEditing(showing);
            setShowing(null);
          }}
        />
      )}
      {editing && <RecordForm config={config} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
};

/** The cards of everyone in a teacher's workspace, and their own. */
export default function Cards() {
  const colors = useColors();
  const [of, setOf] = useState<Of>("students");
  const own = useOwnCard();
  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      {of === "yours" ? (
        <View style={[inset, { gap: 12 }]}>
          <Whose of={of} onChange={setOf} />
          <OwnCard card={own} />
        </View>
      ) : (
        <People key={of} of={of} onChange={setOf} />
      )}
    </View>
  );
}
