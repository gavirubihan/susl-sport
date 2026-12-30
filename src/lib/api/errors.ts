export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    public extra?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const Errors = {
  validation: (fields: Record<string, string>) =>
    new ApiError(400, "VALIDATION_ERROR", "Invalid input", fields),
  unauthenticated: () => new ApiError(401, "UNAUTHENTICATED", "Sign in required"),
  forbidden: (message = "You are not allowed to do this") =>
    new ApiError(403, "FORBIDDEN", message),
  notFound: (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found`),
  conflict: (code: string, message: string) => new ApiError(409, code, message),
  tooMany: (code = "RATE_LIMITED", retryAfterSec?: number) =>
    new ApiError(
      429,
      code,
      "Too many attempts",
      undefined,
      retryAfterSec !== undefined ? { retryAfterSec } : undefined
    ),
  emailSendFailed: (message = "Failed to send email") =>
    new ApiError(502, "EMAIL_SEND_FAILED", message),
  internal: (message = "Something went wrong") => new ApiError(500, "INTERNAL", message),
};
