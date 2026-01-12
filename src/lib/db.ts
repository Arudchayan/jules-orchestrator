// Database client singleton for Prisma
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Check for DATABASE_URL in production-like environments
if (process.env.NODE_ENV !== "test" && !process.env.DATABASE_URL) {
  // We log this as a warning because in some build environments (like Docker build)
  // the env might not be present but we still want to generate client.
  // However, at runtime, this will likely cause errors.
  console.warn("WARN: DATABASE_URL is not defined. Database connections will fail.");
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
