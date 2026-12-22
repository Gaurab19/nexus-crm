export type FieldErrors = Record<string, string[] | undefined>;

/** A failure we expect and can explain to the client. Anything else is a bug and becomes a 500. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthenticatedError extends AppError {
  constructor() {
    super(401, "unauthenticated", "Sign in to continue.");
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super(403, "forbidden", "Your role doesn't allow this action.");
  }
}

export class NotFoundError extends AppError {
  constructor() {
    super(404, "not_found", "Not found.");
  }
}

export class ConflictError extends AppError {
  constructor(message: string, fieldErrors?: FieldErrors) {
    super(409, "conflict", message, fieldErrors);
  }
}

export class ValidationError extends AppError {
  constructor(fieldErrors: FieldErrors) {
    super(422, "validation_failed", "Check the highlighted fields.", fieldErrors);
  }
}
