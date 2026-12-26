import dotenv from "dotenv";
import Joi from "joi";

import { secureUrl } from "./databaseUrl.js";

dotenv.config({ quiet: true });

const emailList = Joi.string()
  .allow("")
  .default("")
  .custom((value) => value.toLowerCase().split(/[\s,;]+/).filter(Boolean));

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().port().default(5000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ["postgres", "postgresql"] })
    .required(),
  BETTER_AUTH_SECRET: Joi.string().min(32).required(),
  // Where people open the website. Sign-in only works from this address.
  APP_URL: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .required()
    .custom((value) => new URL(value).origin),
  ADMIN_EMAILS: emailList,
  SMTP_HOST: Joi.string().default("smtp.gmail.com"),
  SMTP_PORT: Joi.number().port().default(465),
  // Without these, development prints the codes in the terminal instead of sending them.
  SMTP_USER: Joi.string().allow("").when("NODE_ENV", { is: "production", then: Joi.invalid("").required() }),
  SMTP_PASS: Joi.string().allow("").when("NODE_ENV", { is: "production", then: Joi.invalid("").required() }),
  EMAIL_FROM: Joi.string().allow("").default(""),
}).unknown();

const { value, error } = schema.validate(process.env, { abortEarly: false });

if (error) {
  // Name the variables but never print their values.
  const names = [...new Set(error.details.map((detail) => detail.path.join(".")))];
  throw new Error(`Missing or invalid environment variables: ${names.join(", ")}. See .env.example.`);
}

export const env = {
  ...Object.fromEntries(Object.keys(schema.describe().keys).map((key) => [key, value[key]])),
  DATABASE_URL: secureUrl(value.DATABASE_URL),
  // Google shows app passwords in groups of four with spaces between them.
  SMTP_PASS: value.SMTP_HOST.endsWith("gmail.com") ? value.SMTP_PASS?.replace(/\s/g, "") : value.SMTP_PASS,
  isProduction: value.NODE_ENV === "production",
};
