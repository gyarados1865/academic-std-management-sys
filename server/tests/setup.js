import { inject } from "vitest";

// Set before anything imports config/env.js, so the .env file cannot point tests at Neon.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = inject("databaseUrl");
process.env.JWT_SECRET = "test-only-secret-not-used-anywhere-else";
process.env.JWT_EXPIRES_IN = "1h";
