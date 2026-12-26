/**
 * Local development: a Postgres that lives in .localdb/, and the API restarting
 * on every change. Nothing here can reach the hosted database or send real email.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { startLocalDatabase } from "./localDatabase.js";

const dir = fileURLToPath(new URL("../../.localdb", import.meta.url));
const { url, stop } = await startLocalDatabase({ dir, port: 54329, database: "academic" });

const api = spawn(process.execPath, ["--watch", "src/server.js"], {
  cwd: fileURLToPath(new URL("..", import.meta.url)),
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    PORT: "5000",
    DATABASE_URL: url,
    APP_URL: process.env.DEV_APP_URL ?? "http://localhost:5173",
    BETTER_AUTH_SECRET: "local-development-only-not-a-real-secret",
    ADMIN_EMAILS: "admin@example.test",
    SMTP_USER: "",
    SMTP_PASS: "",
  },
});

let stopping = false;
const shutDown = () => {
  if (stopping) return;
  stopping = true;
  api.kill();
  stop();
  process.exit();
};

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, shutDown);
api.on("exit", shutDown);
