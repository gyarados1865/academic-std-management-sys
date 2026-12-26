import Ellipsis from "lucide-react-native/icons/ellipsis";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserCheck from "lucide-react-native/icons/user-check";
import type { LucideIcon } from "lucide-react-native";
import { Tabs } from "expo-router/js-tabs";
import type { ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts } from "@/components/text";
import { useColors } from "@/lib/theme";

const icon = (Icon: LucideIcon) => {
  const TabIcon = ({ color }: { color: ColorValue }) => <Icon size={21} color={color as string} strokeWidth={1.5} />;
  return TabIcon;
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
        tabBarStyle: { backgroundColor: colors.page, borderTopColor: colors.line, elevation: 0, height: 60 + bottom, paddingTop: 4, paddingBottom: bottom + 4 },
        tabBarLabelStyle: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16 },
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
