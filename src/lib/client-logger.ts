/** Lightweight client logger — avoids pulling pino into browser bundles. */

type LogFn = (obj: unknown, msg?: string) => void;

function bind(level: "debug" | "info" | "warn" | "error"): LogFn {
  return (obj: unknown, msg?: string) => {
    const fn = console[level] ?? console.log;
    if (typeof obj === "string" && msg === undefined) {
      fn(obj);
      return;
    }
    if (msg !== undefined) {
      fn(msg, obj);
      return;
    }
    fn(obj);
  };
}

export const logger = {
  debug: bind("debug"),
  info: bind("info"),
  warn: bind("warn"),
  error: bind("error"),
};

export default logger;
