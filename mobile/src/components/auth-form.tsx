import { must } from "@shared/auth";
import type { Portal } from "@shared/types";
import { type Href, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import { type ReactNode, useEffect, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { queryClient } from "@/lib/api";
import { authClient, useSession } from "@/lib/auth";
import { useSubmit } from "@/lib/hooks";
import { door } from "@/lib/portal";
import { OnCard, useColors } from "@/lib/theme";
import { Input } from "./fields";
import { Shade } from "./glow";
import { Brand } from "./logo";
import { Photo } from "./photo";
import { portalPhoto } from "./portal";
import { Text } from "./text";
import { Button, Notice } from "./ui";

export const TextLink = ({ children, onPress, disabled }: { children: string; onPress: () => unknown; disabled?: boolean }) => (
  <Pressable accessibilityRole="link" disabled={disabled} onPress={() => void onPress()} hitSlop={10}>
    <Text medium tone="accentText">
      {children}
    </Text>
  </Pressable>
);

type AuthScreenProps = {
  title: string;
  note?: string;
  /** Null for the forms that are the same for everyone. */
  portal: Portal | null;
  children: ReactNode;
  footer?: { text?: string; link?: string; onPress?: () => void; to?: Href };
  /** The admins' own way in, kept apart from the three portals. */
  onAdmin?: () => void;
};

/** The photograph of a portal, and a form on a card that lies over its lower edge. */
export const AuthScreen = ({ title, note, portal, children, footer, onAdmin }: AuthScreenProps) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.card }}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <Photo name={portal ? portalPhoto[portal] : "library"} style={{ height: insets.top + 216 }}>
          <Shade height={insets.top + 48} />
        </Photo>
        <OnCard value>
          <View style={{ flex: 1, marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.card, paddingTop: 18, paddingBottom: insets.bottom + 28, paddingHorizontal: 20 }}>
            <View style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
              <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Brand />
                {onAdmin && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Admin sign-in"
                    accessibilityState={{ selected: portal === "admin" }}
                    onPress={onAdmin}
                    hitSlop={6}
                    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: portal === "admin" ? colors.pill : colors.raised, opacity: pressed ? 0.8 : 1 })}
                  >
                    <ShieldCheck size={19} color={portal === "admin" ? colors.onPill : colors.text} strokeWidth={1.6} />
                  </Pressable>
                )}
              </View>
              <Text size="xl" medium accessibilityRole="header" style={{ marginTop: 22 }}>
                {title}
              </Text>
              {note && (
                <Text tone="text2" style={{ marginTop: 6 }}>
                  {note}
                </Text>
              )}
              <View style={{ marginTop: 22, gap: 18 }}>{children}</View>
              {footer && (
                <View style={{ marginTop: 26, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {footer.text && <Text tone="text2">{footer.text}</Text>}
                  {footer.link && <TextLink onPress={footer.onPress ?? (() => router.replace(footer.to!))}>{footer.link}</TextLink>}
                </View>
              )}
            </View>
          </View>
        </OnCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

/** Another account may have used this phone, so nothing it loaded is kept. */
export const useSignedIn = (portal: Portal | null = null) => {
  const { refetch } = useSession();
  return async () => {
    queryClient.clear();
    door.wanted = portal;
    await refetch();
  };
};

export const EmailInput = ({ value, onChange, label = "Email", autoComplete = "email", onSubmit }: { value: string; onChange: (value: string) => void; label?: string; autoComplete?: "email" | "username"; onSubmit?: () => void }) => (
  <Input label={label} value={value} onChangeText={(text) => onChange(text.trim())} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete={autoComplete} textContentType="username" returnKeyType={onSubmit ? "go" : "next"} onSubmitEditing={onSubmit} />
);

export const PasswordInput = ({ value, onChange, label = "Password", fresh, hint, onSubmit }: { value: string; onChange: (value: string) => void; label?: string; /** Choosing a new one, not typing the current one. */ fresh?: boolean; hint?: string; onSubmit?: () => void }) => (
  <Input label={label} hint={hint} value={value} onChangeText={onChange} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? "new-password" : "current-password"} textContentType={fresh ? "newPassword" : "password"} maxLength={128} returnKeyType="go" onSubmitEditing={onSubmit} />
);

export const CodeInput = ({ value, onChange, onSubmit }: { value: string; onChange: (value: string) => void; onSubmit?: () => void }) => (
  <Input label="Code" value={value} onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, 6))} tnum keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" placeholder="6 digits" onSubmitEditing={onSubmit} />
);

/** Sending again is held back for half a minute, so nobody uses up their codes by accident. */
export const ResendCode = ({ send }: { send: () => Promise<unknown> }) => {
  const [wait, setWait] = useState(30);
  const { submit, busy, message } = useSubmit(send);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  return (
    <View style={{ gap: 12 }}>
      {message ? <Notice>{message}</Notice> : null}
      {wait ? (
        <Text size="sm" tone="text2">
          You can ask for another code in {wait} seconds. Check your spam folder too.
        </Text>
      ) : (
        <TextLink disabled={busy} onPress={async () => (await submit()) && setWait(30)}>
          Send another code
        </TextLink>
      )}
    </View>
  );
};

export const ConfirmEmail = ({ email, portal, back }: { email: string; portal: Portal; back: () => void }) => {
  const [otp, setOtp] = useState("");
  const signedIn = useSignedIn(portal);
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.emailOtp.verifyEmail({ email, otp }));
    await signedIn();
  });
  return (
    <AuthScreen portal={portal} title="Confirm your email address" note={`If ${email} is new here, we've sent it a 6-digit code. It works for 10 minutes.`} footer={{ link: "Use a different address", onPress: back }}>
      <CodeInput value={otp} onChange={setOtp} />
      {message ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={otp.length < 6} onPress={() => submit()}>
        Confirm and continue
      </Button>
      <ResendCode send={() => must(authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" }))} />
    </AuthScreen>
  );
};
