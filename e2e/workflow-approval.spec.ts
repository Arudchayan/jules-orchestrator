import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

type WorkflowResponse = {
  workflow?: { id: string; name: string };
  error?: string;
};

type RunResponse = {
  run?: { id: string; status: string; workflowId: string };
  error?: string;
};

async function ensureE2EOperator() {
  const prisma = new PrismaClient();
  try {
    await prisma.user.upsert({
      where: { email: "e2e@jules.local" },
      update: { name: "Local Operator" },
      create: { email: "e2e@jules.local", name: "Local Operator" },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function createGatedWorkflow(request: APIRequestContext, name: string) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const gateId = `gate-${suffix}`;
  const followUpId = `follow-up-${suffix}`;
  const response = await request.post("/api/automation/workflows", {
    data: {
      name,
      description: "E2E approval gate receipt",
      isActive: true,
      steps: [
        {
          id: gateId,
          type: "approval",
          name: "Operator approval",
          config: { message: "Continue to the follow-up step?" },
          nextStepId: followUpId,
        },
        {
          id: followUpId,
          type: "notify",
          name: "Follow-up notify",
          config: { message: "Approval gate cleared", channel: "slack" },
        },
      ],
    },
  });
  const body = (await response.json()) as WorkflowResponse;
  expect(response.status(), body.error ?? "create workflow").toBe(201);
  expect(body.workflow?.id).toBeTruthy();
  return body.workflow!;
}

async function startRun(request: APIRequestContext, workflowId: string) {
  const response = await request.post(`/api/automation/workflows/${workflowId}/runs`, {
    data: { trigger: "manual", payload: { source: "e2e-approval" } },
  });
  const body = (await response.json()) as RunResponse;
  expect([200, 202]).toContain(response.status());
  expect(body.run?.id).toBeTruthy();
  return body.run!;
}

async function waitForRunStatus(
  request: APIRequestContext,
  workflowId: string,
  runId: string,
  expected: string,
  timeoutMs = 15_000,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const response = await request.get(`/api/automation/workflows/${workflowId}/runs`);
    const body = (await response.json()) as { runs?: Array<{ id: string; status: string }> };
    const run = body.runs?.find((item) => item.id === runId);
    if (run?.status === expected) return run;
    if (run && ["failed", "cancelled", "completed"].includes(run.status) && run.status !== expected) {
      throw new Error(`Run ${runId} reached terminal status ${run.status} before ${expected}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for run ${runId} to become ${expected}`);
}

async function openRunDetail(page: Page, runId: string) {
  await page.goto(`/automation/runs/${runId}`, { waitUntil: "domcontentloaded" });
}

async function decideAndWait(
  page: Page,
  request: APIRequestContext,
  workflowId: string,
  runId: string,
  decision: "approve" | "reject",
  expectedStatus: "completed" | "failed",
) {
  const buttonName = decision === "approve" ? "Approve & continue" : "Reject";
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes(`/runs/${runId}/approve`) &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: buttonName }).click();
  const response = await responsePromise;
  expect(response.ok(), `approve API ${response.status()}`).toBeTruthy();

  await waitForRunStatus(request, workflowId, runId, expectedStatus, 20_000);
  await page.goto(`/automation/runs/${runId}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByText(expectedStatus, { exact: true }).first()).toBeVisible({
    timeout: 10_000,
  });
}

test.describe("Durable workflow approval gate", () => {
  test.beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      process.env.DATABASE_URL = "postgresql://jules:jules@127.0.0.1:5432/jules";
      process.env.DIRECT_URL = process.env.DATABASE_URL;
    }
    await ensureE2EOperator();
  });

  test("pauses on approval, then Approve & continue runs the next step", async ({ page, request }) => {
    const workflow = await createGatedWorkflow(request, `E2E Approve ${Date.now()}`);
    const run = await startRun(request, workflow.id);
    await waitForRunStatus(request, workflow.id, run.id, "paused");

    await openRunDetail(page, run.id);
    await expect(page.getByText("paused", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Waiting for approval: Continue to the follow-up step?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve & continue" })).toBeVisible();

    await decideAndWait(page, request, workflow.id, run.id, "approve", "completed");
    await expect(page.getByText("Follow-up notify")).toBeVisible();
    await expect(page.getByText("success", { exact: true }).first()).toBeVisible();
  });

  test("Reject stops the chain without running the next step", async ({ page, request }) => {
    const workflow = await createGatedWorkflow(request, `E2E Reject ${Date.now()}`);
    const run = await startRun(request, workflow.id);
    await waitForRunStatus(request, workflow.id, run.id, "paused");

    await openRunDetail(page, run.id);
    await expect(page.getByRole("button", { name: "Reject" })).toBeVisible();
    await decideAndWait(page, request, workflow.id, run.id, "reject", "failed");
    await expect(page.getByText("Follow-up notify")).toHaveCount(0);
  });
});
