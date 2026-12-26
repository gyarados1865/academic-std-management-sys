import { must } from "@shared/auth";
import { useState } from "react";

import { queryClient } from "@/lib/api";
import { authClient, useSession } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";
import { PasswordInput } from "./auth-form";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { Button, Notice } from "./ui";

/** Asks for the password before the account goes. */
export const DeleteAccount = ({ body, onClose }: { body: string; onClose: () => void }) => {
  const [password, setPassword] = useState("");
  const { refetch } = useSession();
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.deleteUser({ password }));
    queryClient.clear();
    await refetch();
  });
  return (
    <Sheet
      title="Delete your account?"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="danger" busy={busy} disabled={!password} onPress={() => submit()}>
            Delete account
          </Button>
        </>
      }
    >
      <Text tone="text2">{body}</Text>
      <PasswordInput value={password} onChange={setPassword} hint="No password yet? Sign out and reset it first" />
      {message ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};
