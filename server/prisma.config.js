import "dotenv/config";
import { defineConfig } from "prisma/config";
import { directUrl } from "./src/config/databaseUrl.js";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Migrations take locks that Neon's connection pooler does not support,
    // so the CLI always talks to the database directly.
    url: directUrl(process.env.DIRECT_URL || process.env.DATABASE_URL) ?? "",
  },
});
