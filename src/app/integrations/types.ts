export interface Integration {
  id: string
  type: string
  name: string
  config: Record<string, unknown>
  isActive: boolean
  lastSyncAt: string | null
  createdAt: string
  _count: { events: number }
}

export type FormValue = string | string[]

export interface IntegrationFieldConfig {
  key: string
  label: string
  type: string
  required?: boolean
}

export interface IntegrationTypeDefinition {
  type: string
  name: string
  description: string
  category: string
  webhookUrl?: string
  fields: IntegrationFieldConfig[]
}

export interface SecretScopeOption {
  value: string
  label: string
  description: string
}
