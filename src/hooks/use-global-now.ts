import { useState, useEffect } from "react";

// Singleton ticker logic
let globalNow = Date.now();
const listeners = new Set<(now: number) => void>();

let intervalId: ReturnType<typeof setInterval> | null = null;

function startTicker() {
  if (intervalId === null && typeof window !== "undefined") {
    intervalId = setInterval(() => {
      globalNow = Date.now();
      for (const listener of listeners) {
        listener(globalNow);
      }
    }, 60000); // 1 minute
  }
}

function stopTicker() {
  if (listeners.size === 0 && intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

export function useGlobalNow() {
  const [now, setNow] = useState(globalNow);

  useEffect(() => {
    listeners.add(setNow);
    startTicker();

    return () => {
      listeners.delete(setNow);
      stopTicker();
    };
  }, []);

  return now;
}
