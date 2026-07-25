export const INTEGRATIONS_MODULE = "integrations" as const;

export * from "./deep-link";
export * from "./handle-ingress";
export * from "./verify-github";
export * from "./verify-linear";
export * from "./verify-slack";

export interface IntegrationSummary {
  id: string;
  type: string;
  name: string;
  isActive: boolean;
}
