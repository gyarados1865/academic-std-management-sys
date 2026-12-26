import dotenv from "dotenv";
import Joi from "joi";

import { secureUrl } from "./databaseUrl.js";

dotenv.config({ quiet: true });

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().port().default(5000),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ["postgres", "postgresql"] })
    .required(),
  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default("1d"),
}).unknown();

const { value, error } = schema.validate(process.env, { abortEarly: false });

if (error) {
  // Name the variables but never print their values.
  const names = [...new Set(error.details.map((detail) => detail.path.join(".")))];
  throw new Error(`Missing or invalid environment variables: ${names.join(", ")}. See .env.example.`);
}

export const env = {
  NODE_ENV: value.NODE_ENV,
  isProduction: value.NODE_ENV === "production",
  PORT: value.PORT,
  DATABASE_URL: secureUrl(value.DATABASE_URL),
  JWT_SECRET: value.JWT_SECRET,
  JWT_EXPIRES_IN: value.JWT_EXPIRES_IN,
};
