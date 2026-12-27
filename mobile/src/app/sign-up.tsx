import { must } from "@shared/auth";
import { PUBLIC_PORTALS, portals } from "@shared/portals";
import type { Portal } from "@shared/types";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";

import { AuthScreen, ConfirmEmail, EmailInput, PasswordInput } from "@/components/auth-form";
import { Input } from "@/components/fields";
import { PortalPicker } from "@/components/portal";
import { Text } from "@/components/text";
import { Button, Notice } from "@/components/ui";
import { authClient } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";
import { lastPortal } from "@/lib/portal";

export default function SignUp() {
  const router = useRouter();
  const { portal: asked } = useLocalSearchParams<{ portal?: Portal }>();
  const [portal, setPortal] = useState<Portal>(() => PUBLIC_PORTALS.find((one) => one === (asked ?? lastPortal())) ?? PUBLIC_PORTALS[0]!);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    // The server reads the portal itself, and accepts nothing beyond these three.
    const details = { name, email, password, portal };
    await must(authClient.signUp.email(details));
    setConfirming(true);
  });

  if (confirming) return <ConfirmEmail email={email} portal={portal} back={() => setConfirming(false)} />;
  return (
    <AuthScreen portal={portal} title="Create your account" note="What do you do at your school?" onAdmin={() => router.replace("/sign-in?portal=admin")} footer={{ text: "Already have an account?", link: "Sign in", to: `/sign-in?portal=${portal}` }}>
      <PortalPicker options={PUBLIC_PORTALS} value={portal} onChange={setPortal} />
      <Text size="sm" tone="text2" accessibilityLiveRegion="polite">
        {portals[portal].signUpNote}
      </Text>
      <Input label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={80} returnKeyType="next" />
      <EmailInput value={email} onChange={setEmail} />
      <PasswordInput fresh value={password} onChange={setPassword} hint="At least 10 characters. A few unrelated words work well." />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={name.trim().length < 2 || !email || password.length < 10} onPress={() => submit()}>
        Create account
      </Button>
    </AuthScreen>
  );
}
