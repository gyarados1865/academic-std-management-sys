import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";

const serverRoot = fileURLToPath(new URL("..", import.meta.url));
const platform = { win32: "windows" }[process.platform] ?? process.platform;

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/**
 * Runs a real Postgres from node_modules, so tests and local work never touch Neon.
 * It listens on this computer only.
 */
export const startLocalDatabase = async ({ dir, port, database }) => {
  const { initdb, pg_ctl } = await import(`@embedded-postgres/${platform}-${process.arch}`);
  const data = path.join(dir, "data");
  const isNew = !existsSync(path.join(data, "PG_VERSION"));
  const run = (file, args) => execFileSync(file, args, { stdio: "ignore" });

  if (isNew) {
    mkdirSync(dir, { recursive: true });
    run(initdb, ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"]);
  }

  port ??= await freePort();
  const options = `-p ${port} -c listen_addresses=127.0.0.1`;
  run(pg_ctl, ["start", "-w", "-D", data, "-l", path.join(dir, "postgres.log"), "-o", options]);

  const stop = () => run(pg_ctl, ["stop", "-w", "-m", "fast", "-D", data]);
  const urlFor = (name) => `postgresql://postgres@127.0.0.1:${port}/${name}`;

  try {
    if (isNew) {
      const client = new pg.Client({ connectionString: urlFor("postgres") });
      await client.connect();
      await client.query(`CREATE DATABASE ${pg.escapeIdentifier(database)}`);
      await client.end();
    }

    const url = urlFor(database);
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      cwd: serverRoot,
      env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
      stdio: ["ignore", "ignore", "inherit"],
    });

    return { url, stop };
  } catch (error) {
    stop();
    throw error;
  }
};
