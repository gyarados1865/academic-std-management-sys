import { type FormField, type ResourceConfig, type Values, choicesFor, formBody, startingValue } from "@shared/resources";
import type { Row } from "@shared/types";
import { useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useDebounced, useList, useOptions, useSubmit } from "@/lib/hooks";
import { deletePhoto, uploadPhoto } from "@/lib/photo";
import { useColors } from "@/lib/theme";
import { Avatar, PhotoButton } from "./avatar";
import { DateField } from "./date-field";
import { Input, SearchBox, Select } from "./fields";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { useToast } from "./toast";
import { Button, Checkbox, Notice } from "./ui";

const keyboards = { text: "default", email: "email-address", tel: "phone-pad", number: "decimal-pad", textarea: "default" } as const;

export const RecordForm = ({ config, row, onClose }: { config: ResourceConfig; row: Row | null; onClose: () => void }) => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [values, setValues] = useState<Values>(() => Object.fromEntries(config.fields.map((field) => [field.name, startingValue(field, row)])));

  // Nothing chosen, a new picture to upload, or null to take the current one away.
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  // Once the person is saved, a second try after a failed upload must not add them twice.
  const [savedId, setSavedId] = useState(row?.id);

  const { submit, busy, fields: errors, message } = useSubmit(async () => {
    const { data } = await api<{ data: Row }>(savedId ? `/${config.path}/${savedId}` : `/${config.path}`, { method: savedId ? "PATCH" : "POST", body: formBody(config, values) });
    setSavedId(data.id);
    if (photo) await uploadPhoto(`${config.path}/${data.id}`, photo);
    if (photo === null && row?.photoId) await deletePhoto(`${config.path}/${data.id}`);
    await queryClient.invalidateQueries();
    toast(row ? "Changes saved" : `${config.one.charAt(0).toUpperCase()}${config.one.slice(1)} added`, { saved: true });
    onClose();
  });
  const pictured = config.path === "students" || config.path === "teachers" ? config.path : null;
  const seen = pictured === "teachers" ? "You, the admins and the teacher can see it" : "You, their teachers, the admins and the student can see it";
  const shown = config.fields.some(({ name }) => errors[name]);
  const incomplete = config.fields.some(({ name, optional, type }) => !optional && type !== "checkbox" && !String(values[name]).trim());

  const control = (field: FormField) => {
    const { name, label, type = "text", optional, hint } = field;
    const value = String(values[name]);
    const set = (next: string | boolean) => setValues((all) => ({ ...all, [name]: next }));
    const shared = { label, optional, hint, error: errors[name] };
    if (type === "checkbox") return <Checkbox key={name} label={label} checked={Boolean(values[name])} onChange={set} />;
    if (field.choices || field.from) return <Select key={name} {...shared} value={value} choices={choicesFor(field, options)} onChange={set} />;
    if (type === "date") return <DateField key={name} {...shared} value={value} onChange={set} />;
    return (
      <Input key={name} {...shared} value={value} onChangeText={set} keyboardType={keyboards[type]} multiline={type === "textarea"} autoCapitalize={type === "email" || name === "code" ? "none" : "sentences"} autoCorrect={type === "textarea"} />
    );
  };

  return (
    <Sheet
      title={row ? `Edit ${config.one}` : `Add ${config.one}`}
      note={row && config.fields.length < 4 ? config.describe(row) : undefined}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={incomplete} onPress={() => submit()}>
            {row ? "Save changes" : `Add ${config.one}`}
          </Button>
        </>
      }
    >
      {pictured && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
          <PhotoButton person={{ id: row?.id ?? "new", name: String(values.name || row?.name || ""), photoId: row?.photoId, from: pictured }} size={68} src={photo} note={seen} onChange={setPhoto} />
          <View style={{ flex: 1 }}>
            <Text size="sm" tone="text2">
              Photo (optional)
            </Text>
            <Text size="sm" tone="muted">
              {seen}
            </Text>
          </View>
        </View>
      )}
      {config.fields.map(control)}
      {message && !shown ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

/** Choose a subject, tick the students. */
export const EnrollForm = ({ subject = "", onClose }: { subject?: string; onClose: () => void }) => {
  const { data: options } = useOptions();
  const colors = useColors();
  const toast = useToast();
  const [subjectId, setSubjectId] = useState(subject);
  const [semesterId, setSemesterId] = useState("");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const students = useList("students", { search: useDebounced(search.trim()), semesterId, isActive: "true", limit: 100, sortBy: "name", sortOrder: "asc" });
  const { rows } = students;
  const allChosen = rows.length > 0 && rows.every(({ id }) => chosen.includes(id));

  const { submit, busy, message } = useSubmit(async () => {
    const { data } = await api<{ data: { count: number } }>("/department/enroll", { method: "POST", body: { subjectId, studentIds: chosen } });
    await queryClient.invalidateQueries();
    const already = chosen.length - data.count;
    toast(`${data.count} enrolled${already ? `, ${already} already in this subject` : ""}`, { saved: true });
    onClose();
  });

  return (
    <Sheet
      title="Enroll students"
      note="For a subject outside their semester, like one they take again"
      onClose={onClose}
      fixed
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={!subjectId || !chosen.length} onPress={() => submit()}>
            {chosen.length ? `Enroll ${chosen.length}` : "Enroll"}
          </Button>
        </>
      }
    >
      <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Select label="Subject" value={subjectId} choices={choicesFor({ from: "subjects" }, options)} onChange={setSubjectId} />
        </View>
        <View style={{ flex: 1 }}>
          <Select label="Students of" value={semesterId} choices={[["", "All semesters"], ...choicesFor({ from: "semesters" }, options)]} onChange={setSemesterId} />
        </View>
      </View>
      <SearchBox value={search} onChange={setSearch} placeholder="Name or roll number" />
      <FlatList
        data={rows}
        extraData={chosen}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        style={{ height: 320, flexShrink: 1, marginTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 18 }}
        onEndReached={() => students.hasNextPage && !students.isFetchingNextPage && void students.fetchNextPage()}
        ListHeaderComponent={
          rows.length > 0 ? (
            <View style={{ paddingHorizontal: 14, backgroundColor: colors.raised, borderTopLeftRadius: 17, borderTopRightRadius: 17 }}>
              <Checkbox label={`All ${rows.length} shown`} checked={allChosen} onChange={() => setChosen(allChosen ? chosen.filter((id) => !rows.some((row) => row.id === id)) : [...new Set([...chosen, ...rows.map(({ id }) => id)])])} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          students.isPending ? (
            <ActivityIndicator color={colors.muted} style={{ paddingVertical: 64 }} />
          ) : (
            <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 64 }}>
              {search || semesterId ? "No students match" : "No students yet"}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 14, paddingVertical: 4, borderTopWidth: 1, borderColor: colors.line }}>
            <Checkbox label={item.name} note={item.registrationNumber} picture={<Avatar person={item as Row & { name: string }} size={30} />} checked={chosen.includes(item.id)} onChange={(checked) => setChosen(checked ? [...chosen, item.id] : chosen.filter((id) => id !== item.id))} />
          </View>
        )}
      />
      {message ? (
        <View style={{ marginTop: 12 }}>
          <Notice>{message}</Notice>
        </View>
      ) : null}
    </Sheet>
  );
};
