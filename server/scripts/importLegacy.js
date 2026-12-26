/**
 * Copies the records from the first version of this project into one account.
 * The old database is only ever read. Safe to run again: rows already copied are skipped.
 *
 *   npm run db:import -- --owner you@example.com
 *
 * The account has to be a teacher's. It is created if there is none yet.
 */
import "dotenv/config";

import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";

import pg from "pg";

import { secureUrl } from "../src/config/databaseUrl.js";
import { env } from "../src/config/env.js";
import prisma from "../src/lib/prisma.js";

const { values } = parseArgs({ options: { owner: { type: "string" } } });

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const source = secureUrl(process.env.LEGACY_DATABASE_URL);
if (!source) fail("Set LEGACY_DATABASE_URL in server/.env to the old database.");
if (source === env.DATABASE_URL) fail("LEGACY_DATABASE_URL and DATABASE_URL are the same database.");

const email = values.owner?.trim().toLowerCase();
if (!email) fail("Say whose records these are: npm run db:import -- --owner you@example.com");
if (env.ADMIN_EMAILS.includes(email)) fail("Admins keep no records. Pass a teacher's address instead.");

// The old columns hold UTC times without saying so. The driver would otherwise read
// them in this computer's time zone, which can move a date to the day before.
const TIMESTAMP = 1114;
const types = {
  getTypeParser: (type, format) =>
    type === TIMESTAMP ? (text) => new Date(`${text.replace(" ", "T")}Z`) : pg.types.getTypeParser(type, format),
};

const old = new pg.Client({ connectionString: source, types });
await old.connect();
await old.query("SET default_transaction_read_only = on");

const read = async (sql) => (await old.query(sql)).rows;

try {
  // Students and teachers used to be logins. Their name and email move onto the record.
  const person = (table) => `
    SELECT p.*, u."name", lower(u."email") AS email
    FROM "${table}" p JOIN "User" u ON u."id" = p."userId"`;
  const withoutLogin = ({ userId, ...row }) => row;

  // Parents first: each table only refers to the ones above it.
  const tables = [
    ["department", await read(`SELECT * FROM "Department"`)],
    ["teacher", (await read(person("Teacher"))).map(withoutLogin)],
    ["student", (await read(person("Student"))).map(withoutLogin)],
    ["course", await read(`SELECT * FROM "Course"`)],
    ["semester", await read(`SELECT * FROM "Semester"`)],
    ["subject", await read(`SELECT * FROM "Subject"`)],
    ["enrollment", await read(`SELECT * FROM "Enrollment"`)],
    ["attendance", await read(`SELECT * FROM "Attendance"`)],
    ["result", await read(`SELECT * FROM "Result"`)],
  ];

  await prisma.$transaction(async (tx) => {
    // No password is set. The first sign-in is by emailed code, which proves the address.
    const owner = await tx.user.upsert({
      where: { email },
      update: {},
      create: {
        id: randomUUID(),
        email,
        name: email.split("@")[0],
        role: "teacher",
        approval: "APPROVED",
      },
    });

    if (owner.role !== "teacher") throw new Error("That address belongs to an account that is not a teacher's.");

    for (const [table, rows] of tables) {
      const taken = await tx[table].count({
        where: { id: { in: rows.map((row) => row.id) }, ownerId: { not: owner.id } },
      });
      if (taken) throw new Error("These records were already imported into another account.");

      const { count } = await tx[table].createMany({
        data: rows.map((row) => ({ ...row, ownerId: owner.id })),
        skipDuplicates: true,
      });
      console.log(`${table.padEnd(11)} ${rows.length} found, ${count} copied`);
    }
  });

  const [{ logins }] = await read(`
    SELECT count(*)::int AS logins FROM "User" u
    WHERE NOT EXISTS (SELECT 1 FROM "Student" s WHERE s."userId" = u."id")
      AND NOT EXISTS (SELECT 1 FROM "Teacher" t WHERE t."userId" = u."id")`);
  console.log(`\nDone. ${logins} old logins had no student or teacher record and were left behind.`);
} catch (error) {
  console.error("Nothing was imported:", error.message);
  process.exitCode = 1;
} finally {
  await old.end();
  await prisma.$disconnect();
}
