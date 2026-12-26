import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";

import { env } from "../config/env.js";

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000 });

// Lets Vercel close idle connections before it pauses the function.
if (process.env.VERCEL) attachDatabasePool(pool);

const prisma = new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });

export default prisma;
