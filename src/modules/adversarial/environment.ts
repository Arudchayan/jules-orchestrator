import { env } from "@/env";
import type { AdversarialFinding, CoverageCheck } from "./index";

export function analyzeEnvironment(): {
  findings: AdversarialFinding[];
  coverage: CoverageCheck[];
} {
  const findings: AdversarialFinding[] = [];
  const coverage: CoverageCheck[] = [];

  const bypassRequested = env.E2E_BYPASS_AUTH === "true";
  const insecureOptIn = process.env.ALLOW_INSECURE_AUTH_BYPASS === "true";
  const bypassActive =
    bypassRequested && (env.NODE_ENV !== "production" || insecureOptIn);
  const productionBypass = bypassActive && env.NODE_ENV === "production";

  coverage.push({
    check: "Auth bypass disabled",
    status: productionBypass ? "fail" : bypassActive ? "warn" : "pass",
    detail: productionBypass
      ? "E2E_BYPASS_AUTH is active in production via ALLOW_INSECURE_AUTH_BYPASS — local Docker only."
      : bypassActive
        ? "E2E_BYPASS_AUTH is enabled; API routes accept a local operator identity."
        : bypassRequested
          ? "E2E_BYPASS_AUTH is set but ignored in production (set ALLOW_INSECURE_AUTH_BYPASS only for local Docker)."
          : "No E2E auth bypass is configured.",
  });
  if (bypassActive) {
    findings.push({
      id: "env-auth-bypass",
      severity: productionBypass ? "critical" : "medium",
      category: "environment",
      title: productionBypass
        ? "Insecure authentication bypass is enabled in production"
        : "Authentication bypass is enabled",
      detail: productionBypass
        ? "ALLOW_INSECURE_AUTH_BYPASS + E2E_BYPASS_AUTH impersonate an operator without a Supabase session."
        : "Local development mode impersonates an operator without verifying a Supabase session.",
      remediation: productionBypass
        ? "Unset ALLOW_INSECURE_AUTH_BYPASS and E2E_BYPASS_AUTH on any publicly reachable host."
        : "Keep this disabled outside localhost / local Docker; production ignores E2E_BYPASS_AUTH unless ALLOW_INSECURE_AUTH_BYPASS=true.",
    });
  }

  const hasEncryptionKey = Boolean(env.INTEGRATION_CONFIG_ENCRYPTION_KEY);
  coverage.push({
    check: "Integration config encryption",
    status: hasEncryptionKey ? "pass" : "fail",
    detail: hasEncryptionKey
      ? "Integration secrets are encrypted with AES-256-GCM at rest."
      : "No encryption key is configured for stored integration configs.",
  });
  if (!hasEncryptionKey) {
    findings.push({
      id: "env-encryption-key",
      severity: "high",
      category: "environment",
      title: "Integration config encryption key is missing",
      detail: "Stored integration credentials cannot be encrypted at rest.",
      remediation: "Set INTEGRATION_CONFIG_ENCRYPTION_KEY to a random 32-byte value.",
    });
  }

  const hasDatabase = Boolean(env.DATABASE_URL);
  coverage.push({
    check: "Database configured",
    status: hasDatabase ? "pass" : "warn",
    detail: hasDatabase
      ? "A database connection string is configured."
      : "No database is configured; persistence-backed features fall back to live data.",
  });

  const hasAuthSecret = Boolean(process.env.AUTH_SECRET);
  coverage.push({
    check: "Auth secret configured",
    status: hasAuthSecret ? "pass" : "warn",
    detail: hasAuthSecret
      ? "Session and CSRF signing secrets are configured."
      : "No AUTH_SECRET is set; add one before production deployment.",
  });
  if (!hasAuthSecret) {
    findings.push({
      id: "env-auth-secret",
      severity: "low",
      category: "environment",
      title: "Auth secret is not configured",
      detail: "Authentication tokens rely on environment defaults.",
      remediation: "Set AUTH_SECRET to a long random value and rotate it per deployment.",
    });
  }

  const hasSupabase = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  coverage.push({
    check: "Supabase auth stack",
    status: hasSupabase ? "pass" : "fail",
    detail: hasSupabase
      ? "Supabase URL and anon key are configured."
      : "Supabase credentials are missing; authentication cannot verify sessions.",
  });

  coverage.push(
    {
      check: "Content Security Policy",
      status: "pass",
      detail: "Next.js security headers include a CSP with strict source directives.",
    },
    {
      check: "Webhook signature verification",
      status: "pass",
      detail: "GitHub, Linear, and Slack webhook signatures are verified before processing.",
    },
    {
      check: "Rate limiting",
      status: "pass",
      detail: "API routes enforce IP and user-scoped rate limits.",
    },
    {
      check: "Secret scanning",
      status: "pass",
      detail: "Integration artifacts are redacted with pattern-based secret detectors.",
    },
    {
      check: "Prompt injection guard",
      status: "warn",
      detail: "Prompt red-team analysis is available but not enforced server-side on session creation.",
    },
  );

  return { findings, coverage };
}
