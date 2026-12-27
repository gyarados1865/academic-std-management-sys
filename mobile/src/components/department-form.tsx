import type { OwnDepartment } from "@shared/types";
import { useState } from "react";
import { KeyboardAvoidingView, View } from "react-native";

import { api, queryClient } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";
import { Drawing } from "./drawing";
import { Input } from "./fields";
import { Text } from "./text";
import { useToast } from "./toast";
import { Button, Card, Notice, Page } from "./ui";

/** The same fields for setting a department up and for changing it later. */
export const DepartmentForm = ({ department }: { department?: OwnDepartment }) => {
  const toast = useToast();
  const saved = {
    name: department?.name ?? "",
    code: department?.code ?? "",
    description: department?.description ?? "",
    minimumAttendance: String(department?.minimumAttendance ?? 75),
  };
  const [values, setValues] = useState(saved);
  const minimum = Number(values.minimumAttendance);
  const valid = Number.isInteger(minimum) && minimum >= 1 && minimum <= 100;
  const same = (Object.keys(saved) as (keyof typeof saved)[]).every((key) => saved[key] === values[key]);

  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/department", { method: department ? "PATCH" : "POST", body: { ...values, minimumAttendance: minimum } });
    await queryClient.invalidateQueries();
    toast(department ? "Changes saved" : "Your department is ready", { saved: true });
  });
  const field = (name: keyof typeof values) => ({ value: values[name], onChangeText: (text: string) => setValues({ ...values, [name]: text }), error: fields[name] });

  return (
    <>
      <Input label="Name" {...field("name")} hint="Like Computer Science" maxLength={120} />
      <Input label="Code" {...field("code")} hint="Short and unique, like CS" maxLength={20} autoCapitalize="characters" autoCorrect={false} />
      <Input label="Description" {...field("description")} hint="Students and teachers see it when they choose a department" maxLength={1000} multiline optional />
      <Input
        label="Minimum attendance, percent"
        {...field("minimumAttendance")}
        error={fields.minimumAttendance ?? (valid ? undefined : "Enter a whole number from 1 to 100")}
        hint="Students below this get a warning, and are listed for you and their teachers"
        keyboardType="number-pad"
        tnum
      />
      {message && !Object.keys(fields).length ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!valid || values.name.trim().length < 2 || values.code.trim().length < 2 || (Boolean(department) && same)} onPress={() => submit()}>
        {department ? "Save changes" : "Set up department"}
      </Button>
    </>
  );
};

/** The first thing a head of department sees. */
export const NewDepartment = () => (
  <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
    <Page>
      <View style={{ alignItems: "center", paddingTop: 4 }}>
        <Drawing name="school" width={190} />
      </View>
      <View style={{ paddingHorizontal: 4 }}>
        <Text medium size="xl" accessibilityRole="header">
          Set up your department
        </Text>
        <Text tone="text2" style={{ marginTop: 4 }}>
          Its courses, teachers and students come next
        </Text>
      </View>
      <Card style={{ gap: 16 }}>
        <DepartmentForm />
      </Card>
      <Text size="sm" tone="text2" style={{ marginHorizontal: 4 }}>
        Taking over a department that is already here? Ask an admin to hand it to you, with everything in it.
      </Text>
    </Page>
  </KeyboardAvoidingView>
);
