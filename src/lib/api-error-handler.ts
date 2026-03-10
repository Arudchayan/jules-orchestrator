import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function withErrorHandler(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (...args: any[]) => Promise<NextResponse | Response> | NextResponse | Response
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (...args: any[]): Promise<NextResponse | Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      console.error("API Error caught by wrapper:", error);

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
          { status: 400 }
        );
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError ||
          error instanceof Prisma.PrismaClientUnknownRequestError ||
          error instanceof Prisma.PrismaClientRustPanicError ||
          error instanceof Prisma.PrismaClientInitializationError ||
          error instanceof Prisma.PrismaClientValidationError) {
        return NextResponse.json(
          {
            error: {
              code: "INTERNAL_SERVER_ERROR",
              message: "An internal server error occurred",
            },
          },
          { status: 500 }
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
          { status: 500 }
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
        { status: statusCode }
      );
    }
  };
}
