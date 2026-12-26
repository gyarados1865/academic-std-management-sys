import { createHash } from "node:crypto";

import { tooMany } from "./errors.js";
import prisma from "./prisma.js";

/** Keys can hold an email address, so only a hash is stored. */
const hash = (key) => createHash("sha256").update(key).digest("hex");

/**
 * Counts one attempt and refuses it once `max` is passed within `seconds`.
 * A single statement does both, so parallel requests cannot slip past the limit.
 */
export const throttle = async (key, { max, seconds }) => {
  const [{ count, wait }] = await prisma.$queryRaw`
    INSERT INTO "Throttle" AS t ("key", "count", "resetAt")
    VALUES (${hash(key)}, 1, now() + make_interval(secs => ${seconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN t."resetAt" <= now() THEN 1 ELSE t."count" + 1 END,
      "resetAt" = CASE WHEN t."resetAt" <= now() THEN excluded."resetAt" ELSE t."resetAt" END
    RETURNING "count", ceil(extract(epoch FROM "resetAt" - now()))::int AS wait`;

  if (count > max) throw tooMany(wait);
};

export const clearThrottle = (key) => prisma.throttle.deleteMany({ where: { key: hash(key) } });

export const deleteExpiredThrottles = () =>
  prisma.throttle.deleteMany({ where: { resetAt: { lt: new Date() } } });
