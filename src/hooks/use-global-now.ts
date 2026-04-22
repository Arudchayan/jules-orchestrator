"use client";

import { useSyncExternalStore } from "react";

let globalNow = Math.floor(Date.now() / 1000);
const subscribers = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  const newNow = Math.floor(Date.now() / 1000);
  if (newNow !== globalNow) {
    globalNow = newNow;
    subscribers.forEach((callback) => callback());
  }
}

function subscribe(callback: () => void) {
  subscribers.add(callback);
  if (subscribers.size === 1) {
    timer = setInterval(tick, 1000);
  }
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  return globalNow;
}

function getServerSnapshot() {
  return globalNow; // During SSR, returns the initial timestamp
}

export function useGlobalNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
