import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import * as SplashScreen from "expo-splash-screen";
import { Pressable, Text, View } from "react-native";

/** Shown when a screen breaks. It uses nothing from the rest of the app, which may be what broke. */
export const ErrorBoundary = ({ retry }: ErrorBoundaryProps) => {
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32, backgroundColor: "#e9e8e5" }}>
      <Text style={{ fontSize: 17, fontWeight: "500", color: "#17181a" }}>Something went wrong here</Text>
      <Text style={{ fontSize: 15, color: "#54565a", textAlign: "center" }}>Your saved work is safe. Try opening the screen again.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 22, borderRadius: 24, backgroundColor: "#17181a" }}>
        <Text style={{ fontSize: 15, fontWeight: "500", color: "#ffffff" }}>Try again</Text>
      </Pressable>
    </View>
  );
};
