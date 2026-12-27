import { type FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { accountKind } from "@shared/portals";
import type { Portal } from "@shared/types";
import { Brand } from "../components/logo";
import { Mark } from "../components/marks";
import { Presence } from "../components/motion";
import { PortalScene } from "../components/portal";
import { ThemeSwitch } from "../components/theme-switch";
import { Button, Dialog, DialogActions, DialogBody, Input, Notice, useTitle } from "../components/ui";
import { queryClient } from "../lib/api";
import { type SessionUser, authClient, must, signOut, useSession } from "../lib/auth";
import { useSubmit } from "../lib/hooks";

const steps = ["Account created", "Email address confirmed", "Approved by an admin"];

const DeleteDialog = ({ onClose }: { onClose: () => void }) => {
  const { refetch } = useSession();
  const [password, setPassword] = useState("");
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.deleteUser({ password }));
    queryClient.clear();
    await refetch();
  });
  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <form
        className="contents"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
      >
        <DialogBody>
          <div className="space-y-5">
            <p className="text-text-2">It will be deleted straight away. You can sign up again later.</p>
            <Input label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            {message && <Notice>{message}</Notice>}
          </div>
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" busy={busy}>
            Delete account
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

/** Shown instead of the portal until an admin has said yes. It moves on by itself when that happens. */
export const Waiting = ({ user }: { user: SessionUser }) => {
  const navigate = useNavigate();
  const { refetch } = useSession();
  const [deleting, setDeleting] = useState(false);
  const refused = user.approval === "DISAPPROVED";
  useTitle(refused ? "Account not approved" : "Waiting for approval");

  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && void refetch(), 20_000);
    return () => clearInterval(timer);
  }, [refetch]);

  return (
    <div className="grid min-h-dvh max-sm:grid-rows-[auto_1fr] sm:grid-cols-2 sm:p-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="surface relative flex flex-col px-6 py-6 max-sm:-mt-7 max-sm:rounded-t-[28px] max-sm:px-5 max-sm:pt-4 sm:rounded-[28px] lg:px-10">
        <div className="flex h-11 items-center">
          <span className="mr-auto">
            <Brand />
          </span>
          <ThemeSwitch className="bg-control! max-md:size-11!" />
        </div>
        <div className="mx-auto flex w-full max-w-100 flex-1 flex-col justify-center py-10 max-sm:max-w-none max-sm:justify-start max-sm:py-6">
          <h1 className="text-[32px] leading-10 font-medium tracking-[-0.03em]">{refused ? "Your account was not approved" : `Almost there, ${user.name.split(" ")[0]}`}</h1>
          <p className="mt-2 text-text-2">
            {refused
              ? "An admin looked at your account and did not approve it. If you think this is a mistake, contact your school."
              : `You asked for ${accountKind[user.role as Portal]} account, and an admin has to approve it. We'll email ${user.email} when that's done, and this page opens your portal by itself.`}
          </p>
          <ol className="mt-7">
            {steps.map((step, index) => {
              const last = index === steps.length - 1;
              return (
                <li key={step} className="flex h-15 items-center gap-4 border-b border-rule last:border-0">
                  <span className="grid size-10 place-items-center rounded-full bg-control">
                    {last && !refused ? <span className="size-2.5 rounded-full border-2 border-late" /> : <Mark status={last ? "ABSENT" : "PRESENT"} drawn delay={250 + index * 180} />}
                  </span>
                  <span className={last && !refused ? "text-text-2" : ""}>{last ? (refused ? "Not approved by an admin" : "Waiting for an admin") : step}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={async () => {
                await signOut();
                navigate("/sign-in");
              }}
            >
              Sign out
            </Button>
            <Button variant="quiet" onClick={() => setDeleting(true)}>
              Delete account
            </Button>
          </div>
        </div>
      </main>
      <aside aria-hidden className="max-sm:order-first sm:pl-3">
        <div className="relative overflow-hidden bg-raised max-sm:h-52 sm:sticky sm:top-3 sm:h-[calc(100dvh-24px)] sm:rounded-[28px]">
          <PortalScene portal={user.role as Portal} />
        </div>
      </aside>
      <Presence>{deleting && <DeleteDialog onClose={() => setDeleting(false)} />}</Presence>
    </div>
  );
};
