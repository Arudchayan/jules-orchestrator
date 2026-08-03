type ApprovalStepInput = {
  appUrl?: string
  workflowRunId: string
  sessionId?: string | null
  message?: string
}

export function buildApprovalInboxLink({
  appUrl,
  workflowRunId,
  sessionId,
}: ApprovalStepInput): string {
  const base = appUrl?.replace(/\/$/, "") || ""
  const params = new URLSearchParams({
    approvalRun: workflowRunId,
  })
  if (sessionId) params.set("session", sessionId)
  return `${base}/inbox?${params.toString()}`
}

export async function notifySlackApprovalNeeded({
  webhookUrl,
  link,
  message,
}: {
  webhookUrl?: string | null
  link: string
  message?: string
}): Promise<boolean> {
  if (!webhookUrl) return false

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: `${message?.trim() || "Workflow approval needed"}: ${link}`,
    }),
  })
  return response.ok
}
