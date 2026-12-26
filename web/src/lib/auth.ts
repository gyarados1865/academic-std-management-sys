import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    inferAdditionalFields({
      user: {
        role: { type: "string", input: false },
        minimumAttendance: { type: "number", required: false },
      },
    }),
  ],
});

export const { useSession } = authClient;
export type SessionUser = (typeof authClient.$Infer.Session)["user"];

export { AuthFailure, must } from "@shared/auth";
