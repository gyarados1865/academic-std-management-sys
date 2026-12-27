import { must } from "@shared/auth";
import { cardWords, ownCard } from "@shared/card";
import { ago, day, deviceName, number } from "@shared/format";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import { Stack } from "expo-router";
import * as Updates from "expo-updates";
import { useState } from "react";
import { View } from "react-native";

import { CodeInput, EmailInput, PasswordInput } from "@/components/auth-form";
import { PhotoButton } from "@/components/avatar";
import { DeleteAccount } from "@/components/delete-account";
import { Input } from "@/components/fields";
import { IdCard } from "@/components/id-card";
import { Logo } from "@/components/logo";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, HeaderButton, Loading, Notice, Page, Section, Segmented } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { authClient, useSession } from "@/lib/auth";
import { signOut, useOptions, useOwnCard, useStudentHome, useSubmit, useUser } from "@/lib/hooks";
import { deletePhoto, uploadPhoto } from "@/lib/photo";
import { portalOf } from "@/lib/portal";
import { canShare, shareFile } from "@/lib/share";
import { type Theme, useColors, useTheme } from "@/lib/theme";

const Picture = () => {
  const { photoId } = useUser();
  const { person } = useOwnCard();
  const { refetch } = useSession();
  const toast = useToast();
  const save = async (picture: string | null) => {
    await (picture ? uploadPhoto("account", picture) : deletePhoto("account"));
    await Promise.all([refetch(), queryClient.invalidateQueries()]);
    toast(picture ? "Picture saved" : "Picture removed", { saved: Boolean(picture) });
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
      <PhotoButton person={person} removable={Boolean(photoId)} note="Shown beside your name and on your card" onChange={save} />
      <View style={{ flex: 1 }}>
        <Text medium>Profile picture</Text>
        <Text size="sm" tone="text2">
          {photoId ? "Tap it to change or remove it" : person.photoId ? "From your teacher's records. Tap it to add your own" : "Tap it to take or choose one"}
        </Text>
      </View>
    </View>
  );
};

const CardDetails = ({ role }: { role: "student" | "teacher" }) => {
  const user = useUser();
  const { data } = useStudentHome(role === "student");
  const record = data?.records[0];
  const [idNumber, setNumber] = useState(user.idNumber ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const { refetch } = useSession();
  const toast = useToast();
  const { submit, busy, message, fields } = useSubmit(async () => {
    await api("/account/card", { method: "PATCH", body: { phone, address, ...(!record && { idNumber }) } });
    await Promise.all([refetch(), queryClient.invalidateQueries()]);
    toast("Card saved", { saved: true });
  });
  const words = cardWords[role];
  const same = (value: string, saved?: string | null) => value.trim() === (saved ?? "");
  return (
    <Section title={words.title} note={role === "student" ? "Teachers who have you in their records also see your picture, phone number and address" : "Only you can open your card"}>
      <IdCard card={ownCard({ ...user, idNumber, phone, address }, data?.records)} />
      {record ? (
        <View>
          <Text size="sm" tone="text2">
            {words.field}
          </Text>
          <Text>
            {record.registrationNumber}
            <Text tone="muted">, kept by {record.keptBy}</Text>
          </Text>
        </View>
      ) : (
        <Input label={words.field} optional value={idNumber} onChangeText={setNumber} error={fields.idNumber} maxLength={40} autoCapitalize="characters" autoCorrect={false} />
      )}
      <Input label="Phone" optional value={phone} onChangeText={setPhone} error={fields.phone} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
      <Input label="Address" optional value={address} onChangeText={setAddress} error={fields.address} autoComplete="street-address" maxLength={300} multiline />
      {message && !fields.idNumber && !fields.phone && !fields.address ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={same(phone, user.phone) && same(address, user.address) && (Boolean(record) || same(idNumber, user.idNumber))} onPress={() => submit()}>
        Save card
      </Button>
    </Section>
  );
};

const Profile = () => {
  const user = useUser();
  const colors = useColors();
  const { refetch } = useSession();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [changingEmail, setChangingEmail] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.updateUser({ name }));
    await refetch();
    toast("Name saved", { saved: true });
  });
  return (
    <Section title="Profile" note={`Member since ${day(new Date(user.createdAt).toISOString())}. Admins see your name, email address and picture`}>
      <Picture />
      <Input label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={80} />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={name.trim() === user.name || name.trim().length < 2} onPress={() => submit()}>
        Save name
      </Button>
      <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 14, gap: 12 }}>
        <View>
          <Text size="sm" tone="text2">
            Email
          </Text>
          <Text>{user.email}</Text>
        </View>
        <Button variant="secondary" onPress={() => setChangingEmail(true)}>
          Change email
        </Button>
      </View>
      {changingEmail && <ChangeEmail onClose={() => setChangingEmail(false)} />}
    </Section>
  );
};

const ChangeEmail = ({ onClose }: { onClose: () => void }) => {
  const { refetch } = useSession();
  const toast = useToast();
  const [newEmail, setNewEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    if (!sent) {
      await must(authClient.emailOtp.requestEmailChange({ newEmail }));
      return setSent(true);
    }
    await must(authClient.emailOtp.changeEmail({ newEmail, otp }));
    await refetch();
    toast("Email address changed", { saved: true });
    onClose();
  });
  return (
    <Sheet
      title="Change email address"
      note={sent ? `Enter the code sent to ${newEmail}` : "We'll send a code to the new address first"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={sent ? otp.length < 6 : !newEmail} onPress={() => submit()}>
            {sent ? "Change email" : "Send code"}
          </Button>
        </>
      }
    >
      {sent ? <CodeInput value={otp} onChange={setOtp} /> : <EmailInput label="New email address" value={newEmail} onChange={setNewEmail} />}
      {message ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

/** The line under which a teacher's students are listed. */
const Minimum = () => {
  const user = useUser();
  const { refetch } = useSession();
  const toast = useToast();
  const [minimum, setMinimum] = useState(String(user.minimumAttendance));
  const value = Number(minimum);
  const valid = Number.isInteger(value) && value >= 1 && value <= 100;
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.updateUser({ minimumAttendance: value }));
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["analytics"] })]);
    toast("Minimum attendance saved", { saved: true });
  });
  return (
    <>
      <Input label="Minimum attendance, percent" keyboardType="number-pad" value={minimum} onChangeText={setMinimum} tnum error={valid ? undefined : "Enter a whole number from 1 to 100"} hint="Students below this are listed on your overview and in analytics" />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!valid || value === user.minimumAttendance} onPress={() => submit()}>
        Save minimum
      </Button>
    </>
  );
};

const Preferences = () => {
  const { role } = useUser();
  const { theme, setTheme } = useTheme();
  return (
    <Section title="Preferences">
      <View>
        <Text size="sm" tone="text2" style={{ marginBottom: 6 }}>
          Theme
        </Text>
        <Segmented<Theme> label="Theme" value={theme} onChange={setTheme} options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]} />
      </View>
      {portalOf(role) === "teacher" && <Minimum />}
    </Section>
  );
};

const Password = () => {
  const { data: accounts, isPending } = useQuery({ queryKey: ["accounts"], queryFn: () => must(authClient.listAccounts()) });
  const toast = useToast();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }));
    await queryClient.invalidateQueries({ queryKey: ["sessions"] });
    setCurrent("");
    setNew("");
    toast("Password changed. Other devices were signed out");
  });
  if (isPending) return null;
  if (!accounts?.some(({ providerId }) => providerId === "credential")) {
    return (
      <Section title="Password" note="You sign in with emailed codes">
        <Text tone="text2">To add a password, sign out and choose "Forgot your password?". A code sent to your email confirms it's you.</Text>
        <Button variant="secondary" onPress={signOut}>
          Sign out
        </Button>
      </Section>
    );
  }
  return (
    <Section title="Password" note="Changing it signs out your other devices">
      <PasswordInput label="Current password" value={currentPassword} onChange={setCurrent} />
      <PasswordInput fresh label="New password" value={newPassword} onChange={setNew} hint="At least 10 characters" />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!currentPassword || newPassword.length < 10} onPress={() => submit()}>
        Change password
      </Button>
    </Section>
  );
};

const Devices = () => {
  const colors = useColors();
  const { data: session } = useSession();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => must(authClient.listSessions()) });
  const { submit, busy, message } = useSubmit(async (token?: string) => {
    await must(token ? authClient.revokeSession({ token }) : authClient.revokeOtherSessions());
    await queryClient.invalidateQueries({ queryKey: ["sessions"] });
  });
  const current = session?.session.id;
  const list = [...(sessions.data ?? [])].sort((a, b) => Number(b.id === current) - Number(a.id === current) || +new Date(b.updatedAt) - +new Date(a.updatedAt));
  return (
    <Section title="Devices" note="Where you're signed in">
      {sessions.isPending && <Loading rows={2} />}
      {list.length > 0 && (
        <View>
          {list.map(({ id, userAgent, updatedAt, token }, index) => (
            <View key={id} style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: index ? 1 : 0, borderColor: colors.line }}>
              <View style={{ flex: 1 }}>
                <Text>{deviceName(userAgent)}</Text>
                <Text size="sm" tone="muted">
                  {id === current ? "This device" : `Last used ${ago(new Date(updatedAt).toISOString())}`}
                </Text>
              </View>
              {id !== current && (
                <Button variant="quiet" disabled={busy} onPress={() => submit(token)}>
                  Sign out
                </Button>
              )}
            </View>
          ))}
        </View>
      )}
      {sessions.error || message ? <Notice>{sessions.error?.message || message}</Notice> : null}
      {list.length > 1 && (
        <Button variant="secondary" busy={busy} onPress={() => submit()}>
          Sign out all other devices
        </Button>
      )}
    </Section>
  );
};

const shareExport = async () =>
  shareFile(`sms-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await api<Record<string, unknown>>("/account/export"), null, 2), { title: "Save your data", mimeType: "application/json", UTI: "public.json" });

const Data = () => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [clearing, setClearing] = useState(false);
  const empty = options?.departments.length === 0;
  const download = useSubmit(shareExport);
  const sample = useSubmit(async () => {
    await api("/account/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added");
  });
  return (
    <Section title="Your data" note="Other teachers can't open your workspace, and admins only see totals. A student sees the records that hold their email address. Photos aren't part of the download">
      {canShare && (
        <Button variant="secondary" busy={download.busy} onPress={() => download.submit()}>
          Download everything
        </Button>
      )}
      {empty ? (
        <Button variant="secondary" busy={sample.busy} onPress={() => sample.submit()}>
          Add sample data
        </Button>
      ) : (
        <Button variant="danger" onPress={() => setClearing(true)}>
          Clear workspace
        </Button>
      )}
      {download.message || sample.message ? <Notice>{download.message || sample.message}</Notice> : null}
      {clearing && (
        <Confirm
          title="Clear your workspace?"
          action="Clear workspace"
          body="Every department, course, student, teacher, attendance mark and result in your workspace will be deleted for good. Your account stays. Download a copy first if you might need it."
          onClose={() => setClearing(false)}
          onConfirm={async () => {
            const { data } = await api<{ data: { count: number } }>("/account/clear", { method: "POST", body: { confirm: "DELETE" } });
            await queryClient.invalidateQueries();
            toast(`${number(data.count)} records deleted`);
          }}
        />
      )}
    </Section>
  );
};

const deletion = {
  student: { goes: "Your account and class requests, for good", body: "Your account will be deleted straight away. The attendance and marks your teachers keep stay with them. This can't be undone." },
  teacher: { goes: "Your account and everything in it, for good", body: "Your account and every record in it will be deleted straight away. This can't be undone." },
  admin: { goes: "Your account, for good", body: "Your account will be deleted straight away. This can't be undone." },
};

const Delete = () => {
  const { goes, body } = deletion[portalOf(useUser().role)];
  const [open, setOpen] = useState(false);
  return (
    <Section title="Delete account" note={goes}>
      <Button variant="danger" onPress={() => setOpen(true)}>
        Delete account
      </Button>
      {open && <DeleteAccount body={body} onClose={() => setOpen(false)} />}
    </Section>
  );
};

/** Updates download in the background. This offers the restart that puts one in place. */
const Version = () => {
  const { isUpdatePending } = Updates.useUpdates();
  return (
    <View style={{ alignItems: "center", gap: 14, paddingTop: 24 }}>
      <Logo width={150} />
      {isUpdatePending && (
        <Button variant="secondary" onPress={() => Updates.reloadAsync()}>
          Restart to finish updating
        </Button>
      )}
      <Text size="sm" tone="muted">
        Version {Constants.expoConfig?.version}
      </Text>
    </View>
  );
};

export default function Account() {
  const role = portalOf(useUser().role);
  return (
    <Page>
      <Stack.Screen options={{ headerRight: () => <HeaderButton onPress={() => void signOut()}>Sign out</HeaderButton> }} />
      <Profile />
      {role !== "admin" && <CardDetails role={role} />}
      <Preferences />
      <Password />
      <Devices />
      {role === "teacher" && <Data />}
      <Delete />
      <Version />
    </Page>
  );
}
