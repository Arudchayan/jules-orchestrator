export const OPENAPI_PACK = {
  openapi: "3.1.0",
  info: {
    title: "Jules Fleet Command Center Module Contracts",
    version: "0.1.0",
  },
  paths: {
    "/api/inbox/cards": {
      get: {
        operationId: "listInboxCards",
        tags: ["inbox"],
        summary: "List projected inbox cards from the snapshot store.",
      },
    },
    "/api/inbox/claim": {
      post: {
        operationId: "claimInboxSession",
        tags: ["inbox"],
        summary: "Record an operator claim for an inbox session.",
      },
    },
    "/api/automation/workflows": {
      get: {
        operationId: "listAutomationWorkflows",
        tags: ["automation"],
      },
      post: {
        operationId: "createAutomationWorkflow",
        tags: ["automation"],
      },
    },
    "/api/automation/workflows/{id}": {
      get: {
        operationId: "getAutomationWorkflow",
        tags: ["automation"],
      },
      patch: {
        operationId: "updateAutomationWorkflow",
        tags: ["automation"],
      },
      delete: {
        operationId: "deleteAutomationWorkflow",
        tags: ["automation"],
      },
    },
    "/api/automation/workflows/{id}/runs": {
      get: {
        operationId: "listAutomationWorkflowRuns",
        tags: ["automation"],
      },
      post: {
        operationId: "createAutomationWorkflowRun",
        tags: ["automation"],
      },
    },
    "/api/automation/workflows/{id}/runs/{runId}/cancel": {
      post: {
        operationId: "cancelAutomationWorkflowRun",
        tags: ["automation"],
      },
    },
    "/api/automation/workflows/{id}/dry-run": {
      post: {
        operationId: "dryRunAutomationWorkflow",
        tags: ["automation"],
      },
    },
    "/api/webhooks/slack": {
      post: {
        operationId: "ingestSlackWebhook",
        tags: ["webhooks"],
      },
    },
    "/api/webhooks/github": {
      post: {
        operationId: "ingestGithubWebhook",
        tags: ["webhooks"],
      },
    },
    "/api/webhooks/linear": {
      post: {
        operationId: "ingestLinearWebhook",
        tags: ["webhooks"],
      },
    },
  },
} as const;

export type OpenApiPackContract = typeof OPENAPI_PACK;
