// Secret Scanning & Rotation
// Detects accidentally committed secrets and helps rotate them

import type { IntegrationEvent, AutoFixRequest } from "../types";
import prisma from "@/lib/db";

export interface DetectedSecret {
  type: SecretType;
  value: string; // Masked
  file: string;
  line: number;
  commit: string;
  confidence: "high" | "medium" | "low";
  detector: string;
}

type SecretType =
  | "aws_access_key"
  | "aws_secret_key"
  | "github_token"
  | "gitlab_token"
  | "npm_token"
  | "pypi_token"
  | "slack_token"
  | "stripe_key"
  | "sendgrid_key"
  | "twilio_key"
  | "database_url"
  | "private_key"
  | "generic_api_key"
  | "jwt_secret"
  | "oauth_secret";

// Common secret patterns
const SECRET_PATTERNS: Array<{
  type: SecretType;
  pattern: RegExp;
  confidence: "high" | "medium" | "low";
}> = [
  {
    type: "aws_access_key",
    pattern: /AKIA[0-9A-Z]{16}/,
    confidence: "high",
  },
  {
    type: "aws_secret_key",
    pattern: /[A-Za-z0-9/+=]{40}/,
    confidence: "medium",
  },
  {
    type: "github_token",
    pattern: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}/,
    confidence: "high",
  },
  {
    type: "gitlab_token",
    pattern: /glpat-[A-Za-z0-9\-]{20}/,
    confidence: "high",
  },
  {
    type: "npm_token",
    pattern: /npm_[A-Za-z0-9]{36}/,
    confidence: "high",
  },
  {
    type: "slack_token",
    pattern: /xox[baprs]-[0-9]+-[A-Za-z0-9]+/,
    confidence: "high",
  },
  {
    type: "stripe_key",
    pattern: /sk_live_[A-Za-z0-9]{24,}/,
    confidence: "high",
  },
  {
    type: "sendgrid_key",
    pattern: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/,
    confidence: "high",
  },
  {
    type: "twilio_key",
    pattern: /SK[0-9a-fA-F]{32}/,
    confidence: "high",
  },
  {
    type: "private_key",
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    confidence: "high",
  },
  {
    type: "jwt_secret",
    pattern: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
    confidence: "medium",
  },
  {
    type: "database_url",
    pattern: /(?:postgres|mysql|mongodb):\/\/[^:]+:[^@]+@[^/]+/,
    confidence: "high",
  },
  {
    type: "generic_api_key",
    pattern: /api[_-]?key['":\s]*[=:]\s*['"]?[A-Za-z0-9_-]{20,}['"]?/i,
    confidence: "low",
  },
];

const ARTIFACT_SECRET_REPLACEMENT = "[REDACTED_SECRET]";

// Mask a secret value for display
function maskSecret(value: string): string {
  if (value.length <= 8) return "****";
  return value.slice(0, 4) + "****" + value.slice(-4);
}

export function redactArtifactSecrets(content: string): string {
  let redacted = content;

  for (const { pattern } of SECRET_PATTERNS) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    redacted = redacted.replace(new RegExp(pattern.source, flags), ARTIFACT_SECRET_REPLACEMENT);
  }

  return redacted;
}

// Scan content for secrets
function _scanForSecrets(
  content: string,
  filePath: string,
  commit: string
): DetectedSecret[] {
  const secrets: DetectedSecret[] = [];
  const lines = content.split("\n");

  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const line = lines[lineNum];

    for (const { type, pattern, confidence } of SECRET_PATTERNS) {
      const match = line.match(pattern);
      if (match) {
        // Skip if it looks like a placeholder or example
        const lowerLine = line.toLowerCase();
        if (
          lowerLine.includes("example") ||
          lowerLine.includes("placeholder") ||
          lowerLine.includes("your_") ||
          lowerLine.includes("xxx")
        ) {
          continue;
        }

        secrets.push({
          type,
          value: maskSecret(match[0]),
          file: filePath,
          line: lineNum + 1,
          commit,
          confidence,
          detector: "pattern_match",
        });
      }
    }
  }

  return secrets;
}

// Parse GitHub secret scanning webhook
function _parseGitHubSecretAlert(payload: {
  action: string;
  alert: {
    number: number;
    secret_type: string;
    secret_type_display_name: string;
    secret: string;
    locations: Array<{
      path: string;
      start_line: number;
      end_line: number;
      blob_url: string;
    }>;
    state: string;
    resolution: string | null;
    created_at: string;
    resolved_at: string | null;
  };
  repository: {
    full_name: string;
    owner: { login: string };
    name: string;
  };
}): IntegrationEvent | null {
  if (payload.action !== "created") return null;

  const alert = payload.alert;
  const repo = payload.repository;

  return {
    id: `secret-${alert.number}`,
    type: "vulnerability.detected",
    source: "github_secret_scanning",
    timestamp: alert.created_at,
    payload: payload as unknown as Record<string, unknown>,
    metadata: {
      repoOwner: repo.owner.login,
      repoName: repo.name,
    },
  };
}

// Create auto-fix request for secret removal
function _createSecretRemovalRequest(
  secrets: DetectedSecret[],
  repoInfo: { owner: string; name: string },
  sourceId: string
): AutoFixRequest {
  const uniqueFilesSet = new Set<string>();
  const secretTypesSet = new Set<string>();
  for (const s of secrets) {
    uniqueFilesSet.add(s.file);
    secretTypesSet.add(s.type);
  }
  const uniqueFiles = [...uniqueFilesSet];
  const secretTypes = [...secretTypesSet];

  const prompt = `URGENT: Remove accidentally committed secrets from the repository.
Repository: ${repoInfo.owner}/${repoInfo.name}

Detected secrets:
${secrets
  .map((s) => `- ${s.type} in ${s.file}:${s.line} (confidence: ${s.confidence})`)
  .join("\n")}

Required actions:
1. Remove the secret values from the files
2. Replace with environment variable references (e.g., env.API_KEY)
3. Add the environment variables to .env.example (without actual values)
4. Update any documentation about required environment variables
5. Ensure .env files are in .gitignore

IMPORTANT:
- The secrets have already been exposed in git history
- After this fix, the secrets should be rotated/regenerated
- Never log or expose secret values

Secret types that need rotation after this fix:
${secretTypes.map((t) => `- ${t}`).join("\n")}`;

  return {
    title: `Remove ${secrets.length} exposed secret(s)`,
    prompt,
    sourceId,
    context: {
      relatedFiles: uniqueFiles,
    },
    priority: "critical",
    triggeredBy: {
      source: "secret_scanning",
      event: {
        id: `scan-${Date.now()}`,
        type: "vulnerability.detected",
        source: "secret_scanning",
        timestamp: new Date().toISOString(),
        payload: { secrets } as unknown as Record<string, unknown>,
      },
      variables: {
        secretCount: secrets.length,
        files: uniqueFiles,
        types: secretTypes,
      },
    },
  };
}

// Track secret incidents
export async function recordSecretIncident(
  repoOwner: string,
  repoName: string,
  secrets: DetectedSecret[],
  sessionId?: string
): Promise<void> {
  if (secrets.length === 0) return;

  await prisma.activityLog.createMany({
    data: secrets.map((secret) => ({
      type: "security",
      action: "secret_detected",
      entityType: "secret",
      entityId: `${repoOwner}/${repoName}/${secret.file}:${secret.line}`,
      metadata: JSON.stringify({
        secretType: secret.type,
        file: secret.file,
        line: secret.line,
        confidence: secret.confidence,
        commit: secret.commit,
      }),
      sessionId,
    })),
  });
}
