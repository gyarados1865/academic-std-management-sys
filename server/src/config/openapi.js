import Joi from "joi";

import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { readersOf, resources, writersOf } from "../resources/index.js";
import { schemas as profile } from "../routes/account.routes.js";
import { schemas as admin } from "../routes/admin.routes.js";
import { schemas as classes } from "../routes/class.routes.js";
import { schemas as department } from "../routes/department.routes.js";
import { schemas as notification } from "../routes/notification.routes.js";
import { schemas as student } from "../routes/student.routes.js";
import { schemas as teacher } from "../routes/teacher.routes.js";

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

const people = { hod: "heads of department", teacher: "teachers, for the subjects they teach", admin: "admins, for the whole school" };
const allowed = (roles) => `For ${roles.map((role) => people[role]).join(", and ")}.`;

const resourcePaths = ([path, resource]) => {
  const { label, tag } = resource;
  const name = label.toLowerCase();
  const tags = [tag];

  const update = {
    tags,
    summary: `Update a ${name}`,
    description: `Send only the fields that change. ${allowed(writersOf(resource))}`,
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
          description: allowed(readersOf(resource)),
          parameters: queryParameters(listSchema(resource)),
          responses: { 200: { description: "A page of records", ...json(many) }, ...errors(400, 401, 403) },
        },
        ...(!resource.noCreate && {
          post: {
            tags,
            summary: `Create a ${name}`,
            description: allowed(writersOf(resource)),
            requestBody: body(createSchema(resource)),
            responses: { 201: { description: "Created", ...json(one) }, ...errors(400, 401, 403, 409) },
          },
        }),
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
    portal: Joi.string().valid("student", "teacher").default("teacher"),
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

const HEAD = "Head of department";
const headFails = [400, 401, 403, 404, 409];

const departmentPaths = {
  "/api/department": {
    get: operation(HEAD, "Your department, and how much is in it", { fails: [401, 403, 409] }),
    patch: operation(HEAD, "Change its description or minimum attendance", { body: department.update, fails: [400, 401, 403, 409] }),
  },
  "/api/department/requests": {
    get: operation(HEAD, "Students asking to be enrolled and teachers asking to join", { fails: [401, 403, 409] }),
  },
  "/api/department/requests/{id}/accept": {
    post: operation(HEAD, "Accept. A student is enrolled in every subject of the semester", { id: true, body: department.accept, fails: headFails }),
  },
  "/api/department/requests/{id}/decline": {
    post: operation(HEAD, "Decline a request", { id: true, fails: [401, 403, 404, 409] }),
  },
  "/api/department/enroll": {
    post: operation(HEAD, "Enroll students in one subject outside their semester", { body: department.enroll, fails: headFails }),
  },
  "/api/department/export": { get: operation(HEAD, "Download everything the department keeps", { fails: [401, 403, 409, 429] }) },
  "/api/department/sample-data": {
    post: operation(HEAD, "Fill an empty department with sample data", { fails: [401, 403, 409] }),
  },
  "/api/department/clear": {
    post: operation(HEAD, "Delete every record of the department", { body: department.clear, fails: [400, 401, 403, 409] }),
  },
};

const classFails = [400, 401, 403, 404];
const photoPaths = (tag, name) => ({
  get: operation(tag, `The photo of a ${name}, as a JPEG`, { id: true, fails: [401, 403, 404] }),
  put: operation(tag, "Add or replace a photo", { id: true, body: classes.photo, fails: classFails }),
  delete: operation(tag, "Remove a photo", { id: true, fails: [401, 403, 404] }),
});

const classPaths = {
  "/api/register": {
    get: operation("Attendance", "One class register, with the classes before it", { query: classes.registerQuery, fails: classFails }),
    put: operation("Attendance", "Mark a whole class you teach", { body: classes.register, fails: classFails }),
  },
  "/api/marksheet": {
    get: operation("Results", "One subject's marks for every enrolled student", { query: classes.marksheetQuery, fails: classFails }),
    put: operation("Results", "Enter marks for a whole class you teach", { body: classes.marksheet, fails: classFails }),
  },
  "/api/analytics": {
    get: operation("Summaries", "Attendance and results, of the whole school, the department or your own classes", { query: classes.analytics, fails: [400, 401, 403] }),
  },
  "/api/options": { get: operation("Summaries", "Short lists for dropdowns", { fails: [401, 403] }) },
  "/api/students/{id}/photo": photoPaths("Students", "student"),
  "/api/teachers/{id}/photo": photoPaths("Teachers", "teacher"),
};

const teacherPaths = {
  "/api/teacher": {
    get: operation("Teacher portal", "The departments you teach in, and your request to join one", { fails: [401, 403] }),
  },
  "/api/teacher/photo/{id}": {
    get: operation("Teacher portal", "The photo in your own record, as a JPEG", { id: true, fails: [401, 403, 404] }),
  },
  "/api/teacher/departments": {
    get: operation("Teacher portal", "Departments you can ask to join", { fails: [401, 403] }),
  },
  "/api/teacher/request": {
    post: operation("Teacher portal", "Ask to join a department", { body: teacher.request, fails: [400, 401, 403, 404, 409, 429] }),
    delete: operation("Teacher portal", "Withdraw your request", { fails: [401, 403, 404] }),
  },
};

const studentPaths = {
  "/api/student": {
    get: operation("Student portal", "Your own classes, attendance and results", { fails: [401, 403] }),
  },
  "/api/student/photo/{id}": {
    get: operation("Student portal", "The photo in your own record, as a JPEG", { id: true, fails: [401, 403, 404] }),
  },
  "/api/student/programmes": {
    get: operation("Student portal", "Departments, courses and semesters you can ask to be enrolled in", { fails: [401, 403] }),
  },
  "/api/student/request": {
    get: operation("Student portal", "Your request, waiting or declined", { fails: [401, 403] }),
    post: operation("Student portal", "Ask to be enrolled in a semester", { body: student.request, fails: [400, 401, 403, 404, 409, 429] }),
    delete: operation("Student portal", "Withdraw your request", { fails: [401, 403, 404] }),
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
    get: operation("Admin", "Get an account, and where it studies or teaches", { id: true, fails: adminFails }),
    patch: operation("Admin", "Approve, disapprove, suspend, restore or change a role", {
      id: true,
      body: admin.update,
      fails: adminFails,
    }),
    delete: operation("Admin", "Delete an account. The records of a department stay", { id: true, fails: adminFails }),
  },
  "/api/admin/users/{id}/photo": {
    get: operation("Admin", "The picture of an account, as a JPEG", { id: true, fails: adminFails }),
  },
  "/api/admin/users/{id}/sign-out": {
    post: operation("Admin", "Sign an account out everywhere", { id: true, fails: adminFails }),
  },
  "/api/admin/departments": {
    get: operation("Admin", "Every department with its head and totals, and the teachers who could become one", { fails: [401, 403] }),
    post: operation("Admin", "Add a department, and choose a teacher as its head", { body: admin.createDepartment, fails: [400, 401, 403, 409] }),
  },
  "/api/admin/departments/{id}": {
    get: operation("Admin", "One department: its head, teachers, requests, and courses down to who teaches what", { id: true, fails: adminFails }),
    patch: operation("Admin", "Rename a department, or make another teacher its head", { id: true, body: admin.updateDepartment, fails: [...adminFails, 409] }),
    delete: operation("Admin", "Delete a department that keeps no records", { id: true, fails: [...adminFails, 409] }),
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
      "Records belong to a department. Its head looks after all of them, and a teacher reaches the subjects they were given. " +
      "Student accounts only see the records that hold their own confirmed email address. Admins look after accounts and departments. They can open every record, and change none.",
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
    ...departmentPaths,
    ...classPaths,
    ...teacherPaths,
    ...studentPaths,
    ...adminPaths,
    ...Object.fromEntries(Object.entries(resources).flatMap(resourcePaths)),
  },
};
