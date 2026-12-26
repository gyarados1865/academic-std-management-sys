import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import * as SplashScreen from "expo-splash-screen";
import { Pressable, Text, View } from "react-native";

/** Shown when a screen breaks. It uses nothing from the rest of the app, which may be what broke. */
export const ErrorBoundary = ({ retry }: ErrorBoundaryProps) => {
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32, backgroundColor: "#f5f4f8" }}>
      <Text style={{ fontSize: 17, fontWeight: "500", color: "#17151e" }}>Something went wrong here</Text>
      <Text style={{ fontSize: 15, color: "#54515f", textAlign: "center" }}>Your saved work is safe. Try opening the screen again.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 46, justifyContent: "center", paddingHorizontal: 18, borderRadius: 10, backgroundColor: "#5548d2" }}>
        <Text style={{ fontSize: 15, fontWeight: "500", color: "#ffffff" }}>Try again</Text>
      </Pressable>
    </View>
  );
};
