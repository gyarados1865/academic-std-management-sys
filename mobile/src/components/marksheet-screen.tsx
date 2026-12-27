import { gradeFor, gradeLabel } from "@shared/format";
import { averageOf, defaultSubject, markProblem, parseMarks } from "@shared/marks";
import type { Marksheet } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import { Platform, TextInput, View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useOptions, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Input, useFieldStyle } from "./fields";
import { useDiscard } from "./sheet";
import { SheetScreen } from "./sheet-screen";
import { NoSubjects, NobodyEnrolled, SubjectPicker } from "./subject-picker";
import { Text, fonts } from "./text";
import { useToast } from "./toast";
import { Button, Failed, HeaderButton, Loading, Notice, Page } from "./ui";

const Sheet = ({ sheet, controls }: { sheet: Marksheet; controls: (guard: (change: () => void) => void) => ReactNode }) => {
  const canMark = useUser().role === "teacher";
  const colors = useColors();
  const fieldStyle = useFieldStyle();
  const toast = useToast();
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const savedMarks = Object.fromEntries(sheet.students.map(({ id, result }) => [id, result ? String(result.marks) : ""]));
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [totalText, setTotalText] = useState(String(sheet.totalMarks));
  const [focused, setFocused] = useState<string | null>(null);

  const marks: Record<string, string> = { ...savedMarks, ...changes };
  const total = parseMarks(totalText) || null;
  const problemWith = (id: string) => markProblem(marks[id]!, { total, saved: savedMarks[id]! });

  const entered = sheet.students.filter(({ id }) => marks[id]!.trim());
  const problems = sheet.students.filter(({ id }) => problemWith(id)).length;
  const dirty = totalText !== String(sheet.totalMarks) || sheet.students.some(({ id }) => marks[id] !== savedMarks[id]);
  const average = averageOf(total ? entered.flatMap(({ id }) => (problemWith(id) ? [] : [(parseMarks(marks[id]!)! / total) * 100])) : []);
  const { guard, dialog } = useDiscard(dirty, "The marks you changed on this sheet haven't been saved.");

  const { submit, busy, message } = useSubmit(async () => {
    const entries = entered.map(({ id }) => ({ studentId: id, marks: parseMarks(marks[id]!) }));
    await api("/marksheet", { method: "PUT", body: { subjectId: sheet.subject.id, totalMarks: total, marks: entries } });
    await queryClient.invalidateQueries();
    setChanges({});
    if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast(`Marks saved for ${sheet.subject.name}`, { saved: true });
  });

  return (
    <>
      <SheetScreen
        students={sheet.students}
        extra={[changes, totalText, focused]}
        header={
          <>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 3 }}>{controls(guard)}</View>
              {canMark && (
                <View style={{ flex: 2 }}>
                  <Input label="Total marks" keyboardType="decimal-pad" value={totalText} onChangeText={setTotalText} error={total ? undefined : "Enter a number"} tnum />
                </View>
              )}
            </View>
            <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
              {entered.length} of {sheet.students.length} entered{average !== null && `, average ${average}%`}
              {!canMark && `, taught by ${sheet.subject.teacher?.name ?? "nobody yet"}`}
            </Text>
          </>
        }
        renderStudent={({ id, name, registrationNumber, photoId }, index, last) => {
          const problem = problemWith(id);
          const value = parseMarks(marks[id]!);
          const grade = value !== null && total !== null && !problem ? gradeFor(value, total) : null;
          return (
            <View style={{ minHeight: 64, flexDirection: "row", alignItems: "center", borderBottomWidth: last ? 0 : 1, borderColor: colors.rule, paddingRight: 18 }}>
              <View style={{ flex: 1, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 14, paddingRight: 8, borderRightWidth: 1, borderColor: colors.margin, marginRight: 12 }}>
                <Avatar person={{ id, name, photoId }} size={36} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>{name}</Text>
                  <Text size="xs" tnum={!problem} tone={problem ? "danger" : "muted"} numberOfLines={1}>
                    {problem || registrationNumber}
                  </Text>
                </View>
              </View>
              {!canMark ? (
                <Text tnum tone="text2">{value === null ? "–" : `${value} / ${total}`}</Text>
              ) : (
                <TextInput
                  ref={(input) => {
                    inputs.current[index] = input;
                  }}
                  accessibilityLabel={`Marks for ${name}`}
                  accessibilityHint={problem || undefined}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  submitBehavior="submit"
                  returnKeyType={last ? "done" : "next"}
                  onSubmitEditing={() => (last ? inputs.current[index]?.blur() : inputs.current[index + 1]?.focus())}
                  value={marks[id]}
                  onChangeText={(text) => setChanges((all) => ({ ...all, [id]: text.replace(",", ".") }))}
                  onFocus={() => setFocused(id)}
                  onBlur={() => setFocused(null)}
                  cursorColor={colors.accent}
                  style={[fieldStyle({ focused: focused === id, error: Boolean(problem) }), { width: 84, minHeight: 44, textAlign: "right", color: colors.text, fontFamily: fonts.sans, fontSize: 16, outlineWidth: 0 }]}
                />
              )}
              <Text tnum tone={grade === "F" ? "danger" : "text"} style={{ width: 36, textAlign: "right" }}>
                {grade ? gradeLabel(grade) : ""}
              </Text>
            </View>
          );
        }}
        footer={
          canMark && (
            <>
              {message ? <Notice>{message}</Notice> : null}
              <Button disabled={!dirty || problems > 0 || !total || !entered.length} busy={busy} onPress={() => submit()}>
                {busy ? "Saving" : dirty || !entered.length ? "Save marks" : "Saved"}
              </Button>
            </>
          )
        }
      />
      {dialog}
    </>
  );
};

/** The marks of one subject. Its teacher enters them, and the head of department can read them. */
export const MarksheetScreen = ({ header }: { header: (options: { headerRight: () => ReactNode }) => ReactNode }) => {
  const router = useRouter();
  const options = useOptions();
  const [chosen, setSubject] = useState("");
  const known = options.data?.subjects.some(({ id }) => id === chosen);
  const subjectId = known ? chosen : defaultSubject(options.data);

  const sheet = useQuery({
    queryKey: ["marksheet", subjectId],
    queryFn: () => api<{ data: Marksheet }>("/marksheet", { query: { subjectId } }).then(({ data }) => data),
    enabled: Boolean(subjectId),
  });
  const controls = (guard: (change: () => void) => void) => options.data && <SubjectPicker options={options.data} value={subjectId} onChange={(id) => guard(() => setSubject(id))} />;

  return (
    <View style={{ flex: 1 }}>
      {header({ headerRight: () => <View style={{ marginRight: 14 }}><HeaderButton onPress={() => router.push("/records/results")}>Records</HeaderButton></View> })}
      {sheet.data && sheet.data.students.length > 0 ? (
        <Sheet key={`${subjectId} ${sheet.data.totalMarks}`} sheet={sheet.data} controls={controls} />
      ) : (
        <Page refresh={() => Promise.all([options.refetch(), subjectId && sheet.refetch()])} refreshing={sheet.isRefetching}>
          {options.error && !options.data ? (
            <Failed error={options.error} retry={options.refetch} />
          ) : !options.data ? (
            <Loading />
          ) : options.data.subjects.length === 0 ? (
            <NoSubjects />
          ) : (
            <>
              {controls((change) => change())}
              {sheet.isPending ? <Loading rows={9} /> : sheet.error ? <Failed error={sheet.error} retry={sheet.refetch} /> : <NobodyEnrolled />}
            </>
          )}
        </Page>
      )}
    </View>
  );
};
