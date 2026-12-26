import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/lib/theme";
import { Text } from "./text";

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);

  const show = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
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
          style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 138, alignItems: "center" }}
        >
          <Animated.View style={{ maxWidth: 420, borderRadius: 9, backgroundColor: colors.text, paddingHorizontal: 16, paddingVertical: 11 }}>
            <Text size="sm" style={{ color: colors.page }}>
              {toast.message}
            </Text>
          </Animated.View>
        </Animated.View>
      )}
    </ToastContext>
  );
};
