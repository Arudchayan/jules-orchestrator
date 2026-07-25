export type OperatorAuditAction =
  | "backup.export"
  | "backup.restore"
  | "integration.rotate_secret"
  | "workflow.disable"

export type OperatorAuditEvent = {
  type: "operator.audit"
  userId: string | null
  action: OperatorAuditAction
  entityType: string
  entityId: string
  payload: string
}

export function buildOperatorAuditEvent({
  userId,
  action,
  entityType,
  entityId,
  metadata = {},
}: {
  userId: string | null
  action: OperatorAuditAction
  entityType: string
  entityId: string
  metadata?: Record<string, unknown>
}): OperatorAuditEvent {
  return {
    type: "operator.audit",
    userId,
    action,
    entityType,
    entityId,
    payload: JSON.stringify({ action, entityType, entityId, metadata }),
  }
}
