"use client";

import dynamic from "next/dynamic";
import type { SessionsOverTimePoint } from "./dashboard-charts-client";

// Re-export types used by consumers
export type { SessionsOverTimePoint };

// Dynamic imports for the charts to ensure Recharts (heavy library) is lazy-loaded
// and bundled in a separate chunk, rather than being part of the main bundle.
// This wrapper approach prevents multiple internal dynamic imports which can cause waterfalls.
export const SessionsOverTimeChart = dynamic(
  () => import("./dashboard-charts-client").then((mod) => mod.SessionsOverTimeChart),
  { ssr: false }
);

export const SessionStatusChart = dynamic(
  () => import("./dashboard-charts-client").then((mod) => mod.SessionStatusChart),
  { ssr: false }
);
