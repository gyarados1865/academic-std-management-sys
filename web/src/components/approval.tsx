import { useState } from "react";

import { type AccountStatus as Status, accountStatus, accountStatusLabel, portalName } from "@shared/portals";
import type { Account, Approval } from "@shared/types";
import { api, queryClient } from "../lib/api";
import { useSubmit } from "../lib/hooks";
import { Presence } from "./motion";
import { Button, Confirm, StatusDot, type Tone, useToast } from "./ui";

const tones: Record<Status, Tone> = { suspended: "red", disapproved: "red", unconfirmed: "grey", waiting: "amber", active: "green" };

export const AccountStatus = ({ user }: { user: Parameters<typeof accountStatus>[0] }) => {
  const status = accountStatus(user);
  return <StatusDot tone={tones[status]}>{accountStatusLabel[status]}</StatusDot>;
};

export const refreshAccounts = () =>
  queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "admin" || queryKey[1] === "admin/users" || queryKey[0] === "notifications" });

export const decide = async (user: Account, approval: Approval) => {
  await api(`/admin/users/${user.id}`, { method: "PATCH", body: { approval } });
  await refreshAccounts();
};

export const DisapproveDialog = ({ user, onClose }: { user: Account; onClose: () => void }) => {
  const toast = useToast();
  return (
    <Confirm
      title={`Disapprove ${user.name}?`}
      action="Disapprove"
      body={`They can't use the ${portalName[user.role]} portal, and get an email about it. Their account and records are kept, and you can still approve it later.`}
      onClose={onClose}
      onConfirm={async () => {
        await decide(user, "DISAPPROVED");
        toast("Account disapproved");
      }}
    />
  );
};

/** Yes or no, for an account that is waiting. */
export const ApprovalButtons = ({ user }: { user: Account }) => {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const { submit, busy } = useSubmit(async () => {
    try {
      await decide(user, "APPROVED");
      toast(`${user.name} can use the ${portalName[user.role]} portal now`, { saved: true });
    } catch (error) {
      toast((error as Error).message);
    }
  });
  return (
    <span className="flex shrink-0 gap-2">
      <Button variant="secondary" disabled={busy} onClick={() => setAsking(true)}>
        Disapprove
      </Button>
      <Button busy={busy} onClick={() => submit()}>
        Approve
      </Button>
      <Presence>{asking && <DisapproveDialog user={user} onClose={() => setAsking(false)} />}</Presence>
    </span>
  );
};
