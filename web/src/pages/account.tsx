import { useQuery } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router";

import { cardWords, ownCard } from "@shared/card";
import { ago, day, deviceName, number } from "@shared/format";
import type { Portal } from "@shared/types";
import { PhotoButton } from "../components/avatar";
import { IdCard } from "../components/id-card";
import { Presence } from "../components/motion";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Input, Loading, Notice, PageHeader, Segmented, Textarea, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { authClient, must, signOut, useSession } from "../lib/auth";
import { useOptions, useStudentHome, useSubmit, useUser } from "../lib/hooks";
import { deletePhoto, uploadPhoto } from "../lib/photo";
import { type Theme, setTheme, useTheme } from "../lib/theme";

const Section = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <Card className="grid gap-x-10 gap-y-5 p-7! lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] max-sm:p-5!">
    <div>
      <h2 className="font-medium">{title}</h2>
      {note && <p className="mt-1 text-sm text-text-2">{note}</p>}
    </div>
    <div className="max-w-120 min-w-0">{children}</div>
  </Card>
);

const form = (run: () => unknown) => ({
  onSubmit: (event: FormEvent) => {
    event.preventDefault();
    void run();
  },
});

const Picture = () => {
  const user = useUser();
  const { data } = useStudentHome(user.role === "student");
  const { person } = ownCard(user, data?.records);
  const { refetch } = useSession();
  const toast = useToast();
  // Shown while it is being saved.
  const [picked, setPicked] = useState<string | null>(null);
  const { submit, busy, message } = useSubmit(async (dataUrl: string | null) => {
    setPicked(dataUrl);
    try {
      await (dataUrl ? uploadPhoto("account", dataUrl) : deletePhoto("account"));
      await Promise.all([refetch(), queryClient.invalidateQueries()]);
      toast(dataUrl ? "Picture saved" : "Picture removed", { saved: Boolean(dataUrl) });
    } finally {
      setPicked(null);
    }
  });

  return (
    <div className="mb-6 border-b border-line pb-6">
      <div className="flex items-center gap-5">
        <PhotoButton person={person} size={88} src={picked} onPick={(dataUrl) => void submit(dataUrl)} />
        <div className="min-w-0 text-sm">
          <p className="font-medium">Profile picture</p>
          {user.photoId ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit(null)}
              className="mt-0.5 rounded font-medium text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline"
            >
              Remove picture
            </button>
          ) : (
            <p className="mt-0.5 text-text-2">{person.photoId ? "From your teacher's records. Add your own to replace it" : "Choose a photo from this device"}</p>
          )}
        </div>
      </div>
      {message && (
        <div className="mt-4">
          <Notice>{message}</Notice>
        </div>
      )}
    </div>
  );
};

const CardDetails = () => {
  const user = useUser();
  const role = user.role as "student" | "teacher";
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
    <Section
      title={words.title}
      note={
        role === "student"
          ? "Teachers who have you in their records also see your picture, phone number and address"
          : "Only you can open your card"
      }
    >
      <IdCard card={ownCard({ ...user, idNumber, phone, address }, data?.records)} className="mb-6 ring-1 ring-line" />
      <form {...form(submit)} className="space-y-5">
        {record ? (
          <div>
            <p className="text-sm text-text-2">{words.field}</p>
            <p>
              <span className="tnum">{record.registrationNumber}</span>
              <span className="text-muted">, kept by {record.keptBy}</span>
            </p>
          </div>
        ) : (
          <Input label={words.field} value={idNumber} onChange={(event) => setNumber(event.target.value)} error={fields.idNumber} maxLength={40} optional />
        )}
        <Input label="Phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} error={fields.phone} autoComplete="tel" maxLength={30} optional />
        <Textarea label="Address" value={address} onChange={(event) => setAddress(event.target.value)} error={fields.address} autoComplete="street-address" maxLength={300} rows={2} optional />
        {message && !fields.idNumber && !fields.phone && !fields.address && <Notice>{message}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy} disabled={same(phone, user.phone) && same(address, user.address) && (Boolean(record) || same(idNumber, user.idNumber))}>
            Save card
          </Button>
          <Link to={role === "student" ? "/student/card" : "/cards?of=yours"} className={buttonClass("secondary")}>
            Print or download
          </Link>
        </div>
      </form>
    </Section>
  );
};

const Profile = () => {
  const user = useUser();
  const { refetch } = useSession();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [changingEmail, setChangingEmail] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.updateUser({ name }));
    await refetch();
    toast("Name saved");
  });

  return (
    <Section title="Profile" note={`Member since ${day(new Date(user.createdAt).toISOString())}. Admins see your name, email address and picture`}>
      <Picture />
      <form {...form(submit)} className="space-y-5">
        <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required />
        {message && <Notice>{message}</Notice>}
        <Button type="submit" busy={busy} disabled={name.trim() === user.name}>
          Save name
        </Button>
      </form>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <div className="mr-auto min-w-0">
          <p className="text-sm text-text-2">Email</p>
          <p className="break-all">{user.email}</p>
        </div>
        <Button variant="secondary" onClick={() => setChangingEmail(true)}>
          Change email
        </Button>
      </div>
      <Presence>{changingEmail && <ChangeEmail onClose={() => setChangingEmail(false)} />}</Presence>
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
    toast("Email address changed");
    onClose();
  });

  return (
    <Dialog title="Change email address" note={sent ? `Enter the code sent to ${newEmail}` : "We'll send a code to the new address first"} onClose={onClose}>
      <form {...form(submit)} className="contents">
        <DialogBody>
          <div className="space-y-5">
            {sent ? (
              <Input
                key="code"
                label="Code"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                required
                autoFocus
                className="tnum tracking-[0.3em]"
              />
            ) : (
              <Input
                key="email"
                label="New email address"
                type="email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                autoComplete="email"
                required
                autoFocus
              />
            )}
            {message && <Notice>{message}</Notice>}
          </div>
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {sent ? "Change email" : "Send code"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

const Preferences = () => {
  const user = useUser();
  const { refetch } = useSession();
  const toast = useToast();
  const theme = useTheme();
  const [minimum, setMinimum] = useState(String(user.minimumAttendance));
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.updateUser({ minimumAttendance: Number(minimum) }));
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["analytics"] })]);
    toast("Minimum attendance saved");
  });

  return (
    <Section title="Preferences">
      <p className="mb-1.5 text-sm text-text-2">Theme</p>
      <Segmented<Theme>
        label="Theme"
        value={theme}
        onChange={setTheme}
        options={[
          ["system", "System"],
          ["light", "Light"],
          ["dark", "Dark"],
        ]}
      />
      {user.role === "teacher" && (
        <form {...form(submit)} className="mt-6 space-y-5 border-t border-line pt-5">
          <Input
            label="Minimum attendance, percent"
            type="number"
            min={1}
            max={100}
            step={1}
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
            required
            className="max-w-32"
            hint="Students below this are listed on your overview and in analytics"
          />
          {message && <Notice>{message}</Notice>}
          <Button type="submit" busy={busy} disabled={Number(minimum) === user.minimumAttendance}>
            Save minimum
          </Button>
        </form>
      )}
    </Section>
  );
};

const Password = () => {
  const { data: accounts, isPending } = useQuery({ queryKey: ["accounts"], queryFn: () => must(authClient.listAccounts()) });
  const hasPassword = accounts?.some(({ providerId }) => providerId === "credential");
  const navigate = useNavigate();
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
  if (!hasPassword) {
    return (
      <Section title="Password" note="You sign in with emailed codes">
        <p className="mb-4 text-text-2">To add a password, sign out and use the password reset. A code sent to your email confirms it's you.</p>
        <Button
          variant="secondary"
          onClick={async () => {
            await signOut();
            navigate("/reset-password");
          }}
        >
          Sign out and set a password
        </Button>
      </Section>
    );
  }
  return (
    <Section title="Password" note="Changing it signs out your other devices">
      <form {...form(submit)} className="space-y-5">
        <Input label="Current password" type="password" value={currentPassword} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required />
        <Input
          label="New password"
          type="password"
          value={newPassword}
          onChange={(event) => setNew(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
          hint="At least 10 characters"
        />
        {message && <Notice>{message}</Notice>}
        <Button type="submit" busy={busy}>
          Change password
        </Button>
      </form>
    </Section>
  );
};

const Devices = () => {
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
      {sessions.isPending ? (
        <Loading rows={2} />
      ) : (
        <ul className="-my-3">
          {list.map(({ id, userAgent, updatedAt, token }) => (
            <li key={id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
              <div className="mr-auto min-w-0">
                <p>{deviceName(userAgent)}</p>
                <p className="text-[13px] text-muted">{id === current ? "This device" : `Last used ${ago(new Date(updatedAt).toISOString())}`}</p>
              </div>
              {id !== current && (
                <Button variant="quiet" busy={busy} onClick={() => submit(token)}>
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {(sessions.error || message) && <Notice>{sessions.error?.message || message}</Notice>}
      {list.length > 1 && (
        <Button variant="secondary" busy={busy} className="mt-5" onClick={() => submit()}>
          Sign out all other devices
        </Button>
      )}
    </Section>
  );
};

const Data = () => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [clearing, setClearing] = useState(false);
  const empty = options?.departments.length === 0;

  const download = useSubmit(async () => {
    const records = await api<Record<string, unknown>>("/account/export");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: "application/json" }));
    link.download = `sms-export-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  const sample = useSubmit(async () => {
    await api("/account/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added");
  });

  return (
    <Section title="Your data" note="Other teachers can't open your workspace, and admins only see totals. A student sees the records that hold their email address. Photos aren't part of the download">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" busy={download.busy} onClick={() => download.submit()}>
          Download everything
        </Button>
        {empty ? (
          <Button variant="secondary" busy={sample.busy} onClick={() => sample.submit()}>
            Add sample data
          </Button>
        ) : (
          <Button variant="danger" onClick={() => setClearing(true)}>
            Clear workspace
          </Button>
        )}
      </div>
      {(download.message || sample.message) && (
        <div className="mt-4">
          <Notice>{download.message || sample.message}</Notice>
        </div>
      )}
      <Presence>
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
      </Presence>
    </Section>
  );
};

const DeleteAccount = () => {
  const { role } = useUser();
  const keeps = { student: "Your account and class requests, for good", teacher: "Your account and everything in it, for good", admin: "Your account, for good" }[role as Portal];
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const { refetch } = useSession();
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.deleteUser({ password }));
    queryClient.clear();
    await refetch();
  });
  return (
    <Section title="Delete account" note={keeps}>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Presence>
        {open && (
          <Dialog title="Delete your account?" onClose={() => setOpen(false)}>
            <form {...form(submit)} className="contents">
              <DialogBody>
                <div className="space-y-5">
                  <p className="text-text-2">
                    {role === "student"
                      ? "Your account will be deleted straight away. The attendance and marks your teachers keep stay with them. This can't be undone."
                      : "Your account and every record in it will be deleted straight away. This can't be undone."}
                  </p>
                  <Input
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    autoFocus
                    hint={
                      <>
                        No password yet? <Link to="/reset-password">Set one</Link> after signing out
                      </>
                    }
                  />
                  {message && <Notice>{message}</Notice>}
                </div>
              </DialogBody>
              <DialogActions>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger" busy={busy}>
                  Delete account
                </Button>
              </DialogActions>
            </form>
          </Dialog>
        )}
      </Presence>
    </Section>
  );
};

export const Account = () => {
  const { role } = useUser();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-240">
      <PageHeader title="Account">
        <button
          type="button"
          className={`${buttonClass("secondary")} lg:hidden`}
          onClick={async () => {
            await signOut();
            navigate("/sign-in");
          }}
        >
          Sign out
        </button>
      </PageHeader>
      <div className="space-y-3.5">
        <Profile />
        {role !== "admin" && <CardDetails />}
        <Preferences />
        <Password />
        <Devices />
        {role === "teacher" && <Data />}
        <DeleteAccount />
      </div>
    </div>
  );
};
