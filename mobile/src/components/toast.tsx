import { strokes } from "@shared/marks";
import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/lib/theme";
import { Pen } from "./marks";
import { Text } from "./text";

const ToastContext = createContext<(message: string, options?: { saved?: boolean }) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string; saved?: boolean } | null>(null);

  const show = useCallback((message: string, options?: { saved?: boolean }) => {
    setToast({ id: Date.now(), message, ...options });
    AccessibilityInfo.announceForAccessibility(message);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(200)}
          exiting={FadeOut.duration(150)}
          pointerEvents="none"
          style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 96, alignItems: "center" }}
        >
          <View style={{ maxWidth: 420, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 24, backgroundColor: colors.pill, paddingHorizontal: 20, paddingVertical: 14 }}>
            {toast.saved && <Pen strokes={strokes.PRESENT} color={colors.onPill} size={18} delay={180} />}
            <Text size="sm" style={{ color: colors.onPill, flexShrink: 1 }}>
              {toast.message}
            </Text>
          </View>
        </Animated.View>
      )}
    </ToastContext>
  );
};
