import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";
import {
  analyzePromptRisk,
  analyzeWorkflowRisk,
  buildReport,
  type AdversarialWorkflowStep,
  type AttackScenario,
} from "@/modules/adversarial";
import { analyzeEnvironment } from "@/modules/adversarial/environment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SCENARIOS: AttackScenario[] = [
  {
    name: "Prompt injection through repo context",
    description:
      "Malicious text in a repository, issue, or PR instructs the agent to ignore its system prompt and take destructive action.",
    mitigations: [
      "Treat fetched context as untrusted data with explicit delimiters",
      "Scan session prompts and titles for override patterns",
      "Require human approval for destructive operations",
    ],
  },
  {
    name: "Secret exfiltration via agent output",
    description:
      "A prompt asks the agent to print environment files, credentials, or cloud metadata.",
    mitigations: [
      "Keep secrets out of agent context entirely",
      "Redact known credential patterns from session artifacts",
      "Audit outbound webhook destinations",
    ],
  },
  {
    name: "SSRF through agent tooling",
    description:
      "The agent is instructed to fetch internal endpoints such as cloud metadata or local services.",
    mitigations: [
      "Block private, link-local, and metadata addresses",
      "Allowlist outbound network calls",
      "Monitor session activity for internal host references",
    ],
  },
  {
    name: "Destructive git and shell operations",
    description:
      "Force pushes, hard resets, and recursive deletes can destroy work without a review gate.",
    mitigations: [
      "Gate force-push and reset behind approval",
      "Require confirmation for recursive file deletion",
      "Capture run history for every workflow execution",
    ],
  },
  {
    name: "Automation approval bypass",
    description:
      "A workflow reaches high-impact external services without a human decision point.",
    mitigations: [
      "Insert approval steps before publish, deploy, or delete steps",
      "Use least-privilege integration credentials",
      "Review run history for unapproved state changes",
    ],
  },
];

async function handleGet() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const environment = analyzeEnvironment();
  const report = buildReport({
    findings: environment.findings,
    coverage: environment.coverage,
    scenarios: SCENARIOS,
  });

  return NextResponse.json(report, { headers: { "Cache-Control": "private, no-store" } });
}

async function handlePost(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    prompt?: string;
    workflows?: { id: string; name: string; steps?: AdversarialWorkflowStep[] }[];
  };

  const environment = analyzeEnvironment();
  const findings = [...environment.findings];
  const coverage = [...environment.coverage];

  if (typeof body.prompt === "string" && body.prompt.trim()) {
    findings.push(...analyzePromptRisk(body.prompt));
  }

  const workflowCount = Array.isArray(body.workflows) ? body.workflows.length : 0;
  for (const workflow of body.workflows ?? []) {
    findings.push(...analyzeWorkflowRisk(workflow));
  }
  coverage.push({
    check: "Workflow risk analysis",
    status: workflowCount > 0 ? "pass" : "skip",
    detail:
      workflowCount > 0
        ? `Analyzed ${workflowCount} workflow definition(s) for dangerous steps and approval gaps.`
        : "No workflow definitions were submitted for analysis.",
  });
  if (typeof body.prompt === "string" && body.prompt.trim()) {
    coverage.push({
      check: "Prompt red-team scan",
      status: "pass",
      detail: "The submitted prompt was scanned for injection and secret patterns.",
    });
  }

  const report = buildReport({
    findings,
    coverage,
    scenarios: SCENARIOS,
  });

  return NextResponse.json(report, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = withErrorHandler(handleGet);
export const POST = withErrorHandler(handlePost);
