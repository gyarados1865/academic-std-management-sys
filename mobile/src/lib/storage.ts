import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/** Android Keystore or the iOS keychain. The browser preview has neither, and only keeps the theme there. */
export const storage: Pick<typeof SecureStore, "getItem" | "setItem" | "getItemAsync" | "setItemAsync"> =
  Platform.OS === "web"
    ? {
        getItem: (key) => localStorage.getItem(key),
        setItem: (key, value) => localStorage.setItem(key, value),
        getItemAsync: async (key) => localStorage.getItem(key),
        setItemAsync: async (key, value) => localStorage.setItem(key, value),
      }
    : SecureStore;
