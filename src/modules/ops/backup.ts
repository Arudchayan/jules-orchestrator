import { encryptConfig, sanitizeConfig } from "@/lib/security"
import { parseJsonObject, serializeWorkflow, type WorkflowRow } from "@/modules/automation/api-helpers"

export type BackupIntegrationRow = {
  id: string
  type: string
  name: string
  config: string
  isActive: boolean
  lastSyncAt: Date | null
  createdAt: Date
  updatedAt: Date
  userId: string | null
  teamId: string | null
}

export type BackupPayload = {
  version: 1
  exportedAt: string
  workflows: ReturnType<typeof serializeWorkflow>[]
  integrations: Array<{
    id: string
    type: string
    name: string
    config: unknown
    isActive: boolean
    lastSyncAt: string | null
    createdAt: string
    updatedAt: string
    userId: string | null
    teamId: string | null
  }>
}

export function buildBackupPayload({
  workflows,
  integrations,
  exportedAt = new Date(),
}: {
  workflows: WorkflowRow[]
  integrations: BackupIntegrationRow[]
  exportedAt?: Date
}): BackupPayload {
  return {
    version: 1,
    exportedAt: exportedAt.toISOString(),
    workflows: workflows.map(serializeWorkflow),
    integrations: integrations.map((integration) => ({
      id: integration.id,
      type: integration.type,
      name: integration.name,
      config: sanitizeConfig(parseJsonObject(integration.config)),
      isActive: integration.isActive,
      lastSyncAt: integration.lastSyncAt?.toISOString() ?? null,
      createdAt: integration.createdAt.toISOString(),
      updatedAt: integration.updatedAt.toISOString(),
      userId: integration.userId,
      teamId: integration.teamId,
    })),
  }
}

export function configForRestore(config: unknown): string {
  if (typeof config !== "object" || config === null || Array.isArray(config)) return encryptConfig({})
  return encryptConfig(config)
}
