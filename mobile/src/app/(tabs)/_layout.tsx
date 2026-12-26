import Ellipsis from "lucide-react-native/icons/ellipsis";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserCheck from "lucide-react-native/icons/user-check";
import type { LucideIcon } from "lucide-react-native";
import { usePathname } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { useEffect, useState } from "react";
import { type ColorValue, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { glide } from "@/components/motion";
import { fonts } from "@/components/text";
import { useColors } from "@/lib/theme";

const icon = (Icon: LucideIcon) => {
  const TabIcon = ({ color }: { color: ColorValue }) => <Icon size={21} color={color as string} strokeWidth={1.5} />;
  return TabIcon;
};

const PATHS = ["/", "/attendance", "/results", "/students", "/more"];
const PILL = 60;

/** The tab bar's surface, with a highlight that slides behind the icon of the open tab. */
const Bar = () => {
  const colors = useColors();
  const { left, right } = useSafeAreaInsets();
  const path = usePathname();
  // Screens opened on top of the tabs have other paths. The highlight stays where it was.
  const [open, setOpen] = useState(0);
  const index = PATHS.indexOf(path);
  if (index >= 0 && index !== open) setOpen(index);

  const [width, setWidth] = useState(0);
  const [placed, setPlaced] = useState(false);
  const side = Math.max(left, right);
  const x = useSharedValue(0);
  const target = side + ((open + 0.5) / PATHS.length) * (width - side * 2) - PILL / 2;
  useEffect(() => {
    if (!width) return;
    x.value = placed ? withTiming(target, glide(280)) : target;
    setPlaced(true);
  }, [x, width, target, placed]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ flex: 1, backgroundColor: colors.card }}>
      {placed && <Animated.View style={[{ position: "absolute", top: 7, left: 0, width: PILL, height: 30, borderRadius: 15, backgroundColor: colors.accentSoft }, slide]} />}
    </View>
  );
};

export default function TabLayout() {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.page },
        headerTitleAlign: "left",
        headerTitleStyle: { fontFamily: fonts.sansMedium, fontSize: 22, color: colors.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.page },
        tabBarBackground: () => <Bar />,
        tabBarLabelPosition: "below-icon",
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, elevation: 0, height: 64 + bottom, paddingTop: 4, paddingBottom: bottom + 4 },
        tabBarLabelStyle: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 16, marginTop: 3 },
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.text2,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Overview", tabBarIcon: icon(LayoutGrid) }} />
      <Tabs.Screen name="attendance" options={{ title: "Attendance", tabBarIcon: icon(UserCheck) }} />
      <Tabs.Screen name="results" options={{ title: "Results", tabBarIcon: icon(NotebookPen) }} />
      <Tabs.Screen name="students" options={{ title: "Students", tabBarIcon: icon(GraduationCap) }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon(Ellipsis) }} />
    </Tabs>
  );
}
