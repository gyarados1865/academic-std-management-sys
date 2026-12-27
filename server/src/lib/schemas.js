import Joi from "joi";

import { day, id } from "./fields.js";

export const createSchema = ({ body, required }) =>
  body.fork(required, (field) => field.required());

/** Updates may send any subset of the fields, except the ones that say what the record is about. */
export const updateSchema = ({ body, fixed = [] }) =>
  body
    .fork(fixed, (field) => field.strip())
    .min(1)
    .messages({ "object.min": "Send at least one field to update" });

/** Every record belongs to a department, so every list can be narrowed to one. */
const inDepartment = { departmentId: id("Department") };

export const listSchema = ({ sort, filters = {}, dateRange }) =>
  Joi.object({
    page: Joi.number().integer().min(1).max(100000).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    search: Joi.string().trim().max(100).allow(""),
    sortBy: Joi.string()
      .valid(...sort)
      .default(sort.includes("createdAt") ? "createdAt" : sort[0]),
    sortOrder: Joi.string().valid("asc", "desc").default("desc"),
    // "?status=" means "no filter", which is what an empty dropdown sends.
    ...Object.fromEntries(
      Object.entries({ ...inDepartment, ...filters }).map(([key, schema]) => [key, schema.empty("").optional()])
    ),
    ...(dateRange && {
      from: day("From").empty(""),
      to: day("To").empty(""),
    }),
  });
