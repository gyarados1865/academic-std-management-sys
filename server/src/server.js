import app from "./app.js";
import { env } from "./config/env.js";
import prisma from "./lib/prisma.js";

try {
  // Fail now, with a clear message, rather than on the first request.
  await prisma.$queryRaw`select 1`;
} catch (error) {
  console.error("Could not reach the database:", error.message);
  process.exit(1);
}

app.listen(env.PORT, () => console.log(`Server running on http://localhost:${env.PORT}`));
