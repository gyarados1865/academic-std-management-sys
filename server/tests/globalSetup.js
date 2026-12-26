import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { startLocalDatabase } from "../scripts/localDatabase.js";

export default async function setup(project) {
  const dir = mkdtempSync(path.join(tmpdir(), "academic-test-"));
  const { url, stop } = await startLocalDatabase({ dir, database: "test" });

  project.provide("databaseUrl", url);

  return () => {
    stop();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  };
}
