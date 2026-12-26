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

type AuthError = { message?: string; code?: string; status?: number } | null;

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  INVALID_OTP: "That code isn't right. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Ask for a new one.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  PASSWORD_TOO_LONG: "Use at most 128 characters.",
  INVALID_PASSWORD: "That password isn't right.",
};

/** Better Auth's errors, in the words the rest of the app uses. */
export const authMessage = (error: AuthError) => {
  if (!error) return "";
  if (error.status === 429) return error.message?.startsWith("Too many attempts") ? error.message : "Too many attempts. Wait a minute and try again.";
  return messages[error.code ?? ""] ?? error.message ?? "Something went wrong. Try again.";
};

export class AuthFailure extends Error {
  code: string;
  constructor(error: NonNullable<AuthError>) {
    super(authMessage(error));
    this.code = error.code ?? "";
  }
}

/** Better Auth returns errors. The rest of the app throws them. */
export const must = async <T>(request: Promise<{ data: T; error: AuthError }>) => {
  const { data, error } = await request;
  if (error) throw new AuthFailure(error);
  return data as NonNullable<T>;
};
