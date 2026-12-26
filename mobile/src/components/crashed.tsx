import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import * as SplashScreen from "expo-splash-screen";
import { Pressable, Text, View } from "react-native";

/** Shown when a screen breaks. It uses nothing from the rest of the app, which may be what broke. */
export const ErrorBoundary = ({ retry }: ErrorBoundaryProps) => {
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32, backgroundColor: "#f7f8fa" }}>
      <Text style={{ fontSize: 17, fontWeight: "500", color: "#17191f" }}>Something went wrong here</Text>
      <Text style={{ fontSize: 15, color: "#4d5159", textAlign: "center" }}>Your saved work is safe. Try opening the screen again.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 46, justifyContent: "center", paddingHorizontal: 18, borderRadius: 9, backgroundColor: "#2a5db0" }}>
        <Text style={{ fontSize: 15, fontWeight: "500", color: "#ffffff" }}>Try again</Text>
      </Pressable>
    </View>
  );
};
