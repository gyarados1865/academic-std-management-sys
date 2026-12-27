import { strokes } from "@shared/marks";
import { accountKind } from "@shared/portals";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";

import { AuthScreen } from "@/components/auth-form";
import { DeleteAccount } from "@/components/delete-account";
import { Pen } from "@/components/marks";
import { Text } from "@/components/text";
import { Button } from "@/components/ui";
import { useSession } from "@/lib/auth";
import { signOut, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const steps = ["Account created", "Email address confirmed", "Approved by an admin"];

/** Shown instead of the portal until an admin has said yes. It moves on by itself when that happens. */
export default function Waiting() {
  const { name, email, role, approval } = useUser();
  const { refetch } = useSession();
  const colors = useColors();
  const [deleting, setDeleting] = useState(false);
  const { submit, busy } = useSubmit(signOut);
  const refused = approval === "DISAPPROVED";

  useEffect(() => {
    const timer = setInterval(() => AppState.currentState === "active" && void refetch(), 20_000);
    return () => clearInterval(timer);
  }, [refetch]);

  return (
    <AuthScreen
      portal={role}
      title={refused ? "Your account was not approved" : `Almost there, ${name.split(" ")[0]}`}
      note={
        refused
          ? "An admin looked at your account and did not approve it. If you think this is a mistake, contact your school."
          : `You asked for ${accountKind[role]} account, and an admin has to approve it. We'll email ${email} when that's done, and this screen opens your portal by itself.`
      }
    >
      <View>
        {steps.map((step, index) => {
          const last = index === steps.length - 1;
          const open = last && !refused;
          return (
            <View key={step} style={{ height: 60, flexDirection: "row", alignItems: "center", gap: 14, borderBottomWidth: last ? 0 : 1, borderColor: colors.rule }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}>
                {open ? (
                  <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.late }} />
                ) : (
                  <Pen strokes={strokes[last ? "ABSENT" : "PRESENT"]} color={last ? colors.absent : colors.present} size={22} delay={250 + index * 180} />
                )}
              </View>
              <Text tone={open ? "text2" : "text"}>{last ? (refused ? "Not approved by an admin" : "Waiting for an admin") : step}</Text>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button variant="secondary" busy={busy} onPress={() => submit()}>
          Sign out
        </Button>
        <Button variant="quiet" onPress={() => setDeleting(true)}>
          Delete account
        </Button>
      </View>
      {deleting && <DeleteAccount body="It will be deleted straight away. You can sign up again later." onClose={() => setDeleting(false)} />}
    </AuthScreen>
  );
}
