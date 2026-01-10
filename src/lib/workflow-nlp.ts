// Natural Language Workflow Builder
// Converts natural language descriptions into workflow definitions

import type { Workflow, WorkflowStep, StepConfig } from "./workflow-engine";

// Patterns for parsing natural language
const TRIGGER_PATTERNS = [
  { pattern: /when\s+(?:a\s+)?(?:vercel|deployment)\s+(?:build\s+)?fails?/i, trigger: "vercel_failure" },
  { pattern: /when\s+(?:a\s+)?(?:github\s+actions?|ci)\s+fails?/i, trigger: "ci_failure" },
  { pattern: /when\s+(?:a\s+)?(?:sentry|error)\s+(?:is\s+)?(?:detected|occurs?)/i, trigger: "error_detected" },
  { pattern: /when\s+(?:an?\s+)?issue\s+(?:is\s+)?(?:created|opened)/i, trigger: "issue_created" },
  { pattern: /when\s+(?:a\s+)?(?:vulnerability|security\s+alert)\s+(?:is\s+)?(?:detected|found)/i, trigger: "vulnerability" },
  { pattern: /every\s+(\d+)\s+(minute|hour|day|week)s?/i, trigger: "schedule" },
  { pattern: /daily\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i, trigger: "daily" },
  { pattern: /weekly\s+on\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i, trigger: "weekly" },
];

const ACTION_PATTERNS = [
  { pattern: /create\s+(?:a\s+)?(?:jules\s+)?session/i, action: "session" },
  { pattern: /fix\s+(?:the\s+)?(?:error|bug|issue|problem)/i, action: "session" },
  { pattern: /notify\s+(?:me\s+)?(?:on\s+)?(slack|discord|email|teams)/i, action: "notification" },
  { pattern: /send\s+(?:a\s+)?(?:notification|message|alert)/i, action: "notification" },
  { pattern: /wait\s+(?:for\s+)?(\d+)\s*(second|minute|hour)s?/i, action: "delay" },
  { pattern: /require\s+(?:my\s+)?approval/i, action: "approval" },
  { pattern: /approve\s+(?:the\s+)?plan/i, action: "approval" },
  { pattern: /(?:also\s+)?(?:run|execute)\s+(.+?)\s+(?:in\s+)?parallel/i, action: "parallel" },
  { pattern: /if\s+(?:the\s+)?session\s+(?:is\s+)?(?:completed|succeeds?)/i, action: "condition_success" },
  { pattern: /if\s+(?:the\s+)?session\s+fails?/i, action: "condition_failure" },
  { pattern: /retry\s+(\d+)\s+times?/i, action: "retry" },
];

const CHANNEL_PATTERNS = [
  { pattern: /slack/i, channel: "slack" },
  { pattern: /discord/i, channel: "discord" },
  { pattern: /email/i, channel: "email" },
  { pattern: /teams/i, channel: "teams" },
];

// Parse natural language into workflow structure
export function parseNaturalLanguage(description: string): {
  trigger?: { type: string; config: Record<string, unknown> };
  steps: Array<{
    type: WorkflowStep["type"];
    name?: string;
    config: Partial<StepConfig>;
    conditions?: { onSuccess?: boolean; onFailure?: boolean };
  }>;
  errors: string[];
} {
  const result: ReturnType<typeof parseNaturalLanguage> = {
    steps: [],
    errors: [],
  };

  // Normalize the description
  const normalized = description.toLowerCase().trim();

  // Extract trigger
  for (const { pattern, trigger } of TRIGGER_PATTERNS) {
    const match = normalized.match(pattern);
    if (match) {
      result.trigger = {
        type: trigger,
        config: extractTriggerConfig(trigger, match),
      };
      break;
    }
  }

  // Split into sentences/clauses
  const clauses = description
    .split(/[,.;]|\band\b|\bthen\b/i)
    .map((s) => s.trim())
    .filter(Boolean);

  let currentCondition: { onSuccess?: boolean; onFailure?: boolean } | undefined;

  for (const clause of clauses) {
    // Check for condition modifiers
    if (/if\s+(?:the\s+)?session\s+(?:is\s+)?(?:completed|succeeds?)/i.test(clause)) {
      currentCondition = { onSuccess: true };
      continue;
    }
    if (/if\s+(?:the\s+)?session\s+fails?/i.test(clause)) {
      currentCondition = { onFailure: true };
      continue;
    }

    // Parse action
    for (const { pattern, action } of ACTION_PATTERNS) {
      const match = clause.match(pattern);
      if (match) {
        const step = buildStep(action, clause, match);
        if (step) {
          if (currentCondition) {
            step.conditions = currentCondition;
            currentCondition = undefined;
          }
          result.steps.push(step);
        }
        break;
      }
    }
  }

  // Validate
  if (result.steps.length === 0) {
    result.errors.push(
      "Could not parse any actions from the description. Try using phrases like 'create a session', 'notify on Slack', or 'wait 30 seconds'."
    );
  }

  return result;
}

function extractTriggerConfig(
  trigger: string,
  match: RegExpMatchArray
): Record<string, unknown> {
  switch (trigger) {
    case "schedule":
      const amount = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();
      return { schedule: `${amount} ${unit}`, cron: buildCron(amount, unit) };

    case "daily":
      let hour = parseInt(match[1], 10);
      const minutes = match[2] ? parseInt(match[2], 10) : 0;
      const period = match[3]?.toLowerCase();
      if (period === "pm" && hour < 12) hour += 12;
      if (period === "am" && hour === 12) hour = 0;
      return { schedule: "daily", cron: `${minutes} ${hour} * * *` };

    case "weekly":
      const dayMap: Record<string, number> = {
        sunday: 0,
        monday: 1,
        tuesday: 2,
        wednesday: 3,
        thursday: 4,
        friday: 5,
        saturday: 6,
      };
      const day = dayMap[match[1].toLowerCase()] ?? 1;
      return { schedule: "weekly", cron: `0 9 * * ${day}` };

    default:
      return { type: trigger };
  }
}

function buildCron(amount: number, unit: string): string {
  switch (unit) {
    case "minute":
      return `*/${amount} * * * *`;
    case "hour":
      return `0 */${amount} * * *`;
    case "day":
      return `0 9 */${amount} * *`;
    case "week":
      return `0 9 * * 1`; // Every Monday at 9am
    default:
      return "0 * * * *";
  }
}

function buildStep(
  action: string,
  clause: string,
  match: RegExpMatchArray
): ReturnType<typeof parseNaturalLanguage>["steps"][number] | null {
  switch (action) {
    case "session":
      return {
        type: "session",
        name: "Fix Issue",
        config: {
          prompt: extractPrompt(clause),
          requirePlanApproval: !clause.includes("auto"),
        },
      };

    case "notification":
      const channels = extractChannels(clause);
      return {
        type: "notification",
        name: "Send Notification",
        config: {
          message: extractMessage(clause) || "Workflow notification",
          channels: channels.length > 0 ? channels : ["slack"],
        },
      };

    case "delay":
      const delayAmount = parseInt(match[1], 10);
      const delayUnit = match[2].toLowerCase();
      const seconds =
        delayUnit === "minute" ? delayAmount * 60 : delayUnit === "hour" ? delayAmount * 3600 : delayAmount;
      return {
        type: "delay",
        name: `Wait ${delayAmount} ${delayUnit}s`,
        config: {
          delay: seconds,
        },
      };

    case "approval":
      return {
        type: "approval",
        name: "Require Approval",
        config: {
          message: "Please review and approve this workflow step",
          timeoutMinutes: 60,
        },
      };

    case "retry":
      const retryCount = parseInt(match[1], 10);
      return {
        type: "retry" as const,
        name: `Retry ${retryCount} times`,
        config: {
          maxRetries: retryCount,
          backoffMs: 5000,
        },
      };

    default:
      return null;
  }
}

function extractChannels(clause: string): ("slack" | "discord" | "email" | "teams")[] {
  const channels: ("slack" | "discord" | "email" | "teams")[] = [];
  for (const { pattern, channel } of CHANNEL_PATTERNS) {
    if (pattern.test(clause)) {
      channels.push(channel as "slack" | "discord" | "email" | "teams");
    }
  }
  return channels;
}

function extractPrompt(clause: string): string {
  // Try to extract what to fix
  const fixMatch = clause.match(/fix\s+(?:the\s+)?(.+?)(?:\s+(?:and|then|,|$))/i);
  if (fixMatch) {
    return `Fix the following issue: ${fixMatch[1]}`;
  }

  // Default prompts based on context
  if (clause.includes("error") || clause.includes("bug")) {
    return "Analyze the error and implement a fix";
  }
  if (clause.includes("test")) {
    return "Add missing tests and fix any failing tests";
  }
  if (clause.includes("deploy") || clause.includes("build")) {
    return "Fix the build/deployment failure";
  }

  return "Create a fix for the reported issue";
}

function extractMessage(clause: string): string | undefined {
  const messageMatch = clause.match(/(?:with\s+)?(?:message|saying)\s*[:\-]?\s*["']?(.+?)["']?$/i);
  if (messageMatch) {
    return messageMatch[1];
  }
  return undefined;
}

// Convert parsed result to workflow
export function buildWorkflowFromNLP(
  name: string,
  parsed: ReturnType<typeof parseNaturalLanguage>
): Workflow {
  const steps: WorkflowStep[] = [];
  let stepOrder = 0;

  for (const parsedStep of parsed.steps) {
    const step: WorkflowStep = {
      id: `step-${++stepOrder}`,
      type: parsedStep.type as WorkflowStep["type"],
      name: parsedStep.name,
      config: parsedStep.config as StepConfig,
    };

    // Handle conditions
    if (parsedStep.conditions) {
      // Create a condition step before this one
      const conditionStep: WorkflowStep = {
        id: `step-${stepOrder}-condition`,
        type: "condition",
        name: parsedStep.conditions.onSuccess ? "If Successful" : "If Failed",
        config: {
          left: "$lastSessionState",
          operator: "equals",
          right: parsedStep.conditions.onSuccess ? "COMPLETED" : "FAILED",
        },
        conditionTrueStepId: step.id,
      };
      steps.push(conditionStep);
    }

    steps.push(step);
  }

  // Link steps sequentially
  for (let i = 0; i < steps.length - 1; i++) {
    if (!steps[i].nextStepId && !steps[i].conditionTrueStepId) {
      steps[i].nextStepId = steps[i + 1].id;
    }
  }

  return {
    id: `nlp-${Date.now()}`,
    name,
    steps,
  };
}

// Main function to create workflow from natural language
export function createWorkflowFromDescription(
  name: string,
  description: string
): {
  workflow: Workflow | null;
  trigger?: ReturnType<typeof parseNaturalLanguage>["trigger"];
  errors: string[];
  suggestions: string[];
} {
  const parsed = parseNaturalLanguage(description);

  if (parsed.errors.length > 0) {
    return {
      workflow: null,
      errors: parsed.errors,
      suggestions: [
        'Try: "When a Vercel build fails, create a session to fix the error and notify me on Slack"',
        'Try: "Every day at 9am, run a session to check for security updates"',
        'Try: "When a CI fails, fix the tests, wait for approval, then notify on Discord"',
      ],
    };
  }

  const workflow = buildWorkflowFromNLP(name, parsed);

  return {
    workflow,
    trigger: parsed.trigger,
    errors: [],
    suggestions: [],
  };
}

// Example workflows that can be created with NLP
export const NLP_EXAMPLES = [
  {
    description: "When a Vercel build fails, create a session to fix the error and notify me on Slack",
    result: {
      trigger: "vercel_failure",
      steps: ["session: Fix build error", "notification: Slack"],
    },
  },
  {
    description:
      "Every hour, check for security vulnerabilities. If found, create a fix and require my approval before merging",
    result: {
      trigger: "hourly schedule",
      steps: ["session: Security check", "approval", "notification"],
    },
  },
  {
    description: "When a GitHub Actions CI fails, fix the tests. If successful, notify on Discord. If it fails, notify on Slack",
    result: {
      trigger: "ci_failure",
      steps: ["session: Fix tests", "condition: success -> Discord", "condition: failure -> Slack"],
    },
  },
  {
    description: "When a Sentry error is detected, wait 5 minutes for duplicates, then create a fix session",
    result: {
      trigger: "error_detected",
      steps: ["delay: 5 minutes", "session: Fix error"],
    },
  },
];
