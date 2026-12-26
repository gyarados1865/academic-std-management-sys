import { toNodeHandler } from "better-auth/node";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";

import { openapi } from "./config/openapi.js";
import { auth } from "./lib/auth.js";
import prisma from "./lib/prisma.js";
import { errorHandler, routeNotFound } from "./middleware/errorHandler.js";
import { sameOrigin } from "./middleware/session.js";
import routes from "./routes/index.js";

const app = express();

app.use(helmet());

app.use((req, res, next) => {
  // Limits are counted per address. On Vercel only the platform can set
  // x-vercel-forwarded-for; anywhere else, trust nothing but the socket.
  const address = process.env.VERCEL
    ? req.headers["x-vercel-forwarded-for"]?.split(",")[0].trim()
    : req.socket.remoteAddress;
  req.headers["x-client-ip"] = address ?? "";

  // Everything under /api is personal, so no cache may keep a copy.
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ success: true, status: "ok" });
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: "Academic API" }));

app.use("/api", sameOrigin);

// Better Auth reads the body itself, so this comes before express.json().
app.all("/api/auth/{*path}", toNodeHandler(auth));

app.use(express.json({ limit: "200kb" }));
app.use("/api", routes);

app.use(routeNotFound);
app.use(errorHandler);

export default app;
