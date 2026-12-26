import { beforeEach, describe, expect, it } from "vitest";

import { outbox } from "../src/lib/email.js";
import prisma from "../src/lib/prisma.js";
import { PASSWORD, api, codeFor, cookieFrom, resetLimits, signUp, unique } from "./helpers.js";

beforeEach(resetLimits);

const newEmail = () => `${unique("auth")}@example.test`;
const signIn = (email, password = PASSWORD) => api("post", "/auth/sign-in/email", null, { email, password });
const me = async (cookie) => (await api("get", "/auth/get-session", cookie)).body;

describe("signing up", () => {
  it("needs the emailed code before anything else works", async () => {
    const email = newEmail();
    const response = await api("post", "/auth/sign-up/email", null, { name: "Hira", email, password: PASSWORD });
    expect(response.status).toBe(200);
    expect(cookieFrom(response)).toBe("");

    expect((await signIn(email)).status).toBe(403);
    await codeFor(email);

    const wrong = await api("post", "/auth/email-otp/verify-email", null, { email, otp: "000000" });
    expect(wrong.status).toBe(400);
  });

  it("signs in once the code is confirmed, with no approval step", async () => {
    const { cookie, email } = await signUp();
    expect((await me(cookie)).user).toMatchObject({ email, role: "teacher", emailVerified: true, minimumAttendance: 75 });
    expect((await api("get", "/students", cookie)).status).toBe(200);
  });

  it("ignores a role, a suspension or an image sent with the form", async () => {
    const email = newEmail();
    const body = { name: "Mallory", email, password: PASSWORD, image: "https://example.test/x.png" };
    const response = await api("post", "/auth/sign-up/email", null, { ...body, role: "admin", emailVerified: true });
    const user = await prisma.user.findUnique({ where: { email } });
    if (response.status === 200) expect(user).toMatchObject({ role: "teacher", emailVerified: false, image: null });
    else expect(user).toBeNull();
  });

  it("makes the listed address an admin, and nobody else", async () => {
    const admin = await signUp({ email: "admin@example.test" });
    expect((await me(admin.cookie)).user.role).toBe("admin");
  });

  it("does not reveal that an address is taken", async () => {
    const { email } = await signUp();
    const again = await api("post", "/auth/sign-up/email", null, { name: "Other", email, password: PASSWORD });
    const fresh = await api("post", "/auth/sign-up/email", null, { name: "Other", email: newEmail(), password: PASSWORD });
    expect(again.status).toBe(200);
    expect(Object.keys(again.body).sort()).toEqual(Object.keys(fresh.body).sort());
    expect(Object.keys(again.body.user).sort()).toEqual(Object.keys(fresh.body.user).sort());
    expect(outbox.some((mail) => mail.to === email && mail.subject === "You already have an account")).toBe(true);
  });

  it("rejects short passwords", async () => {
    const response = await api("post", "/auth/sign-up/email", null, { name: "Hira", email: newEmail(), password: "short" });
    expect(response.status).toBe(400);
  });
});

describe("one-time codes", () => {
  it("sign in without a password, once", async () => {
    const { email } = await signUp();
    await api("post", "/auth/email-otp/send-verification-otp", null, { email, type: "sign-in" }).expect(200);
    const otp = await codeFor(email);
    const response = await api("post", "/auth/sign-in/email-otp", null, { email, otp });
    expect((await me(cookieFrom(response))).user.email).toBe(email);
    expect((await api("post", "/auth/sign-in/email-otp", null, { email, otp })).status).toBe(400);
  });

  it("stop working after three wrong guesses", async () => {
    const { email } = await signUp();
    await api("post", "/auth/email-otp/send-verification-otp", null, { email, type: "sign-in" });
    const otp = await codeFor(email);
    const wrong = otp === "111111" ? "222222" : "111111";
    for (let guess = 0; guess < 3; guess += 1) {
      expect((await api("post", "/auth/sign-in/email-otp", null, { email, otp: wrong })).status).toBe(400);
    }
    expect((await api("post", "/auth/sign-in/email-otp", null, { email, otp })).status).toBeGreaterThanOrEqual(400);
  });

  it("are stored hashed", async () => {
    const { email } = await signUp();
    await api("post", "/auth/email-otp/send-verification-otp", null, { email, type: "sign-in" });
    const otp = await codeFor(email);
    const rows = await prisma.verification.findMany({ where: { identifier: { contains: email } } });
    expect(rows).toHaveLength(1);
    expect(rows[0].value).not.toContain(otp);
  });

  it("never create an account, or reveal that there is none", async () => {
    const email = newEmail();
    const response = await api("post", "/auth/email-otp/send-verification-otp", null, { email, type: "sign-in" });
    expect(response.status).toBe(200);
    expect(outbox.some((mail) => mail.to === email)).toBe(false);
    expect((await api("post", "/auth/sign-in/email-otp", null, { email, otp: "123456" })).status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });
});

describe("password reset", () => {
  it("changes the password and signs out every device", async () => {
    const { email, cookie } = await signUp();
    await api("post", "/auth/email-otp/request-password-reset", null, { email }).expect(200);
    const otp = await codeFor(email);
    const password = "a completely new one";
    await api("post", "/auth/email-otp/reset-password", null, { email, otp, password }).expect(200);

    expect((await api("get", "/students", cookie)).status).toBe(401);
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, password)).status).toBe(200);
  });

  it("answers the same for an unknown address", async () => {
    const response = await api("post", "/auth/email-otp/request-password-reset", null, { email: newEmail() });
    expect(response.status).toBe(200);
  });
});

describe("limits", () => {
  it("stop password guessing against one address, even from many places", async () => {
    const { email } = await signUp();
    const statuses = [];
    for (let guess = 0; guess < 10; guess += 1) {
      await prisma.rateLimit.deleteMany(); // as if each guess came from a new IP address
      statuses.push((await signIn(email, `wrong password ${guess}`)).status);
    }
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(statuses.slice(8)).toEqual([429, 429]);
    await prisma.rateLimit.deleteMany();
    expect((await signIn(email)).status).toBe(429);
  });

  it("forget earlier mistakes after a correct password", async () => {
    const { email } = await signUp();
    for (let round = 0; round < 3; round += 1) {
      await prisma.rateLimit.deleteMany();
      for (let guess = 0; guess < 5; guess += 1) await signIn(email, "wrong password");
      expect((await signIn(email)).status).toBe(200);
    }
  });

  it("stop one address from being flooded with codes", async () => {
    const { email } = await signUp();
    await prisma.throttle.deleteMany();
    const statuses = [];
    for (let request = 0; request < 7; request += 1) {
      await prisma.rateLimit.deleteMany();
      const path = request % 2 ? "/auth/email-otp/request-password-reset" : "/auth/email-otp/send-verification-otp";
      statuses.push((await api("post", path, null, { email: email.toUpperCase(), type: "sign-in" })).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });

  it("stop one IP address from trying many accounts", async () => {
    const statuses = await Promise.all(Array.from({ length: 14 }, () => signIn(newEmail()).then(({ status }) => status)));
    expect(statuses.filter((status) => status === 429).length).toBeGreaterThanOrEqual(4);
  });

  it("cannot be dodged by claiming another IP address", async () => {
    const statuses = [];
    for (let guess = 0; guess < 12; guess += 1) {
      const call = signIn(newEmail());
      call.set("X-Forwarded-For", `203.0.113.${guess}`).set("X-Client-IP", `203.0.113.${guess}`);
      statuses.push((await call).status);
    }
    expect(statuses).toContain(429);
  });

  it("hold when requests arrive at the same moment", async () => {
    const { throttle } = await import("../src/lib/throttle.js");
    const key = unique("race");
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => throttle(key, { max: 5, seconds: 60 })));
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(5);
  });
});

describe("sessions and accounts", () => {
  it("refuse a forged or altered cookie", async () => {
    const { cookie } = await signUp();
    expect((await api("get", "/students", cookie.replace(/.{6}$/, "AAAAAA"))).status).toBe(401);
    expect((await api("get", "/students", "better-auth.session_token=made-up")).status).toBe(401);
  });

  it("set cookies that scripts and other sites cannot use", async () => {
    const { email } = await signUp();
    const [cookie] = (await signIn(email)).headers["set-cookie"];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it("refuse changes sent from another website", async () => {
    const { cookie } = await signUp();
    const evil = "https://evil.example";
    expect((await api("post", "/departments", cookie, { name: "X1", code: "X1" }).set("Origin", evil)).status).toBe(403);
    expect((await api("post", "/auth/update-user", cookie, { name: "Hacked" }).set("Origin", evil)).status).toBe(403);
  });

  it("let people change their name and minimum attendance, but not their role", async () => {
    const { cookie } = await signUp();
    await api("post", "/auth/update-user", cookie, { name: "  New   Name ", minimumAttendance: 80 }).expect(200);
    await api("post", "/auth/update-user", cookie, { role: "admin" });
    expect((await me(cookie)).user).toMatchObject({ name: "New Name", minimumAttendance: 80, role: "teacher" });
    // Changing one setting leaves the rest alone.
    await api("post", "/auth/update-user", cookie, { minimumAttendance: 70 }).expect(200);
    expect((await me(cookie)).user).toMatchObject({ name: "New Name", minimumAttendance: 70 });
    expect((await api("post", "/auth/update-user", cookie, { minimumAttendance: 500 })).status).toBe(400);
    expect((await api("post", "/auth/update-user", cookie, { name: "x" })).status).toBe(400);
  });

  it("move to a new email address only with the code sent to it", async () => {
    const { cookie, email } = await signUp();
    const next = newEmail();
    await api("post", "/auth/email-otp/request-email-change", cookie, { newEmail: next }).expect(200);
    const otp = await codeFor(next);
    expect((await me(cookie)).user.email).toBe(email);
    await api("post", "/auth/email-otp/change-email", cookie, { newEmail: next, otp }).expect(200);
    expect((await signIn(next)).status).toBe(200);
  });

  it("delete the account and everything in it, with the password", async () => {
    const { cookie, id } = await signUp();
    await api("post", "/departments", cookie, { name: "Physics", code: "PHY" }).expect(201);
    expect((await api("post", "/auth/delete-user", cookie, { password: "wrong password" })).status).toBe(400);
    await api("post", "/auth/delete-user", cookie, { password: PASSWORD }).expect(200);
    expect(await prisma.user.findUnique({ where: { id } })).toBeNull();
    expect(await prisma.department.count({ where: { ownerId: id } })).toBe(0);
  });

  it("have no routes for features the app does not use", async () => {
    for (const path of ["/sign-in/social", "/request-password-reset", "/link-social", "/email-otp/check-verification-otp"]) {
      expect((await api("post", `/auth${path}`, null, {})).status).toBe(404);
    }
  });
});
