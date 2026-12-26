import { invalid } from "../lib/errors.js";

const options = {
  abortEarly: false,
  stripUnknown: true,
  convert: true,
  errors: { wrap: { label: false } },
};

export const check = (schema, input) => {
  const { value, error } = schema.validate(input ?? {}, options);

  if (error) {
    const seen = new Map();
    for (const { path, message } of error.details) {
      const field = path.join(".");
      if (!seen.has(field)) seen.set(field, { field, message });
    }
    throw invalid([...seen.values()]);
  }

  return value;
};

/** Checks req.body and replaces it with the cleaned values. */
export const validateBody = (schema) => (req, res, next) => {
  const value = check(schema, req.body);

  // A form sends "" for a field left blank. Only optional fields accept "",
  // so anything still blank here means "no value".
  req.body = Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, entry === "" ? null : entry])
  );
  next();
};

/** Express 5 makes req.query read-only, so the cleaned values go on req.filters. */
export const validateQuery = (schema) => (req, res, next) => {
  req.filters = check(schema, req.query);
  next();
};
