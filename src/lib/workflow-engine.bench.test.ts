import { describe, bench } from "vitest";
import { setTimeout as setTimeoutPromise } from "timers/promises";

describe("setTimeout benchmark", () => {
  bench("Promise with setTimeout", async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  bench("timers/promises setTimeout", async () => {
    await setTimeoutPromise(0);
  });
});
