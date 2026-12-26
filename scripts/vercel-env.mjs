/** Copies the live settings from server/.env to Vercel, without showing them. Run: npm run vercel:env */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(new URL("../server/package.json", import.meta.url));
const dotenv = require("dotenv");
const nodemailer = require("nodemailer");

const NAMES = ["DATABASE_URL", "BETTER_AUTH_SECRET", "APP_URL", "ADMIN_EMAILS", "SMTP_USER", "SMTP_PASS"];
const settings = dotenv.parse(readFileSync(new URL("../server/.env", import.meta.url)));

const missing = NAMES.filter((name) => !settings[name]?.trim());
if (missing.length) {
  console.error(`Fill these in first, in server/.env, and save the file: ${missing.join(", ")}`);
  process.exit(1);
}

const host = settings.SMTP_HOST || "smtp.gmail.com";
const port = Number(settings.SMTP_PORT || 465);
const pass = host.endsWith("gmail.com") ? settings.SMTP_PASS.replace(/\s/g, "") : settings.SMTP_PASS;
if (host.endsWith("gmail.com") && !/^[a-z]{16}$/i.test(pass)) {
  console.error(`SMTP_PASS is ${pass.length} characters, but a Gmail app password is always 16 letters. Create one at https://myaccount.google.com/apppasswords`);
  process.exit(1);
}
try {
  await nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: settings.SMTP_USER, pass } }).verify();
  console.log("Mail login works.");
} catch (error) {
  console.error(`The mail login was refused (${error.code ?? "unknown"}). Check SMTP_USER, and that SMTP_PASS is an app password from https://myaccount.google.com/apppasswords`);
  process.exit(1);
}

const optional = ["SMTP_HOST", "SMTP_PORT", "EMAIL_FROM"].filter((name) => settings[name]?.trim());
for (const name of [...NAMES, ...optional]) {
  // The value goes in through stdin, so it never appears in a command line.
  const { status, stderr } = spawnSync(`vercel env add ${name} --environment production --sensitive --force --yes`, {
    cwd: root,
    shell: true,
    input: settings[name].trim(),
    encoding: "utf8",
  });
  if (status !== 0) {
    console.error(`${name} could not be saved. ${stderr.split("\n").filter((line) => /error/i.test(line)).join(" ")}`);
    process.exit(1);
  }
  console.log(`${name} saved`);
}
console.log("\nAll settings are on Vercel.");
