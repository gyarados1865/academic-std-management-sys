/** Starts the API (with its own local database) and the website together. */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const start = (folder, script) =>
  spawn(process.execPath, [script], { cwd: fileURLToPath(new URL(`../${folder}`, import.meta.url)), stdio: "inherit" });

const running = [start("server", "scripts/dev.js"), start("web", "node_modules/vite/bin/vite.js")];

let stopping = false;
const shutDown = () => {
  if (stopping) return;
  stopping = true;
  running.forEach((child) => child.kill());
};
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, shutDown);
running.forEach((child) => child.on("exit", shutDown));
