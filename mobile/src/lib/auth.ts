import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { Platform } from "react-native";

import { storage } from "./storage";

/** The live site, unless EXPO_PUBLIC_API_URL names another one, such as a computer on the same Wi-Fi. */
export const API_URL = Platform.OS === "web" ? window.location.origin : (process.env.EXPO_PUBLIC_API_URL ?? "https://academic-std-management-sys.vercel.app");

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({ scheme: "academic", storagePrefix: "academic", storage }),
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        role: { type: "string", input: false },
        approval: { type: "string", input: false },
        minimumAttendance: { type: "number", required: false },
        idNumber: { type: "string", input: false, required: false },
        phone: { type: "string", input: false, required: false },
        address: { type: "string", input: false, required: false },
        photoId: { type: "string", input: false, required: false },
      },
    }),
  ],
});

export const { useSession } = authClient;
export type SessionUser = (typeof authClient.$Infer.Session)["user"];

export { AuthFailure, must } from "@shared/auth";
