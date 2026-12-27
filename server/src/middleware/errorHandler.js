import { AppError } from "../lib/errors.js";

const fieldLabels = {
  registrationNumber: "roll number",
  employeeId: "employee ID",
};

/**
 * "Course_departmentId_code_key" → ["code"], following the names Prisma gives its
 * indexes. The department is left out because nobody types it into a form.
 */
const uniqueFields = ({ meta }) => {
  const index = meta?.driverAdapterError?.cause?.constraint?.index ?? "";
  return index
    .replace(`${meta?.modelName}_`, "")
    .replace(/_key$/, "")
    .split("_")
    .filter((field) => field && field !== "departmentId");
};

const fromPrisma = (error, req) => {
  switch (error.code) {
    case "P2002": {
      const fields = uniqueFields(error);
      const single = fields.length === 1 ? fields[0] : null;
      const message = single
        ? `That ${fieldLabels[single] ?? single} is already in use.`
        : "This record already exists.";

      return new AppError(
        409,
        "CONFLICT",
        message,
        single ? [{ field: single, message }] : undefined
      );
    }
    case "P2003":
      return req.method === "DELETE"
        ? new AppError(
            409,
            "IN_USE",
            "Other records still depend on this one. Remove or move them first."
          )
        : new AppError(400, "INVALID_REFERENCE", "A linked record does not exist.");
    case "P2025":
      return new AppError(404, "NOT_FOUND", "Record not found.");
    case "P2000":
      return new AppError(400, "VALIDATION_ERROR", "One of the values is too long.");
    default:
      return null;
  }
};

const fromHttp = (error) => {
  if (error.type === "entity.parse.failed") {
    return new AppError(400, "INVALID_JSON", "The request body is not valid JSON.");
  }
  if (error.type === "entity.too.large") {
    return new AppError(413, "TOO_LARGE", "The request body is too large.");
  }

  const status = error.status ?? error.statusCode;

  return status >= 400 && status < 500
    ? new AppError(status, "BAD_REQUEST", "The request could not be understood.")
    : null;
};

export const routeNotFound = (req, res, next) =>
  next(new AppError(404, "ROUTE_NOT_FOUND", "Route not found."));

// Express recognises error handlers by their four arguments.
export const errorHandler = (error, req, res, next) => {
  const known =
    error instanceof AppError ? error : (fromPrisma(error, req) ?? fromHttp(error));

  if (!known) console.error(`${req.method} ${req.path}`, error);

  const { status, code, message, errors } =
    known ?? new AppError(500, "INTERNAL_ERROR", "Something went wrong on our side. Try again.");

  if (known?.retryAfter) res.set("Retry-After", String(known.retryAfter));
  res.status(status).json({ success: false, code, message, ...(errors && { errors }) });
};
