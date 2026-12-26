/**
 * Neon's own connection strings say "sslmode=require", which the driver plans to
 * weaken in its next major version. Ask for full certificate checks by name.
 */
export const secureUrl = (url) => {
  if (!url) return undefined;

  const parsed = new URL(url);
  if (parsed.searchParams.get("sslmode") === "require") {
    parsed.searchParams.set("sslmode", "verify-full");
  }
  return parsed.toString();
};

/** Neon pooled hosts end in "-pooler"; the same name without it is the direct host. */
export const directUrl = (url) => {
  if (!url) return undefined;

  const parsed = new URL(secureUrl(url));
  parsed.hostname = parsed.hostname.replace("-pooler.", ".");
  return parsed.toString();
};
