export const TELEMETRY_MODULE = "telemetry" as const;

export type TelemetrySnapshotMetric = string | number | boolean | null;

export interface TelemetrySnapshot {
  id: string;
  capturedAt: string;
  metrics: Record<string, TelemetrySnapshotMetric>;
}
