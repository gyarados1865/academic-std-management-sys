/**
 * Creates the database if it does not exist, then creates or updates its tables.
 * Safe to run again: it only applies what is missing.
 *
 *   npm run db:create
 */
import "dotenv/config";

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import pg from "pg";

import { directUrl } from "../src/config/databaseUrl.js";

const url = directUrl(process.env.DIRECT_URL || process.env.DATABASE_URL);

if (!url) {
  console.error("Set DATABASE_URL in server/.env first. See server/.env.example.");
  process.exit(1);
}

const DATABASE_MISSING = "3D000";
const name = decodeURIComponent(new URL(url).pathname.slice(1));

const connect = async (connectionString) => {
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
};

try {
  await (await connect(url)).end();
  console.log(`Database "${name}" exists.`);
} catch (error) {
  if (error.code !== DATABASE_MISSING) {
    console.error("Could not connect:", error.message);
    process.exit(1);
  }

  const maintenance = new URL(url);
  maintenance.pathname = "/postgres";
  const client = await connect(maintenance.toString());
  await client.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`);
  await client.end();
  console.log(`Created database "${name}".`);
}

execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  stdio: "inherit",
});
