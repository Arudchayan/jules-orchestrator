import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { PrismaClientInitializationError, PrismaClientKnownRequestError, PrismaClientRustPanicError, PrismaClientUnknownRequestError, PrismaClientValidationError } from "@prisma/client/runtime/library";
import { logger } from "@/lib/logger";

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function resolveRequestIdForLog(firstArg: unknown): string {
  if (!(firstArg instanceof NextRequest)) {
    return crypto.randomUUID();
  }
  const h = firstArg.headers;
  return (
    h.get("x-github-delivery")?.trim() ||
    h.get("x-request-id")?.trim() ||
    h.get("cf-ray")?.trim() ||
    h.get("x-vercel-id")?.trim() ||
    crypto.randomUUID()
  );
}

function isPrismaRequestError(error: unknown): boolean {
  return (
    error instanceof PrismaClientKnownRequestError ||
    error instanceof PrismaClientUnknownRequestError ||
    error instanceof PrismaClientRustPanicError ||
    error instanceof PrismaClientInitializationError ||
    error instanceof PrismaClientValidationError
  );
}

// eslint-disable-next-line complexity -- mirrors prior inline mapping; split further if this grows
function jsonFromCaughtApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request payload",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          details: (error as any).errors,
        },
      },
      { status: 400 },
    );
  }

  if (isPrismaRequestError(error)) {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An internal server error occurred",
        },
      },
      { status: 500 },
    );
  }

  const message = error instanceof Error ? error.message : "An unexpected error occurred";

  if (message.includes("prisma") || message.includes("db error") || message.includes("SQL")) {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An internal server error occurred",
        },
      },
      { status: 500 },
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const statusCode = (error as any)?.statusCode || (error as any)?.status || 500;

  return NextResponse.json(
    {
      error: {
        code: statusCode >= 500 ? "INTERNAL_SERVER_ERROR" : "BAD_REQUEST",
        message: statusCode >= 500 ? "An unexpected error occurred" : message,
      },
    },
    { status: statusCode },
  );
}

export function withErrorHandler(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (...args: any[]) => Promise<NextResponse | Response> | NextResponse | Response,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (...args: any[]): Promise<NextResponse | Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      const requestId = resolveRequestIdForLog(args[0]);
      const log = logger.child({ requestId });
      log.error({ err: error }, "API Error caught by wrapper:");
      return jsonFromCaughtApiError(error);
    }
  };
}
