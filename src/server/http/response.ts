import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

export function jsonOk<T>(
  data: T,
  meta?: Record<string, unknown>,
  init?: ResponseInit
) {
  return NextResponse.json(
    {
      data,
      error: null,
      meta: { requestId: crypto.randomUUID(), ...meta },
    },
    init
  );
}

export function jsonError(error: unknown) {
  // Let Next.js internal signals (prerender interrupts, redirects, notFound)
  // propagate instead of being logged and turned into a 500.
  unstable_rethrow(error);

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        data: null,
        error: {
          code: error.code,
          message: error.message,
          details: error.details ?? undefined,
        },
        meta: { requestId: crypto.randomUUID() },
      },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        data: null,
        error: {
          code: "BAD_REQUEST",
          message: "Validasi gagal",
          details: error.issues,
        },
        meta: { requestId: crypto.randomUUID() },
      },
      { status: 400 }
    );
  }

  console.error("[api]", error instanceof Error ? error.message : error);
  return NextResponse.json(
    {
      data: null,
      error: {
        code: "INTERNAL",
        message: "Terjadi kesalahan internal",
      },
      meta: { requestId: crypto.randomUUID() },
    },
    { status: 500 }
  );
}

export function serializeBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, v) =>
      typeof v === "bigint" ? v.toString() : v
    )
  ) as T;
}
