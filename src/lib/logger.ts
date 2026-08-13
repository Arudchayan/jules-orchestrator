import pino from "pino";
import { redactSecrets } from "@/lib/integrations/utils";

function redactError(obj: Error): Error {
  const redactedError = new Error(redactSecrets(obj.message));
  redactedError.name = obj.name;
  redactedError.stack = obj.stack ? redactSecrets(obj.stack) : undefined;
  for (const key in obj) {
    if (key !== "message" && key !== "name" && key !== "stack") {
      const errorKey = key as keyof Error;
      if (errorKey in redactedError) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (redactedError as any)[key] = redactSerializer((obj as unknown as Record<string, unknown>)[key]);
    }
  }
  return redactedError;
}

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      result[key] = redactSerializer(obj[key]);
    }
  }
  return result;
}

// Custom serializer to redact secrets from objects
const redactSerializer = (obj: unknown): unknown => {
  if (typeof obj === "string") return redactSecrets(obj);
  if (obj instanceof Error) return redactError(obj);
  if (Array.isArray(obj)) return obj.map((item) => redactSerializer(item));
  if (obj !== null && typeof obj === "object") return redactObject(obj as Record<string, unknown>);
  return obj;
};

export const logFormatter = (obj: Record<string, unknown>) => {
  // Apply redaction to all properties in the log object
  const redactedObj: Record<string, unknown> = {};
  for (const key in obj) {
    if (key === "msg" && typeof obj[key] === "string") {
      redactedObj[key] = redactSecrets(obj[key]);
    } else {
      redactedObj[key] = redactSerializer(obj[key]);
    }
  }
  return redactedObj;
};

// Pino configuration options
const pinoOptions: pino.LoggerOptions = {
  level: "info", // Default to info to avoid env dependency in basic setup
  serializers: {
    err: pino.stdSerializers.err,
    error: pino.stdSerializers.err,
  },
  formatters: {
    log: logFormatter,
  },
};

// No transport is configured here on purpose. pino's worker transport
// (including pino-pretty) resolves thread-stream workers through Node module
// paths that Turbopack can misresolve in dev, crashing the whole dev worker.
// This module is also imported by client bundles, so it must not reference
// Node-only logging internals. Plain JSON output keeps both modes stable.
export const logger = pino(pinoOptions);
