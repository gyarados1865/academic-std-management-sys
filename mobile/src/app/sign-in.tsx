import { AuthFailure, must } from "@shared/auth";
import { PUBLIC_PORTALS, portals } from "@shared/portals";
import type { Portal } from "@shared/types";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { AuthScreen, CodeInput, ConfirmEmail, EmailInput, PasswordInput, ResendCode, TextLink, useSignedIn } from "@/components/auth-form";
import { PortalPicker } from "@/components/portal";
import { Button, Notice } from "@/components/ui";
import { authClient } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";
import { lastPortal } from "@/lib/portal";

export default function SignIn() {
  const router = useRouter();
  const { portal: asked } = useLocalSearchParams<{ portal?: Portal }>();
  const [portal, setPortal] = useState<Portal>(asked ?? lastPortal() ?? "student");
  const [mode, setMode] = useState<"password" | "code" | "enter-code" | "confirm">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const signedIn = useSignedIn(portal);
  const sendCode = () => must(authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }));

  const { submit, busy, message } = useSubmit(async () => {
    if (mode === "code") {
      await sendCode();
      setOtp("");
      return setMode("enter-code");
    }
    try {
      await must(mode === "password" ? authClient.signIn.email({ email, password }) : authClient.signIn.emailOtp({ email, otp }));
    } catch (error) {
      // The address was never confirmed. A new code is already on its way.
      if (error instanceof AuthFailure && error.code === "EMAIL_NOT_VERIFIED") return setMode("confirm");
      throw error;
    }
    await signedIn();
  });

  if (mode === "confirm") return <ConfirmEmail email={email} portal={portal} back={() => setMode("password")} />;

  if (mode === "enter-code") {
    return (
      <AuthScreen portal={portal} title="Check your email" note={`If ${email} has an account, we've sent it a 6-digit code. It works for 10 minutes.`} footer={{ link: "Use a password instead", onPress: () => setMode("password") }}>
        <CodeInput value={otp} onChange={setOtp} />
        {message ? <Notice>{message}</Notice> : null}
        <Button busy={busy} disabled={otp.length < 6} onPress={() => submit()}>
          Sign in
        </Button>
        <ResendCode send={sendCode} />
      </AuthScreen>
    );
  }

  const withPassword = mode === "password";
  const isAdmin = portal === "admin";
  return (
    <AuthScreen
      portal={portal}
      title={isAdmin ? "Admin sign-in" : "Sign in"}
      note={!withPassword ? "We'll email you a code, so you don't need your password." : isAdmin ? "Admin accounts are given out by another admin" : portals[portal].does}
      onAdmin={() => setPortal("admin")}
      footer={isAdmin ? { text: "Not an admin?", link: "Student, teacher and HOD sign-in", onPress: () => setPortal(PUBLIC_PORTALS[0]!) } : { text: "New here?", link: "Create an account", to: `/sign-up?portal=${portal}` }}
    >
      {!isAdmin && <PortalPicker options={PUBLIC_PORTALS} value={portal} onChange={setPortal} />}
      <EmailInput value={email} onChange={setEmail} autoComplete="username" onSubmit={withPassword ? undefined : () => void submit()} />
      {withPassword && (
        <View style={{ gap: 12 }}>
          <PasswordInput value={password} onChange={setPassword} onSubmit={() => void submit()} />
          <TextLink onPress={() => router.replace("/reset-password")}>Forgot your password?</TextLink>
        </View>
      )}
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!email || (withPassword && !password)} onPress={() => submit()}>
        {withPassword ? "Sign in" : "Email me a code"}
      </Button>
      <Button variant="secondary" onPress={() => setMode(withPassword ? "code" : "password")}>
        {withPassword ? "Email me a code instead" : "Use a password instead"}
      </Button>
    </AuthScreen>
  );
}
