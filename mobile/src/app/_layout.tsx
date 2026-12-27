import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { wrongPortal } from "@shared/portals";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { fonts } from "@/components/text";
import { ToastProvider, useToast } from "@/components/toast";
import { Failed } from "@/components/ui";
import { onSignedOut, queryClient } from "@/lib/api";
import { type SessionUser, useSession } from "@/lib/auth";
import { UserContext } from "@/lib/hooks";
import { useNews } from "@/lib/notifications";
import { door, portalOf, rememberPortal } from "@/lib/portal";
import { ThemeProvider, useTheme } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

const News = () => {
  useNews();
  return null;
};

const App = () => {
  const { colors, isDark } = useTheme();
  const toast = useToast();
  const { data: session, isPending, error, refetch } = useSession();
  // Screens stay up for a moment while signing out, and still need someone to show.
  const user = useRef<SessionUser | null>(null);
  if (session) user.current = session.user;

  useEffect(() => onSignedOut(() => void refetch()), [refetch]);
  useEffect(() => void SystemUI.setBackgroundColorAsync(colors.page), [colors.page]);
  // The session is checked again whenever the app comes back to the front. Only the first check
  // may hold the screens back, or a half-finished form would be lost.
  const [checked, setChecked] = useState(false);
  if (!checked && (session || (!isPending && !error))) setChecked(true);

  // A session remembered from last time opens the app without waiting for the network.
  const ready = checked || !isPending;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  const portal = session && portalOf(session.user.role);
  useEffect(() => {
    if (!portal) return;
    if (door.wanted && door.wanted !== portal) toast(wrongPortal(portal));
    door.wanted = null;
    rememberPortal(portal);
  }, [portal, toast]);

  if (!checked) {
    // A server that can't be reached is not the same as being signed out.
    return isPending ? null : (
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.page }}>
        <Failed error={new Error("Can't reach the server. Check your connection and try again.")} retry={refetch} />
      </View>
    );
  }

  const signedIn = Boolean(session);
  const waiting = session?.user.approval === "PENDING" || session?.user.approval === "DISAPPROVED";
  const inside = signedIn && !waiting;
  /** Where someone goes when the screen they are on, or ask for, is not theirs. */
  const home = !portal ? "sign-in" : waiting ? "waiting" : portal === "teacher" ? "(teacher)" : portal;
  return (
    <UserContext value={user.current}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {inside && <News key={session!.user.id} />}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.page },
          headerTitleStyle: { fontFamily: fonts.sansMedium, fontSize: 18 },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.page },
        }}
      >
        <Stack.Protected redirectTo={home} guard={inside && portal === "teacher"}>
          <Stack.Screen name="(teacher)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && portal === "hod"}>
          <Stack.Screen name="hod" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && (portal === "hod" || portal === "admin")}>
          <Stack.Screen name="registers" options={{ title: "Attendance" }} />
          <Stack.Screen name="marksheets" options={{ title: "Results" }} />
          <Stack.Screen name="cards" options={{ title: "Cards" }} />
          <Stack.Screen name="teachers/[id]" options={{ title: "" }} />
          <Stack.Screen name="courses/[id]" options={{ title: "" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && (portal === "teacher" || portal === "hod")}>
          <Stack.Screen name="department" options={{ title: "Department" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && portal !== "student"}>
          <Stack.Screen name="analytics" options={{ title: "Analytics" }} />
          <Stack.Screen name="students/[id]" options={{ title: "" }} />
          <Stack.Screen name="subjects/[id]" options={{ title: "" }} />
          <Stack.Screen name="records/[name]" options={{ title: "" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && portal === "student"}>
          <Stack.Screen name="student" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && portal !== "admin"}>
          <Stack.Screen name="card" options={{ title: "Your card" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside && portal === "admin"}>
          <Stack.Screen name="admin" options={{ headerShown: false }} />
          <Stack.Screen name="departments/[id]" options={{ title: "" }} />
          <Stack.Screen name="activity" options={{ title: "Activity" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={signedIn && waiting}>
          <Stack.Screen name="waiting" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={inside}>
          <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
          <Stack.Screen name="account" options={{ title: "Account" }} />
        </Stack.Protected>
        <Stack.Protected redirectTo={home} guard={!signedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ headerShown: false }} />
          <Stack.Screen name="reset-password" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </UserContext>
  );
};

export default function RootLayout() {
  const [loaded, failed] = useFonts({ [fonts.sans]: Geist_400Regular, [fonts.sansMedium]: Geist_500Medium, [fonts.sansSemibold]: Geist_600SemiBold });
  if (!loaded && !failed) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export { ErrorBoundary } from "@/components/crashed";
