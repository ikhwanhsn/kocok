export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    status: number,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function badRequest(message: string, details?: unknown) {
  return new AppError("BAD_REQUEST", message, 400, details);
}

export function unauthorized(message = "Tidak terautentikasi") {
  return new AppError("UNAUTHORIZED", message, 401);
}

export function forbidden(message = "Tidak diizinkan") {
  return new AppError("FORBIDDEN", message, 403);
}

export function notFound(message = "Tidak ditemukan") {
  return new AppError("NOT_FOUND", message, 404);
}

export function conflict(message: string) {
  return new AppError("CONFLICT", message, 409);
}

export function rateLimited(message = "Terlalu banyak permintaan") {
  return new AppError("RATE_LIMITED", message, 429);
}

export function unavailable(message: string) {
  return new AppError("SERVICE_UNAVAILABLE", message, 503);
}
