import { must } from "@shared/auth";
import { useState } from "react";

import { AuthScreen, ConfirmEmail, EmailInput, PasswordInput } from "@/components/auth-form";
import { Input } from "@/components/fields";
import { Button, Notice } from "@/components/ui";
import { authClient } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";

export default function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.signUp.email({ name, email, password }));
    setConfirming(true);
  });

  if (confirming) return <ConfirmEmail email={email} back={() => setConfirming(false)} />;
  return (
    <AuthScreen drawing="graduate" title="Create your account" note="You get a private workspace for your own classes, ready as soon as you confirm your email address." footer={{ text: "Already have an account?", link: "Sign in", to: "/sign-in" }}>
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
