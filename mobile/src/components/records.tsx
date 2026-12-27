import { teacherCard } from "@shared/card";
import { drawingOf } from "@shared/drawings";
import { day } from "@shared/format";
import { type ResourceConfig, type ResourceName, canWrite, choicesFor, resources } from "@shared/resources";
import type { Row as RecordRow } from "@shared/types";
import { useRouter } from "expo-router";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import IdCardIcon from "lucide-react-native/icons/id-card";
import { type ReactNode, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useDebounced, useList, useOptions, useUser } from "@/lib/hooks";
import { screenOf } from "@/lib/portal";
import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { DateField } from "./date-field";
import { Filter, SearchBox } from "./fields";
import { CardSheet } from "./id-card";
import { EnrollForm, RecordForm } from "./record-form";
import { Confirm, Sheet } from "./sheet";
import { Text } from "./text";
import { useToast } from "./toast";
import { Button, Empty, Facts, Failed, HeaderButton, Loading, Row, Slab, StatusDot } from "./ui";

/** Asks, deletes, and says so. */
export const DeleteRecord = ({ config, row, onClose, onDeleted }: { config: ResourceConfig; row: RecordRow; onClose: () => void; onDeleted?: () => void }) => {
  const toast = useToast();
  return (
    <Confirm
      title={`Delete this ${config.one}?`}
      action="Delete"
      body={`${config.describe(row)} will be deleted for good. ${config.removes ?? ""}`.trim()}
      onClose={onClose}
      onConfirm={async () => {
        await api(`/${config.path}/${row.id}`, { method: "DELETE" });
        onDeleted?.();
        await queryClient.invalidateQueries();
        toast("Deleted");
      }}
    />
  );
};

/** What was filled in for a record, beyond the columns of its list. */
const moreFacts = ({ columns, fields }: ResourceConfig, row: RecordRow): [string, string][] => {
  const listed = new Set(columns.map(({ label }) => label));
  return fields.flatMap(({ name, label, type = "text", from, choices }) => {
    const value = row[name];
    if (!value || from || choices || type === "checkbox" || type === "number" || listed.has(label) || value === columns[0]!.value(row)) return [];
    return [[label, type === "date" ? (day(value) ?? "") : String(value)]];
  });
};

const Details = ({ config, row, onClose, onEdit, onDelete, onCard }: { config: ResourceConfig; row: RecordRow; onClose: () => void; /** Left out for someone who can only read. */ onEdit?: () => void; onDelete?: () => void; onCard?: () => void }) => {
  const router = useRouter();
  const student = row.student as { id: string } | undefined;
  return (
    <Sheet
      title={config.describe(row)}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" style={{ marginRight: "auto" }} onPress={onDelete}>
              Delete
            </Button>
          )}
          {student && (
            <Button
              variant="secondary"
              onPress={() => {
                onClose();
                router.push(`/students/${student.id}`);
              }}
            >
              Student
            </Button>
          )}
          {onCard && (
            <Button variant="secondary" icon={IdCardIcon} onPress={onCard}>
              Card
            </Button>
          )}
          {onEdit && <Button onPress={onEdit}>Edit</Button>}
        </>
      }
    >
      <Facts
        items={[
          ...config.columns.flatMap(({ label, value, note, noteLabel, tone }) => {
            const text = value(row);
            const second = note?.(row);
            const shown = tone ? <StatusDot tone={tone(row)}>{text}</StatusDot> : text;
            return [[label, shown], ...(noteLabel && second ? [[noteLabel, second]] : [])] as [string, ReactNode][];
          }),
          ...moreFacts(config, row),
        ]}
      />
    </Sheet>
  );
};

type HeaderOptions = { title: string; headerRight?: () => ReactNode };

/** Every list in the app: search, filters, sorting, and forms to add and change records. */
export const Records = ({ name, header }: { name: ResourceName; header: (options: HeaderOptions) => ReactNode }) => {
  const config: ResourceConfig = resources[name];
  const router = useRouter();
  const colors = useColors();
  const { role } = useUser();
  const writes = canWrite(config, role);
  const { data: options } = useOptions();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(config.sort);
  const [order, setOrder] = useState<"asc" | "desc">(config.order ?? "desc");
  const [open, setOpen] = useState<RecordRow | null>(null);
  const [editing, setEditing] = useState<RecordRow | "new" | null>(null);
  const [removing, setRemoving] = useState<RecordRow | null>(null);
  const [showing, setShowing] = useState<RecordRow | null>(null);
  const pictured = name === "students" || name === "teachers" ? name : null;

  const term = useDebounced(search.trim());
  const filtered = Boolean(term) || Object.values(filters).some(Boolean);
  const list = useList(config.path, { search: term, sortBy: sort, sortOrder: order, ...filters });
  const { rows, total } = list;
  const set = (key: string) => (value: string) => setFilters((all) => ({ ...all, [key]: value }));

  const missing = config.needs && options && options[config.needs.list].length === 0 ? config.needs : null;
  const canAdd = writes && !config.addedOn && !missing;
  const add = () => setEditing("new");
  const addLabel = name === "enrollments" ? "Enroll students" : `Add ${config.one}`;

  const [main, ...others] = config.columns;
  const side = others.find((column) => !column.wide) ?? others.find(({ tone }) => tone);
  const sorts = config.columns.filter((column) => column.sort).map(({ sort: key, label }) => [key!, label] as [string, string]);
  if (!sorts.some(([key]) => key === config.sort)) sorts.push([config.sort, "Date added"]);
  const Direction = order === "asc" ? ArrowUp : ArrowDown;

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      {header({
        title: config.title,
        headerRight: canAdd
          ? () => (
              <View style={{ marginRight: name === "teachers" ? 14 : 0 }}>
                <HeaderButton onPress={add}>{name === "enrollments" ? "Enroll" : "Add"}</HeaderButton>
              </View>
            )
          : undefined,
      })}
      <FlatList
        data={rows}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 28, width: "100%", maxWidth: 760, alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isPlaceholderData && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} colors={[colors.accent]} tintColor={colors.muted} progressBackgroundColor={colors.card} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && void list.fetchNextPage()}
        ListHeaderComponent={
          rows.length > 0 || filtered || list.isPending ? (
            <View style={{ gap: 12, paddingBottom: 12 }}>
              <SearchBox value={search} onChange={setSearch} placeholder={config.search} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
                <View style={{ flexDirection: "row" }}>
                  <Filter label="Sort by" all={null} value={sort} choices={sorts} onChange={setSort} />
                  <Pressable accessibilityRole="button" accessibilityLabel={order === "asc" ? "Ascending. Change to descending" : "Descending. Change to ascending"} onPress={() => setOrder(order === "asc" ? "desc" : "asc")} hitSlop={4} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
                    <Direction size={17} color={colors.text2} strokeWidth={1.5} />
                  </Pressable>
                </View>
                {config.filters?.map((filter) => (
                  <Filter key={filter.name} label={filter.label} value={filters[filter.name] ?? ""} choices={choicesFor(filter, options)} onChange={set(filter.name)} />
                ))}
                {config.dates && (["from", "to"] as const).map((key) => <DateField key={key} bare optional label={key === "from" ? "From date" : "To date"} placeholder={key === "from" ? "From" : "To"} value={filters[key] ?? ""} onChange={set(key)} />)}
              </ScrollView>
              {rows.length > 0 && (
                <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
                  {total} {total === 1 ? config.one : config.title.toLowerCase()}
                </Text>
              )}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          list.isPending ? (
            <Loading rows={9} />
          ) : list.error ? (
            <Failed error={list.error} retry={list.refetch} />
          ) : filtered ? (
            <Empty
              drawing="search"
              title="Nothing matches"
              action={
                <Button
                  variant="secondary"
                  onPress={() => {
                    setSearch("");
                    setFilters({});
                  }}
                >
                  Clear filters
                </Button>
              }
            >
              Try a different search or fewer filters.
            </Empty>
          ) : (
            <Empty
              drawing={drawingOf[name]}
              title={missing ? `Add a ${missing.one} first` : `No ${config.title.toLowerCase()} yet`}
              action={
                missing ? (
                  <Button onPress={() => router.push(`/records/${missing.list}`)}>{`Go to ${resources[missing.list].title.toLowerCase()}`}</Button>
                ) : config.addedOn && writes ? (
                  <Button onPress={() => router.navigate(screenOf(config.addedOn!.to, role))}>{config.addedOn.label}</Button>
                ) : canAdd ? (
                  <Button onPress={add}>{addLabel}</Button>
                ) : undefined
              }
            >
              {name === "students" && !writes ? "Students appear here once they are enrolled in a subject you teach" : config.empty}
            </Empty>
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={{ paddingVertical: 16 }} /> : undefined}
        renderItem={({ item, index }) => {
          const last = index === rows.length - 1;
          const note = main!.note?.(item);
          return (
            <Slab index={index} last={last} faded={list.isPlaceholderData}>
              <Row last={last} style={{ minHeight: pictured ? 66 : 62 }} onPress={() => (name === "students" ? router.push(`/students/${item.id}`) : setOpen(item))}>
                {pictured && <Avatar person={{ ...(item as RecordRow & { name: string }), from: pictured }} size={42} />}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2}>{main!.value(item)}</Text>
                  {(note || others.some(({ label }) => label === "Subject")) && (
                    <Text size="sm" tone="muted" numberOfLines={1}>
                      {others.find(({ label }) => label === "Subject")?.value(item) ?? note}
                    </Text>
                  )}
                </View>
                {side &&
                  (side.tone ? (
                    <StatusDot tone={side.tone(item)}>{side.value(item)}</StatusDot>
                  ) : (
                    <Text size="sm" tnum={side.tnum} tone="text2">
                      {side.value(item)}
                    </Text>
                  ))}
              </Row>
            </Slab>
          );
        }}
      />
      {open && (
        <Details
          config={config}
          row={open}
          onClose={() => setOpen(null)}
          onEdit={
            writes
              ? () => {
                  setEditing(open);
                  setOpen(null);
                }
              : undefined
          }
          onDelete={
            writes
              ? () => {
                  setRemoving(open);
                  setOpen(null);
                }
              : undefined
          }
          onCard={
            name === "teachers"
              ? () => {
                  setShowing(open);
                  setOpen(null);
                }
              : undefined
          }
        />
      )}
      {editing === "new" && name === "enrollments" ? (
        <EnrollForm subject={filters.subjectId} onClose={() => setEditing(null)} />
      ) : (
        editing && <RecordForm config={config} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      {showing && (
        <CardSheet
          card={teacherCard(showing)}
          onClose={() => setShowing(null)}
          onEdit={() => {
            setEditing(showing);
            setShowing(null);
          }}
        />
      )}
      {removing && <DeleteRecord config={config} row={removing} onClose={() => setRemoving(null)} />}
    </View>
  );
};
