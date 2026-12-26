import { must } from "@shared/auth";
import { ago, day, deviceName, number } from "@shared/format";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Updates from "expo-updates";
import { useState } from "react";
import { Platform, View } from "react-native";

import { CodeInput, EmailInput, PasswordInput } from "@/components/auth-form";
import { Input } from "@/components/fields";
import { Logo } from "@/components/logo";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Loading, Notice, Page, Section, Segmented } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { authClient, useSession } from "@/lib/auth";
import { signOut, useOptions, useSubmit, useUser } from "@/lib/hooks";
import { type Theme, useColors, useTheme } from "@/lib/theme";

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
    <Section title="Profile" note={`Member since ${day(new Date(user.createdAt).toISOString())}`}>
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

const Preferences = () => {
  const user = useUser();
  const { refetch } = useSession();
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const [minimum, setMinimum] = useState(String(user.minimumAttendance));
  const value = Number(minimum);
  const valid = Number.isInteger(value) && value >= 1 && value <= 100;
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.updateUser({ minimumAttendance: value }));
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["analytics"] })]);
    toast("Minimum attendance saved", { saved: true });
  });
  return (
    <Section title="Preferences">
      <View>
        <Text size="sm" tone="text2" style={{ marginBottom: 6 }}>
          Theme
        </Text>
        <Segmented<Theme> label="Theme" value={theme} onChange={setTheme} options={[["system", "System"], ["light", "Light"], ["dark", "Dark"]]} />
      </View>
      <Input label="Minimum attendance, percent" keyboardType="number-pad" value={minimum} onChangeText={setMinimum} mono error={valid ? undefined : "Enter a whole number from 1 to 100"} hint="Students below this are listed on your overview and in analytics" />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!valid || value === user.minimumAttendance} onPress={() => submit()}>
        Save minimum
      </Button>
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

/** Saves the export to a file and lets the person choose where it goes. */
const shareExport = async () => {
  const text = JSON.stringify(await api<Record<string, unknown>>("/account/export"), null, 2);
  const file = new File(Paths.cache, `academic-export-${new Date().toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.write(text);
  try {
    await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "Save your data" });
  } finally {
    // The copy in the app's own storage has done its job.
    if (file.exists) file.delete();
  }
};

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
    <Section title="Your data" note="Other accounts can't open your workspace. Admins only see totals">
      {Platform.OS !== "web" && (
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

const DeleteAccount = () => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const { refetch } = useSession();
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.deleteUser({ password }));
    queryClient.clear();
    await refetch();
  });
  return (
    <Section title="Delete account" note="Your account and everything in it, for good">
      <Button variant="danger" onPress={() => setOpen(true)}>
        Delete account
      </Button>
      {open && (
        <Sheet
          title="Delete your account?"
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button variant="secondary" onPress={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" busy={busy} disabled={!password} onPress={() => submit()}>
                Delete account
              </Button>
            </>
          }
        >
          <Text tone="text2">Your account and every record in it will be deleted straight away. This can't be undone.</Text>
          <PasswordInput value={password} onChange={setPassword} hint="No password yet? Sign out and reset it first" />
          {message ? <Notice>{message}</Notice> : null}
        </Sheet>
      )}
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
  return (
    <Page>
      <Profile />
      <Preferences />
      <Password />
      <Devices />
      <Data />
      <DeleteAccount />
      <Version />
    </Page>
  );
}
