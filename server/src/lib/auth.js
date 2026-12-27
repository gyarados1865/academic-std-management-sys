import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";

import { env } from "../config/env.js";
import { logActivity } from "./activity.js";
import { inBackground } from "./background.js";
import { sendEmail } from "./email.js";
import { accountWaiting, deleteOldNotifications } from "./notify.js";
import { moveRecords } from "./people.js";
import prisma from "./prisma.js";
import { clearThrottle, deleteExpiredThrottles, throttle } from "./throttle.js";

const CODE_MINUTES = 10;

const codeEmails = {
  "email-verification": {
    subject: "Confirm your email address",
    title: "Confirm your email address",
    body: `Enter this code to finish creating your account. It works for ${CODE_MINUTES} minutes. If you didn't sign up, ignore this email.`,
  },
  "sign-in": {
    subject: "Your sign-in code",
    title: "Your sign-in code",
    body: `Enter this code to sign in. It works for ${CODE_MINUTES} minutes. Never share it. If you didn't ask for it, ignore this email.`,
  },
  "forget-password": {
    subject: "Reset your password",
    title: "Reset your password",
    body: `Enter this code to choose a new password. It works for ${CODE_MINUTES} minutes. If you didn't ask for it, your password is still safe and you can ignore this email.`,
  },
  "change-email": {
    subject: "Confirm your new email address",
    title: "Confirm your new email address",
    body: `Enter this code to use this address for your account. It works for ${CODE_MINUTES} minutes. If you didn't ask for it, ignore this email.`,
  },
};

/**
 * Limits per email address. Better Auth already limits each IP address; these
 * also hold when the attempts come from many addresses at once.
 */
const quarterHour = 15 * 60;
const codeRequest = { name: "send-code", max: 5, seconds: quarterHour };
const codeAttempt = { name: "try-code", max: 10, seconds: quarterHour };
const emailLimits = {
  "/sign-in/email": { name: "password", max: 8, seconds: quarterHour },
  "/sign-up/email": codeRequest,
  "/email-otp/send-verification-otp": codeRequest,
  "/email-otp/request-password-reset": codeRequest,
  "/email-otp/verify-email": codeAttempt,
  "/sign-in/email-otp": codeAttempt,
  "/email-otp/reset-password": codeAttempt,
};

const throttleKey = (path, email) =>
  `${emailLimits[path].name}:${String(email).trim().toLowerCase()}`;

/** Signed-in actions that take the current password or send email. */
const accountLimits = {
  "/change-password": { name: "verify-password", max: 5, seconds: quarterHour },
  "/delete-user": { name: "verify-password", max: 5, seconds: quarterHour },
  "/email-otp/request-email-change": { name: "change-email", max: 5, seconds: quarterHour },
  "/email-otp/change-email": { name: "change-email-code", max: 10, seconds: quarterHour },
};

/**
 * People sign up as a student or a teacher, and an admin approves each account.
 * Heads of department are teachers an admin gave a department. Admins are named
 * in ADMIN_EMAILS, or chosen by another admin.
 */
const roleFor = (email, portal) => {
  // Safe to grant now: nobody can sign in before confirming the address.
  if (env.ADMIN_EMAILS.includes(email.toLowerCase())) return "admin";
  return portal === "student" ? "student" : "teacher";
};

/** The same limit, reported the way Better Auth reports its own errors. */
const limitAuth = async (key, limit) => {
  try {
    await throttle(key, limit);
  } catch (error) {
    throw new APIError(
      "TOO_MANY_REQUESTS",
      { code: error.code, message: error.message },
      { "Retry-After": String(error.retryAfter) }
    );
  }
};

const cleanName = (name) => {
  const trimmed = String(name).trim().replace(/\s+/g, " ");
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw new APIError("BAD_REQUEST", { message: "Name must be between 2 and 80 characters" });
  }
  return trimmed;
};

export const auth = betterAuth({
  appName: "SMS",
  baseURL: env.APP_URL,
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  // "academic://" is the mobile app.
  trustedOrigins: [env.APP_URL, "academic://", ...(env.isProduction ? [] : ["exp://"])],
  database: prismaAdapter(prisma, { provider: "postgresql" }),

  user: {
    additionalFields: {
      // input: false means nobody can set these through sign-up or their profile.
      role: { type: "string", input: false, defaultValue: "teacher" },
      approval: { type: "string", input: false, defaultValue: "PENDING" },
      suspendedAt: { type: "date", input: false, required: false },
      // The card and the picture have their own routes, which check them.
      idNumber: { type: "string", input: false, required: false },
      phone: { type: "string", input: false, required: false },
      address: { type: "string", input: false, required: false },
      photoId: { type: "string", input: false, required: false },
    },
    deleteUser: { enabled: true },
  },

  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24, freshAge: 60 * 60 * 24 },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => {
      await logActivity(user.id, "password.reset");
    },
    // The sign-up form answers the same way whether or not the address is taken.
    onExistingUserSignUp: async ({ user }) => {
      inBackground(
        sendEmail({
          to: user.email,
          subject: "You already have an account",
          title: "You already have an account",
          body: "Someone tried to create an account with this address. If it was you, sign in instead, or reset your password if you've forgotten it. If it wasn't, you can ignore this email.",
        })
      );
    },
  },

  emailVerification: { sendOnSignIn: true, autoSignInAfterVerification: true },

  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/get-session": { window: 60, max: 300 },
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60 * 60, max: 10 },
      "/email-otp/*": { window: 60, max: 6 },
      "/sign-in/email-otp": { window: 60, max: 6 },
      "/change-password": { window: 60, max: 5 },
    },
  },

  advanced: {
    // app.js sets this header itself, so a client cannot choose its own address.
    ipAddress: { ipAddressHeaders: ["x-client-ip"] },
    useSecureCookies: env.isProduction,
    // Better Auth relaxes these under NODE_ENV=test. Keep them on, so the tests check the real thing.
    disableCSRFCheck: false,
    disableOriginCheck: false,
    backgroundTasks: { handler: inBackground },
  },

  // Better Auth adds these for features this app does not have.
  disabledPaths: [
    "/sign-in/social",
    "/link-social",
    "/unlink-account",
    "/refresh-token",
    "/get-access-token",
    "/account-info",
    "/request-password-reset",
    "/reset-password",
    "/change-email",
    "/send-verification-email",
    "/verify-email",
    "/email-otp/check-verification-otp",
    "/forget-password/email-otp",
    "/expo-authorization-proxy",
  ],

  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          const role = roleFor(user.email, ctx?.body?.portal);
          return {
            data: {
              ...user,
              name: cleanName(user.name),
              image: null,
              role,
              // There may be nobody else to approve the first admin.
              approval: role === "admin" ? "APPROVED" : "PENDING",
            },
          };
        },
        after: async (user) => {
          await logActivity(user.id, "account.created");
        },
      },
      update: {
        before: async (user) => {
          const data = { ...user };
          // Better Auth passes every known field, including the ones that are not being changed.
          if (data.name !== undefined) data.name = cleanName(data.name);
          delete data.image;
          return { data };
        },
        after: async (user, ctx) => {
          const before = ctx?.context?.session?.user;
          if (before?.id === user.id && before.email !== user.email) await moveRecords(user, before.email);
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { suspendedAt: true },
          });
          if (user?.suspendedAt) {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_SUSPENDED",
              message: "This account is suspended. Contact an administrator.",
            });
          }
        },
        after: async (session) => {
          await logActivity(session.userId, "signed.in");
          inBackground(deleteExpiredThrottles());
          inBackground(deleteOldNotifications(session.userId));
          // Every way of confirming an address ends here, so this is when an admin hears about it.
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { id: true, name: true, email: true, role: true, approval: true },
          });
          if (user?.approval === "PENDING") await accountWaiting(user);
        },
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (emailLimits[ctx.path] && ctx.body?.email) {
        await limitAuth(throttleKey(ctx.path, ctx.body.email), emailLimits[ctx.path]);
      }

      const accountLimit = accountLimits[ctx.path];
      if (accountLimit) {
        const session = await getSessionFromCtx(ctx);
        if (session) await limitAuth(`${accountLimit.name}:${session.user.id}`, accountLimit);
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // A correct password or code clears the count, so only failures add up.
      const signedIn = ctx.context.newSession && emailLimits[ctx.path];
      if (signedIn && ctx.body?.email) await clearThrottle(throttleKey(ctx.path, ctx.body.email));
    }),
  },

  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: CODE_MINUTES * 60,
      allowedAttempts: 3,
      storeOTP: "hashed",
      disableSignUp: true,
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      changeEmail: { enabled: true },
      rateLimit: { window: 60, max: 6 },
      // Not awaited, so the response takes as long for an unknown address as for a known one.
      sendVerificationOTP: async ({ email, otp, type }) => {
        inBackground(sendEmail({ to: email, code: otp, ...codeEmails[type] }));
      },
    }),
    expo(),
  ],

  telemetry: { enabled: false },
});
