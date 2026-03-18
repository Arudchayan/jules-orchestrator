import pino from "pino";
import { redactSecrets } from "@/lib/integrations/utils";

// Custom serializer to redact secrets from objects
export const redactSerializer = (obj: unknown): unknown => {
  if (typeof obj === "string") {
    return redactSecrets(obj);
  }

  if (obj instanceof Error) {
    const redactedError = new Error(redactSecrets(obj.message));
    redactedError.name = obj.name;
    redactedError.stack = obj.stack ? redactSecrets(obj.stack) : undefined;

    // Copy other properties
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

  if (Array.isArray(obj)) {
    return obj.map((item) => redactSerializer(item));
  }

  if (obj !== null && typeof obj === "object") {
    const redactedObj: Record<string, unknown> = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        redactedObj[key] = redactSerializer((obj as Record<string, unknown>)[key]);
      }
    }
    return redactedObj;
  }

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

// Use pino-pretty for development environments
if (process.env.NODE_ENV !== "production") { // eslint-disable-line no-restricted-properties
  pinoOptions.transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  };
}

export const logger = pino(pinoOptions);

// Export a mockable wrapper for easier testing if needed
export default logger;
