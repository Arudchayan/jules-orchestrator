"use client";

import { useEffect } from "react";

import { AUTOPILOT_POLL_INTERVAL_MS } from "./constants";

export function useAutopilotPolling(isActive: boolean, tick: () => void) {
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;

    const startPolling = () => {
      if (!isActive) return;
      if (document.visibilityState === "visible") {
        tick();
      }
      interval = setInterval(() => {
        if (document.visibilityState === "visible") {
          tick();
        }
      }, AUTOPILOT_POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (interval) clearInterval(interval);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && isActive) {
        tick();
      }
    };

    if (isActive) {
      startPolling();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isActive, tick]);
}
