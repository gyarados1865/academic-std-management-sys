import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { resources } from "../resources/index.js";
import { loginSchema, registerSchema } from "../routes/auth.routes.js";

/** Turns a Joi schema into the JSON Schema dialect OpenAPI 3.0 uses. */
const toJsonSchema = (joi) => {
  const convert = (node) => {
    const rule = (name) => node.rules?.find((entry) => entry.name === name)?.args?.limit;
    const flags = node.flags ?? {};
    const allowed = (node.allow ?? []).filter((value) => value !== null && value !== "" && !value?.override);

    const common = {
      ...(flags.description && { description: flags.description }),
      ...(node.allow?.includes(null) && { nullable: true }),
      ...(flags.default !== undefined && { default: flags.default }),
      ...(flags.only && { enum: allowed }),
    };

    switch (node.type) {
      case "object": {
        const entries = Object.entries(node.keys ?? {});
        const required = entries
          .filter(([, child]) => child.flags?.presence === "required")
          .map(([key]) => key);

        return {
          type: "object",
          properties: Object.fromEntries(entries.map(([key, child]) => [key, convert(child)])),
          ...(required.length && { required }),
        };
      }
      case "number":
        return {
          type: node.rules?.some(({ name }) => name === "integer") ? "integer" : "number",
          minimum: rule("min"),
          maximum: rule("max"),
          ...common,
        };
      case "boolean":
        return { type: "boolean", ...common };
      case "date":
        return { type: "string", format: "date", ...common };
      default:
        return {
          type: "string",
          ...(node.rules?.some(({ name }) => name === "email") && { format: "email" }),
          minLength: rule("min"),
          maxLength: rule("max"),
          ...common,
        };
    }
  };

  // Drop the undefined limits.
  return JSON.parse(JSON.stringify(convert(joi.describe())));
};

const json = (schema) => ({ content: { "application/json": { schema } } });
const body = (joi) => ({ required: true, ...json(toJsonSchema(joi)) });

const errors = (...statuses) =>
  Object.fromEntries(
    statuses.map((status) => [status, { $ref: `#/components/responses/${status}` }])
  );

const queryParameters = (joi) =>
  Object.entries(toJsonSchema(joi).properties).map(([name, schema]) => ({
    name,
    in: "query",
    schema,
  }));

const idParameter = { name: "id", in: "path", required: true, schema: { type: "string" } };

const one = { type: "object", properties: { success: { type: "boolean" }, data: { type: "object" } } };

const many = {
  type: "object",
  properties: {
    success: { type: "boolean" },
    data: { type: "array", items: { type: "object" } },
    pagination: { $ref: "#/components/schemas/Pagination" },
  },
};

const resourcePaths = ([path, resource]) => {
  const { label, tag } = resource;
  const name = label.toLowerCase();
  const tags = [tag];

  const update = {
    tags,
    summary: `Update a ${name}`,
    description: "Send only the fields that change. Admins only.",
    parameters: [idParameter],
    requestBody: body(updateSchema(resource)),
    responses: { 200: { description: "Updated", ...json(one) }, ...errors(400, 401, 403, 404, 409) },
  };

  return [
    [
      `/api/${path}`,
      {
        get: {
          tags,
          summary: `List ${tag.toLowerCase()}`,
          parameters: queryParameters(listSchema(resource)),
          responses: { 200: { description: "A page of records", ...json(many) }, ...errors(400, 401, 403) },
        },
        post: {
          tags,
          summary: `Create a ${name}`,
          description: "Admins only.",
          requestBody: body(createSchema(resource)),
          responses: { 201: { description: "Created", ...json(one) }, ...errors(400, 401, 403, 409) },
        },
      },
    ],
    [
      `/api/${path}/{id}`,
      {
        get: {
          tags,
          summary: `Get a ${name}`,
          parameters: [idParameter],
          responses: { 200: { description: "The record", ...json(one) }, ...errors(401, 403, 404) },
        },
        put: update,
        patch: update,
        delete: {
          tags,
          summary: `Delete a ${name}`,
          description: "Admins only.",
          parameters: [idParameter],
          responses: { 200: { description: "Deleted" }, ...errors(401, 403, 404, 409) },
        },
      },
    ],
  ];
};

const errorResponse = (description) => ({
  description,
  ...json({ $ref: "#/components/schemas/Error" }),
});

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Academic Student Management System API",
    version: "1.0.0",
    description:
      "Departments, courses, semesters, subjects, teachers, students, enrollments, attendance and results.",
    license: { name: "MIT", url: "https://opensource.org/licenses/MIT" },
  },
  servers: [{ url: "/" }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          code: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string", example: "Name is required" },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: { field: { type: "string" }, message: { type: "string" } },
            },
          },
        },
      },
      Pagination: {
        type: "object",
        properties: {
          page: { type: "integer" },
          limit: { type: "integer" },
          total: { type: "integer" },
          totalPages: { type: "integer" },
        },
      },
    },
    responses: {
      400: errorResponse("Some fields are not valid"),
      401: errorResponse("Not signed in"),
      403: errorResponse("Signed in, but not allowed"),
      404: errorResponse("No such record"),
      409: errorResponse("Clashes with another record, or is still in use"),
    },
  },
  paths: {
    "/api/auth/register": {
      post: {
        tags: ["Authentication"],
        summary: "Create an account",
        security: [],
        requestBody: body(registerSchema),
        responses: { 201: { description: "Created", ...json(one) }, ...errors(400, 409) },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Sign in",
        security: [],
        requestBody: body(loginSchema),
        responses: { 200: { description: "Signed in", ...json(one) }, ...errors(400, 401) },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Authentication"],
        summary: "The signed-in user",
        responses: { 200: { description: "The user" }, ...errors(401) },
      },
    },
    "/api/dashboard/stats": {
      get: {
        tags: ["Dashboard"],
        summary: "Totals across every module",
        responses: { 200: { description: "Totals", ...json(one) }, ...errors(401, 403) },
      },
    },
    ...Object.fromEntries(Object.entries(resources).flatMap(resourcePaths)),
  },
};
