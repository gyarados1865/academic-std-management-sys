import Joi from "joi";

import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { resources } from "../resources/index.js";
import { schemas as profile } from "../routes/account.routes.js";
import { schemas as admin } from "../routes/admin.routes.js";
import { schemas as notification } from "../routes/notification.routes.js";
import { schemas as student } from "../routes/student.routes.js";
import { schemas as workspace } from "../routes/workspace.routes.js";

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
        const required = entries.filter(([, child]) => child.flags?.presence === "required").map(([key]) => key);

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
      case "array":
        return {
          type: "array",
          items: convert(node.items?.[0] ?? { type: "string" }),
          minItems: rule("min"),
          maxItems: rule("max"),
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

const errors = (...statuses) => Object.fromEntries(statuses.map((status) => [status, { $ref: `#/components/responses/${status}` }]));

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
    description: "Send only the fields that change.",
    parameters: [idParameter],
    requestBody: body(updateSchema(resource)),
    responses: { 200: { description: "Updated", ...json(one) }, ...errors(400, 401, 404, 409) },
  };

  return [
    [
      `/api/${path}`,
      {
        get: {
          tags,
          summary: `List ${tag.toLowerCase()}`,
          parameters: queryParameters(listSchema(resource)),
          responses: { 200: { description: "A page of records", ...json(many) }, ...errors(400, 401) },
        },
        post: {
          tags,
          summary: `Create a ${name}`,
          requestBody: body(createSchema(resource)),
          responses: { 201: { description: "Created", ...json(one) }, ...errors(400, 401, 409) },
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
          responses: { 200: { description: "The record", ...json(one) }, ...errors(401, 404) },
        },
        put: update,
        patch: update,
        delete: {
          tags,
          summary: `Delete a ${name}`,
          parameters: [idParameter],
          responses: { 200: { description: "Deleted" }, ...errors(401, 404, 409) },
        },
      },
    ],
  ];
};

const errorResponse = (description) => ({
  description,
  ...json({ $ref: "#/components/schemas/Error" }),
});

const operation = (tag, summary, { query, body: input, id: hasId, open, fails = [400, 401] } = {}) => ({
  tags: [tag],
  summary,
  ...(open && { security: [] }),
  ...((query || hasId) && {
    parameters: [...(hasId ? [idParameter] : []), ...(query ? queryParameters(query) : [])],
  }),
  ...(input && { requestBody: body(input) }),
  responses: { 200: { description: "Done", ...json(one) }, ...errors(...fails) },
});

const address = Joi.string().email({ tlds: false }).required();
const password = Joi.string().min(10).max(128).required();
const code = Joi.string().min(6).max(6).required();

/** Better Auth provides these. They are written out so the whole sign-in flow is documented. */
const account = (summary, keys) => ({
  post: operation("Account", summary, { open: true, body: Joi.object(keys), fails: [400, 429] }),
});

const authPaths = {
  "/api/auth/sign-up/email": account("Create an account and email a code", {
    name: Joi.string().min(2).max(80).required(),
    email: address,
    password,
    portal: Joi.string().valid("teacher", "student").default("teacher"),
  }),
  "/api/auth/email-otp/verify-email": account("Confirm the email address and sign in", {
    email: address,
    otp: code,
  }),
  "/api/auth/sign-in/email": account("Sign in with a password", { email: address, password }),
  "/api/auth/email-otp/send-verification-otp": account("Email a one-time code", {
    email: address,
    type: Joi.string().valid("sign-in", "email-verification").required(),
  }),
  "/api/auth/sign-in/email-otp": account("Sign in with a one-time code", {
    email: address,
    otp: code,
  }),
  "/api/auth/email-otp/request-password-reset": account("Email a password reset code", {
    email: address,
  }),
  "/api/auth/email-otp/reset-password": account("Choose a new password", {
    email: address,
    otp: code,
    password,
  }),
  "/api/auth/get-session": { get: operation("Account", "The signed-in user", { fails: [] }) },
  "/api/auth/sign-out": { post: operation("Account", "Sign out", { fails: [] }) },
};

const workspacePaths = {
  "/api/register": {
    get: operation("Attendance", "One class register, with the classes before it", {
      query: workspace.registerQuery,
      fails: [400, 401, 404],
    }),
    put: operation("Attendance", "Mark a whole class", {
      body: workspace.register,
      fails: [400, 401, 404],
    }),
  },
  "/api/marksheet": {
    get: operation("Results", "One subject's marks for every enrolled student", {
      query: workspace.marksheetQuery,
      fails: [400, 401, 404],
    }),
    put: operation("Results", "Enter marks for a whole class", {
      body: workspace.marksheet,
      fails: [400, 401, 404],
    }),
  },
  "/api/enrollments/bulk": {
    post: operation("Enrollments", "Enroll several students", { body: workspace.enroll }),
  },
  "/api/requests": {
    get: operation("Requests", "Students asking to join a class", { fails: [401, 403] }),
  },
  "/api/requests/open": {
    put: operation("Requests", "Choose which classes students can ask to join", {
      body: workspace.open,
      fails: [400, 401, 403],
    }),
  },
  "/api/requests/{id}/accept": {
    post: operation("Requests", "Enroll the student, adding them first if they are new", {
      id: true,
      fails: [401, 403, 404, 409],
    }),
  },
  "/api/requests/{id}/decline": {
    post: operation("Requests", "Decline a request", { id: true, fails: [401, 403, 404] }),
  },
  "/api/students/{id}/photo": {
    get: operation("Students", "A student's photo, as a JPEG", { id: true, fails: [401, 404] }),
    put: operation("Students", "Add or replace a photo", {
      id: true,
      body: workspace.photo,
      fails: [400, 401, 404],
    }),
    delete: operation("Students", "Remove a photo", { id: true, fails: [401, 404] }),
  },
  "/api/teachers/{id}/photo": {
    get: operation("Teachers", "A teacher's photo, as a JPEG", { id: true, fails: [401, 404] }),
    put: operation("Teachers", "Add or replace a photo", {
      id: true,
      body: workspace.photo,
      fails: [400, 401, 404],
    }),
    delete: operation("Teachers", "Remove a photo", { id: true, fails: [401, 404] }),
  },
  "/api/analytics": {
    get: operation("Workspace", "Attendance and results, summarised", { query: workspace.analytics }),
  },
  "/api/options": { get: operation("Workspace", "Short lists for dropdowns", { fails: [401] }) },
  "/api/account/export": { get: operation("Workspace", "Download everything", { fails: [401, 429] }) },
  "/api/account/sample-data": {
    post: operation("Workspace", "Fill an empty workspace with sample data", { fails: [401, 409] }),
  },
  "/api/account/clear": {
    post: operation("Workspace", "Delete every record in the workspace", { body: workspace.clear }),
  },
};

const studentPaths = {
  "/api/student": {
    get: operation("Student portal", "Your own classes, attendance and results", { fails: [401, 403] }),
  },
  "/api/student/photo/{id}": {
    get: operation("Student portal", "Your own photo, as a JPEG", { id: true, fails: [401, 403, 404] }),
  },
  "/api/student/classes": {
    get: operation("Student portal", "Classes you can ask to join", { query: student.classes, fails: [400, 401, 403] }),
  },
  "/api/student/requests": {
    get: operation("Student portal", "Requests that are waiting or declined", { fails: [401, 403] }),
    post: operation("Student portal", "Ask to join a class", {
      body: student.request,
      fails: [400, 401, 403, 404, 409, 429],
    }),
  },
  "/api/student/requests/{id}": {
    delete: operation("Student portal", "Withdraw a request", { id: true, fails: [401, 403, 404] }),
  },
  "/api/account/photo": {
    get: operation("Your account", "Your own picture, as a JPEG", { fails: [401, 404] }),
    put: operation("Your account", "Add or replace your picture", { body: profile.photo, fails: [400, 401] }),
    delete: operation("Your account", "Remove your picture", { fails: [401] }),
  },
  "/api/account/card": {
    patch: operation("Your account", "Change the phone number, address and number on your card", { body: profile.card, fails: [400, 401] }),
  },
  "/api/notifications": {
    get: operation("Notifications", "Your latest notifications, and how many are unread", { fails: [401, 403] }),
    delete: operation("Notifications", "Clear all your notifications", { fails: [401, 403] }),
  },
  "/api/notifications/read": {
    put: operation("Notifications", "Mark some as read, or all of them", { body: notification.read, fails: [400, 401, 403] }),
  },
};

const adminFails = [400, 401, 403, 404];
const adminPaths = {
  "/api/admin/overview": {
    get: operation("Admin", "People, records kept and the newest accounts", { fails: [401, 403] }),
  },
  "/api/admin/users": {
    get: operation("Admin", "List accounts", { query: admin.users, fails: [400, 401, 403] }),
  },
  "/api/admin/users/{id}": {
    get: operation("Admin", "Get an account", { id: true, fails: adminFails }),
    patch: operation("Admin", "Approve, disapprove, suspend, restore or change a role", {
      id: true,
      body: admin.update,
      fails: adminFails,
    }),
    delete: operation("Admin", "Delete an account and its workspace", { id: true, fails: adminFails }),
  },
  "/api/admin/users/{id}/photo": {
    get: operation("Admin", "The picture of an account, as a JPEG", { id: true, fails: adminFails }),
  },
  "/api/admin/users/{id}/sign-out": {
    post: operation("Admin", "Sign an account out everywhere", { id: true, fails: adminFails }),
  },
  "/api/admin/activity": {
    get: operation("Admin", "Sign-ups, active users and recent events", {
      query: admin.activity,
      fails: [400, 401, 403],
    }),
  },
};

export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "SMS (Student Management System) API",
    version: "1.0.0",
    description:
      "Departments, courses, semesters, subjects, teachers, students, enrollments, attendance and results. " +
      "Each teacher has their own workspace, and only sees records in it. Admins have none. " +
      "Student accounts only see the records that hold their own confirmed email address.",
    license: { name: "MIT", url: "https://opensource.org/licenses/MIT" },
  },
  servers: [{ url: "/" }],
  security: [{ session: [] }],
  components: {
    securitySchemes: {
      session: {
        type: "apiKey",
        in: "cookie",
        name: "better-auth.session_token",
        description: "Set when you sign in. Over https the name starts with __Secure-.",
      },
    },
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
      403: errorResponse("Signed in, but not allowed, or not approved by an admin yet"),
      404: errorResponse("No such record"),
      409: errorResponse("Clashes with another record, or is still in use"),
      429: errorResponse("Too many attempts"),
    },
  },
  paths: {
    ...authPaths,
    ...workspacePaths,
    ...studentPaths,
    ...adminPaths,
    ...Object.fromEntries(Object.entries(resources).flatMap(resourcePaths)),
  },
};
