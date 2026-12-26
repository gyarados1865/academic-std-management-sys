import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, inject } from "vitest";

// Each test file gets its own copy of the migrated database, so files can run side by side.
const template = new URL(inject("databaseUrl"));
const url = new URL(template);
url.pathname = `/test_${randomUUID().replaceAll("-", "")}`;

const maintenance = new URL(template);
maintenance.pathname = "/postgres";
const client = new pg.Client({ connectionString: maintenance.toString() });
await client.connect();
await client.query(`CREATE DATABASE "${url.pathname.slice(1)}" TEMPLATE "${template.pathname.slice(1)}"`);
await client.end();

// Set before anything imports config/env.js, so the .env file cannot point tests
// at the hosted database or a real mail account.
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL: url.toString(),
  APP_URL: "http://localhost:5173",
  BETTER_AUTH_SECRET: "test-only-secret-not-used-anywhere-else",
  ADMIN_EMAILS: "admin@example.test",
  SMTP_USER: "",
  SMTP_PASS: "",
});
delete process.env.VERCEL;

afterAll(async () => {
  const { default: prisma } = await import("../src/lib/prisma.js");
  await prisma.$disconnect();
});
