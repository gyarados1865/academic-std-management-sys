import { createApi, shouldRetry } from "@shared/api";
import { QueryClient, focusManager, onlineManager } from "@tanstack/react-query";
import * as Network from "expo-network";
import { AppState, Platform } from "react-native";

import { API_URL, authClient } from "./auth";

export { ApiError } from "@shared/api";

const listeners = new Set<() => void>();
/** Runs when the API says the session is over. */
export const onSignedOut = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const api = createApi({
  baseUrl: API_URL,
  // The session cookie is kept in secure storage, not in the system's cookie jar.
  ...(Platform.OS !== "web" && {
    credentials: "omit" as const,
    headers: async () => ({ cookie: await authClient.getCookie() }),
  }),
  onSignedOut: () => listeners.forEach((listener) => listener()),
});

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } } });

// Phones have no window to focus and no online event, so say when the app comes back.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
  onlineManager.setEventListener((setOnline) => {
    const subscription = Network.addNetworkStateListener(({ isConnected }) => setOnline(isConnected !== false));
    return () => subscription.remove();
  });
}
