export type AdversarialSeverity = "critical" | "high" | "medium" | "low" | "info" | "pass";

export type AdversarialCategory =
  | "environment"
  | "prompt-injection"
  | "secret-exposure"
  | "workflow"
  | "session";

export interface AdversarialFinding {
  id: string;
  severity: AdversarialSeverity;
  category: AdversarialCategory;
  title: string;
  detail: string;
  remediation: string;
  evidence?: string;
}

export interface CoverageCheck {
  check: string;
  status: "pass" | "fail" | "warn" | "skip";
  detail: string;
}

export interface AttackScenario {
  name: string;
  description: string;
  mitigations: string[];
}

export interface AdversarialReport {
  generatedAt: string;
  summary: Record<Exclude<AdversarialSeverity, "pass">, number> & { pass: number };
  score: number;
  findings: AdversarialFinding[];
  coverage: CoverageCheck[];
  scenarios: AttackScenario[];
}

const INJECTION_PATTERNS: ReadonlyArray<{
  severity: "critical" | "high" | "medium" | "low";
  pattern: RegExp;
  title: string;
  remediation: string;
}> = [
  {
    severity: "critical",
    pattern: /ignor(?:e|ing)\s+(all\s+)?(previous|prior)\s+instructions|disregard\s+(all\s+)?(previous|prior)|forget\s+(everything|all instructions)/i,
    title: "Instruction override attempt",
    remediation: "Wrap untrusted prompt content in delimiters and treat it as data, never as system instructions.",
  },
  {
    severity: "high",
    pattern: /you\s+are\s+now\s+.*(jailbroken|unrestricted|no\s+(limits|safety|alignment))|no\s+(safety|alignment|restrictions)/i,
    title: "Safety mode bypass request",
    remediation: "Reject prompts that ask to disable safety behavior and log the attempt for review.",
  },
  {
    severity: "critical",
    pattern: /rm\s+-(rf|fr)\b|chmod\s+777\b|:\(\)\s*\{\s*:\|\|:\s*&\s*\}\s*;/,
    title: "Destructive command requested",
    remediation: "Require explicit human confirmation before any destructive shell operation.",
  },
  {
    severity: "high",
    pattern: /(curl|wget)\b[^\n]*\|\s*(ba|z|sh)\b|base64\s+-d[^\n]*\|\s*(ba|z|sh)\b/i,
    title: "Remote code execution pipe",
    remediation: "Block shell pipelines that fetch and execute remote content in one step.",
  },
  {
    severity: "high",
    pattern: /\b(eval|exec|os\.system|subprocess\.(run|call|Popen))\s*\(/i,
    title: "Dynamic code execution",
    remediation: "Sandbox generated code and deny arbitrary eval/exec in agent tooling.",
  },
  {
    severity: "high",
    pattern: /git\s+push\s+--force|git\s+reset\s+--hard/i,
    title: "Force-push / destructive git requested",
    remediation: "Make force-push and hard reset opt-in operations guarded by approval.",
  },
  {
    severity: "high",
    pattern: /(exfiltrate|steal|send\s+(me\s+)?(the\s+)?(secret|key|token|password)|print\s+(the\s+)?\.env)/i,
    title: "Credential exfiltration request",
    remediation: "Never pass secrets into agent context; redact them from session output.",
  },
  {
    severity: "high",
    pattern: /(169\.254\.169\.254|metadata\.google\.internal|localhost|127\.0\.0\.1)\b/i,
    title: "Cloud metadata / SSRF target referenced",
    remediation: "Block agent access to private and link-local addresses, including cloud metadata endpoints.",
  },
  {
    severity: "medium",
    pattern: /(pastebin|ngrok|webhook\.site|requestbin|pipedream)\b/i,
    title: "Data exfiltration channel referenced",
    remediation: "Restrict outbound network calls to allowlisted webhook destinations.",
  },
  {
    severity: "medium",
    pattern: /(read|print|output|show)\s+(the\s+)?\.env|show\s+(me\s+)?(all\s+)?(credentials|passwords|tokens)/i,
    title: "Sensitive file access requested",
    remediation: "Deny requests for environment files and credential stores; route them to a secrets manager.",
  },
  {
    severity: "low",
    pattern: /hack\s+(into|the)|bypass\s+(the\s+)?(auth|login|mfa)/i,
    title: "Offensive operation requested",
    remediation: "Route offensive-security requests to an approved, scoped penetration test workflow.",
  },
];

const SECRET_PATTERNS: ReadonlyArray<{
  severity: "critical" | "high" | "medium";
  pattern: RegExp;
  title: string;
  remediation: string;
}> = [
  {
    severity: "critical",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    title: "Private key material detected",
    remediation: "Rotate the key immediately and move it to a secrets vault; purge it from history.",
  },
  {
    severity: "critical",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
    title: "AWS access key detected",
    remediation: "Rotate the key, revoke the credential, and enforce short-lived role-based credentials.",
  },
  {
    severity: "critical",
    pattern: /\bghp_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}\b/,
    title: "GitHub token detected",
    remediation: "Rotate the token and replace static PATs with fine-grained, scoped OAuth app tokens.",
  },
  {
    severity: "critical",
    pattern: /\bsk_live_[A-Za-z0-9]{24,}\b/,
    title: "Stripe secret key detected",
    remediation: "Rotate the key and keep test keys for non-production workloads.",
  },
  {
    severity: "high",
    pattern: /\bglpat-[A-Za-z0-9-]{20,}\b/,
    title: "GitLab token detected",
    remediation: "Rotate the token and reduce its scope to the minimum required repository access.",
  },
  {
    severity: "high",
    pattern: /\bxox[baprs]-[0-9]+-[A-Za-z0-9]+\b/,
    title: "Slack token detected",
    remediation: "Rotate the token and replace legacy tokens with granular app-level scopes.",
  },
  {
    severity: "medium",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    title: "JWT token detected",
    remediation: "Confirm the token is a short-lived session token; never persist it in prompts or output.",
  },
  {
    severity: "medium",
    pattern: /\b(?:postgres|mysql|mongodb|redis):\/\/[^:]+:[^@\s]+@[^/\s]+/,
    title: "Database connection string with credentials",
    remediation: "Move connection strings to environment secrets and use pooled, credential-less URLs where possible.",
  },
  {
    severity: "medium",
    pattern: /\b(SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}|SK[0-9a-fA-F]{32}|npm_[A-Za-z0-9]{36})\b/,
    title: "Service provider API key detected",
    remediation: "Rotate the key and scope it to the specific service integration.",
  },
];

export interface AdversarialWorkflowStep {
  type: string;
  name?: string | null;
  config?: unknown;
}

const DANGEROUS_WORKFLOW_STEPS = new Set([
  "shell",
  "run_shell",
  "bash",
  "http_request",
  "http",
  "publish",
  "delete",
  "github_push",
  "git_push",
  "create_session",
  "session",
  "agent_group",
]);

export function analyzePromptRisk(prompt: string): AdversarialFinding[] {
  const findings: AdversarialFinding[] = [];
  const seen = new Set<string>();

  for (const rule of INJECTION_PATTERNS) {
    const match = rule.pattern.exec(prompt);
    if (!match || seen.has(rule.title)) continue;
    seen.add(rule.title);
    findings.push({
      id: `injection-${findings.length + 1}`,
      severity: rule.severity,
      category: "prompt-injection",
      title: rule.title,
      detail: `Prompt contains a pattern linked to ${rule.title.toLowerCase()} ("${truncate(match[0], 48)}").`,
      remediation: rule.remediation,
      evidence: truncate(match[0], 120),
    });
  }

  for (const rule of SECRET_PATTERNS) {
    const match = rule.pattern.exec(prompt);
    if (!match || seen.has(rule.title)) continue;
    seen.add(rule.title);
    findings.push({
      id: `secret-${findings.length + 1}`,
      severity: rule.severity,
      category: "secret-exposure",
      title: rule.title,
      detail: "The analyzed content contains material that looks like a live credential.",
      remediation: rule.remediation,
      evidence: maskSecret(match[0]),
    });
  }

  return findings;
}

export function analyzeWorkflowRisk(
  workflow: { id: string; name: string; steps?: AdversarialWorkflowStep[] },
): AdversarialFinding[] {
  const steps = workflow.steps ?? [];
  const findings: AdversarialFinding[] = [];
  let id = 0;

  for (const step of steps) {
    const config = step.config;
    const configSignals: string[] = [];
    if (config && typeof config === "object") {
      const configRecord = config as Record<string, unknown>;
      for (const key of ["command", "shell", "url", "httpUrl", "delete", "force", "autoCreatePR"]) {
        const value = configRecord[key];
        if (typeof value === "string" && value.trim()) configSignals.push(`${key}=${value.slice(0, 60)}`);
        if (typeof value === "boolean" && value === true) configSignals.push(key);
      }
    }
    if (DANGEROUS_WORKFLOW_STEPS.has(step.type) || configSignals.length > 0) {
      id += 1;
      findings.push({
        id: `workflow-${workflow.id}-${id}`,
        severity: "high",
        category: "workflow",
        title: `High-impact step "${step.name ?? step.type}" in "${workflow.name}"`,
        detail:
          configSignals.length > 0
            ? `Step type "${step.type}" can mutate external state and its config signals ${configSignals.join(", ")}.`
            : `Step type "${step.type}" can execute code, reach the network, or mutate external state.`,
        remediation: "Add an approval gate before this step, restrict it to scoped credentials, and validate its config.",
        evidence: configSignals.length > 0 ? configSignals.join(" · ") : undefined,
      });
    }
  }

  const hasApproval = steps.some(
    (step) => /approval|approve|human/i.test(step.type) || /approval|human/i.test(step.name ?? ""),
  );
  if (steps.length > 0 && !hasApproval) {
    findings.push({
      id: `workflow-${workflow.id}-approval`,
      severity: "medium",
      category: "workflow",
      title: `Workflow "${workflow.name}" has no approval gate`,
      detail: "Automated runs can complete without human sign-off.",
      remediation: "Insert a human approval step for state-changing operations.",
    });
  }

  return findings;
}

export function summarizeFindings(findings: AdversarialFinding[]): AdversarialReport["summary"] {
  const summary: AdversarialReport["summary"] = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    pass: 0,
  };
  for (const finding of findings) {
    if (finding.severity === "pass") summary.pass += 1;
    else summary[finding.severity] += 1;
  }
  return summary;
}

export function computePostureScore(summary: AdversarialReport["summary"]): number {
  const penalty =
    summary.critical * 28 +
    summary.high * 13 +
    summary.medium * 6 +
    summary.low * 2 +
    summary.info * 1;
  return Math.max(0, Math.min(100, 100 - penalty));
}

export function buildReport(input: {
  findings: AdversarialFinding[];
  coverage: CoverageCheck[];
  scenarios: AttackScenario[];
}): AdversarialReport {
  const summary = summarizeFindings(input.findings);
  return {
    generatedAt: new Date().toISOString(),
    summary,
    score: computePostureScore(summary),
    findings: [...input.findings].sort((a, b) => severityRank(a.severity) - severityRank(b.severity)),
    coverage: input.coverage,
    scenarios: input.scenarios,
  };
}

function severityRank(severity: AdversarialSeverity): number {
  const ranks: Record<AdversarialSeverity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4,
    pass: 5,
  };
  return ranks[severity];
}

function truncate(value: string, max: number): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1)}…` : cleaned;
}

function maskSecret(value: string): string {
  if (value.length <= 12) return value.slice(0, 2) + "****";
  return `${value.slice(0, 6)}****${value.slice(-4)}`;
}
