import Joi from "joi";

/** Building blocks for the resource schemas, so limits and wording stay the same everywhere. */
export const id = (label) =>
  Joi.string().trim().max(64).label(label).messages({ "string.empty": `${label} is required`, "any.required": `${label} is required` });

export const text = (label, { min = 1, max = 100 } = {}) =>
  Joi.string()
    .trim()
    .min(min)
    .max(max)
    .label(label)
    .messages({ "string.empty": `${label} is required`, "any.required": `${label} is required` });

export const optionalText = (label, max = 200) =>
  Joi.string().trim().max(max).allow(null, "").label(label);

export const optionalUrl = (label) =>
  Joi.string()
    .trim()
    .uri({ scheme: ["https"] })
    .max(500)
    .allow(null, "")
    .label(label)
    .messages({ "string.uriCustomScheme": `${label} must be an https:// address` });

export const optionalPhone = () =>
  Joi.string()
    .trim()
    .pattern(/^[+\d][\d\s().-]{5,24}$/)
    .allow(null, "")
    .label("Phone")
    .messages({ "string.pattern.base": "Phone must be a valid phone number" });

export const email = () =>
  Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: false })
    .max(254)
    .label("Email")
    .messages({
      "string.empty": "Email is required",
      "any.required": "Email is required",
      "string.email": "Email must be a valid email address",
    });

export const whole = (label, min, max) =>
  Joi.number()
    .integer()
    .min(min)
    .max(max)
    .label(label)
    .messages({
      "any.required": `${label} is required`,
      "number.base": `${label} must be a number`,
    });

export const choice = (label, values) =>
  Joi.string()
    .valid(...values)
    .label(label)
    .messages({
      "any.only": `${label} must be one of ${values.join(", ")}`,
      "any.required": `${label} is required`,
    });

const toDay = (value) => {
  const day = new Date(value);
  day.setUTCHours(0, 0, 0, 0);
  return day;
};

/** A calendar day with no time of day. */
export const day = (label) =>
  Joi.date()
    .min("1900-01-01")
    .max("2100-12-31")
    .custom(toDay)
    .label(label)
    .messages({
      "date.base": `${label} must be a valid date`,
      "any.required": `${label} is required`,
    });
