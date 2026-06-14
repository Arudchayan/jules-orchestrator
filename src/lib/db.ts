// Database client singleton for Prisma
import { PrismaClient } from "@prisma/client";
import { env } from "@/env";
import { logger } from "@/lib/logger";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Check for DATABASE_URL in production-like environments
if (env.NODE_ENV !== "test" && !env.DATABASE_URL) {
  // We log this as a warning because in some build environments (like Docker build)
  // the env might not be present but we still want to generate client.
  // However, at runtime, this will likely cause errors.
  logger.warn("DATABASE_URL is not defined. Database connections will fail.");
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
