import { portals } from "@shared/portals";
import { useRouter } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import type { LucideIcon } from "lucide-react-native";
import Bell from "lucide-react-native/icons/bell";
import { type ComponentProps, useEffect, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useOwnCard, useUser } from "@/lib/hooks";
import { useNotifications } from "@/lib/notifications";
import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Brand } from "./logo";
import { useGlide } from "./motion";
import { Text, fonts } from "./text";
import { IconButton } from "./ui";

/** The logo, and which of the four sides of the product this is. */
export const BrandAndRole = () => {
  const colors = useColors();
  const { label } = portals[useUser().role];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Brand size={42} />
      <View accessible accessibilityLabel={`Signed in as ${label}`} style={{ borderRadius: 13, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: colors.card }}>
        <Text medium size="sm" tone="text2" maxFontSizeMultiplier={1.15}>
          {label}
        </Text>
      </View>
    </View>
  );
};

/** On the right of every tab: what is new, and the account. */
export const HeaderActions = () => {
  const colors = useColors();
  const router = useRouter();
  const { person } = useOwnCard();
  const unread = useNotifications().data?.unread ?? 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginRight: 14 }}>
      <View>
        <IconButton filled label={unread ? `Notifications, ${unread} unread` : "Notifications"} icon={Bell} onPress={() => router.push("/notifications")} />
        {unread > 0 && (
          <Animated.View
            key={unread}
            entering={FadeIn.duration(200)}
            pointerEvents="none"
            style={{ position: "absolute", top: -3, right: -3, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.page, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: colors.hot }}
          >
            <Text medium allowFontScaling={false} style={{ color: "#ffffff", fontSize: 11, lineHeight: 14 }}>
              {unread > 99 ? "99+" : unread}
            </Text>
          </Animated.View>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Your account" onPress={() => router.push("/account")} hitSlop={4} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <Avatar person={person} size={42} />
      </Pressable>
    </View>
  );
};

export type Tab = { name: string; title: string; icon: LucideIcon; count?: number };
type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0] & { tabs: Tab[] };

const useKeyboard = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const listeners = [Keyboard.addListener("keyboardDidShow", () => setOpen(true)), Keyboard.addListener("keyboardDidHide", () => setOpen(false))];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return open;
};

/** A round bar. The open tab is a dark pill with its name, and the pill slides to the next one. */
const Bar = ({ state, emitter, navigateToTab, tabs }: BarProps) => {
  const colors = useColors();
  const { bottom, left, right } = useSafeAreaInsets();
  const open = state.routes[state.index]!.name;
  const { highlight, measure } = useGlide(open);
  if (useKeyboard()) return null;

  return (
    <View style={{ backgroundColor: colors.page, paddingTop: 8, paddingBottom: Math.max(12, bottom + 4), paddingLeft: left + 14, paddingRight: right + 14 }}>
      <View accessibilityRole="tablist" style={{ width: "100%", maxWidth: 520, alignSelf: "center", height: 60, borderRadius: 30, padding: 6, flexDirection: "row", justifyContent: "space-between", backgroundColor: colors.card }}>
        <Animated.View style={[{ position: "absolute", top: 6, bottom: 6, left: 0, borderRadius: 24, backgroundColor: colors.pill }, highlight]} />
        {state.routes.map(({ key, name }) => {
          const tab = tabs.find((one) => one.name === name);
          if (!tab) return null;
          const { title, icon: Icon, count } = tab;
          const selected = name === open;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityLabel={count ? `${title}, ${count} waiting` : title}
              accessibilityState={{ selected }}
              onLayout={measure(name)}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: key, canPreventDefault: true });
                if (!selected && !event.defaultPrevented) navigateToTab(key);
              }}
              style={{ height: 48, minWidth: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: selected ? 16 : 0 }}
            >
              <Icon size={20} color={selected ? colors.onPill : colors.text2} strokeWidth={1.6} />
              {selected && (
                <Animated.View entering={FadeIn.duration(180).delay(60)}>
                  <Text medium numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ color: colors.onPill, fontSize: 14 }}>
                    {title}
                  </Text>
                </Animated.View>
              )}
              {count && !selected ? <View style={{ position: "absolute", top: 10, right: 10, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: colors.card, backgroundColor: colors.hot }} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

/** The screens of one portal. The first is its front page and carries the logo, the others their name. */
export const PortalTabs = ({ tabs }: { tabs: Tab[] }) => {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => <Bar {...props} tabs={tabs} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.page },
        headerTitleAlign: "left",
        headerTitleStyle: { fontFamily: fonts.sansMedium, fontSize: 25, letterSpacing: -0.7, color: colors.text },
        headerTitleContainerStyle: { marginLeft: 18 },
        headerShadowVisible: false,
        headerRight: () => <HeaderActions />,
        sceneStyle: { backgroundColor: colors.page },
      }}
    >
      {tabs.map(({ name, title }, index) => (
        <Tabs.Screen key={name} name={name} options={{ title, ...(index === 0 && { headerTitle: () => <BrandAndRole /> }) }} />
      ))}
    </Tabs>
  );
};
