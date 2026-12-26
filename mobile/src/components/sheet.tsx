import X from "lucide-react-native/icons/x";
import { type ReactNode, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSubmit } from "@/lib/hooks";
import { OnCard, useColors } from "@/lib/theme";
import { Text } from "./text";
import { Button, IconButton, Notice } from "./ui";

type SheetProps = { title: string; note?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; /** For lists that scroll themselves. */ fixed?: boolean };

/** A panel from the bottom of the screen, for forms, choices and details. */
export const Sheet = ({ title, note, onClose, children, footer, fixed }: SheetProps) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const body = { paddingHorizontal: 22, paddingBottom: footer ? 20 : Math.max(20, insets.bottom + 12) };
  return (
    <OnCard value>
      <Modal visible transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
        <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== "web"} style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim }} />
          <View
            accessibilityViewIsModal
            style={{ maxHeight: height - insets.top - 24, width: "100%", maxWidth: 640, alignSelf: "center", backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, flexShrink: 1 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 22, paddingRight: 12, paddingTop: 14, paddingBottom: 12, gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text medium size="lg" accessibilityRole="header">
                  {title}
                </Text>
                {note && (
                  <Text size="sm" tone="text2">
                    {note}
                  </Text>
                )}
              </View>
              <IconButton filled label="Close" icon={X} onPress={onClose} />
            </View>
            {fixed ? (
              <View style={[body, { flexShrink: 1 }]}>{children}</View>
            ) : (
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={[body, { gap: 18 }]} keyboardShouldPersistTaps="handled">
                {children}
              </ScrollView>
            )}
            {footer && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, paddingHorizontal: 22, paddingTop: 12, paddingBottom: Math.max(16, insets.bottom + 8), borderTopWidth: 1, borderColor: colors.line }}>
                {footer}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </OnCard>
  );
};

/** Asks before something that can't be undone, and stays open if it fails. */
export const Confirm = ({ title, body, action, cancel = "Cancel", onConfirm, onClose }: { title: string; body: string; action: string; cancel?: string; onConfirm: () => unknown; onClose: () => void }) => {
  const { submit, busy, message } = useSubmit(async () => {
    await onConfirm();
    onClose();
  });
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {cancel}
          </Button>
          <Button variant="danger" busy={busy} onPress={() => submit()}>
            {action}
          </Button>
        </>
      }
    >
      <Text tone="text2">{body}</Text>
      {message ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

/** Holds a change back until the person agrees to lose what they haven't saved. */
export const useDiscard = (dirty: boolean, what: string) => {
  const [waiting, setWaiting] = useState<(() => void) | null>(null);
  const guard = (change: () => void) => (dirty ? setWaiting(() => change) : change());
  const dialog = waiting && (
    <Confirm title="Leave without saving?" body={what} cancel="Keep editing" action="Leave" onClose={() => setWaiting(null)} onConfirm={waiting} />
  );
  return { guard, dialog };
};
