import { must } from "@shared/auth";
import { useState } from "react";

import { AuthScreen, CodeInput, EmailInput, PasswordInput, ResendCode, useSignedIn } from "@/components/auth-form";
import { Button, Notice } from "@/components/ui";
import { authClient } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";

export default function ResetPassword() {
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const signedIn = useSignedIn();
  const sendCode = () => must(authClient.emailOtp.requestPasswordReset({ email }));

  const { submit, busy, message } = useSubmit(async () => {
    if (!sent) {
      await sendCode();
      return setSent(true);
    }
    await must(authClient.emailOtp.resetPassword({ email, otp, password }));
    await must(authClient.signIn.email({ email, password }));
    await signedIn();
  });

  return (
    <AuthScreen
      drawing={sent ? "plane" : "school"}
      title={sent ? "Choose a new password" : "Reset your password"}
      note={sent ? `If ${email} has an account, we've sent it a 6-digit code. It works for 10 minutes.` : "Enter your email address and we'll send you a code."}
      footer={{ link: "Back to sign in", to: "/sign-in" }}
    >
      {sent ? (
        <>
          <CodeInput value={otp} onChange={setOtp} />
          <PasswordInput fresh label="New password" value={password} onChange={setPassword} hint="At least 10 characters. You'll be signed out on your other devices." />
        </>
      ) : (
        <EmailInput value={email} onChange={setEmail} autoComplete="username" onSubmit={() => void submit()} />
      )}
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={sent ? otp.length < 6 || password.length < 10 : !email} onPress={() => submit()}>
        {sent ? "Save and sign in" : "Email me a code"}
      </Button>
      {sent && <ResendCode send={sendCode} />}
    </AuthScreen>
  );
}
