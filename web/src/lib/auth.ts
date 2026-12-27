import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { queryClient } from "./api";

export const authClient = createAuthClient({
  plugins: [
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
export const signOut = async () => {
  await authClient.signOut();
  queryClient.clear();
};
export type SessionUser = (typeof authClient.$Infer.Session)["user"];

export { AuthFailure, must } from "@shared/auth";
