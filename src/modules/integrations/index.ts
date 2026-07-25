export const INTEGRATIONS_MODULE = "integrations" as const;

export interface IntegrationSummary {
  id: string;
  type: string;
  name: string;
  isActive: boolean;
}
