/** An error whose message is safe to show to the person using the API. */
export class AppError extends Error {
  constructor(status, code, message, errors) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const notFound = (label) => new AppError(404, "NOT_FOUND", `${label} not found.`);

export const conflict = (message, errors) => new AppError(409, "CONFLICT", message, errors);

export const unauthorized = (message = "Sign in to continue.") =>
  new AppError(401, "UNAUTHORIZED", message);

export const forbidden = (message = "You don't have access to this.") =>
  new AppError(403, "FORBIDDEN", message);

export const tooMany = (seconds) => {
  const minutes = Math.ceil(seconds / 60);
  const error = new AppError(
    429,
    "TOO_MANY_REQUESTS",
    `Too many attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`
  );
  error.retryAfter = seconds;
  return error;
};

/** `errors` is a list of { field, message } so a form can show each one in place. */
export const invalid = (errors) =>
  new AppError(400, "VALIDATION_ERROR", errors[0]?.message ?? "Some fields are not valid.", errors);
