// Secret Scanning & Rotation — incident tracking for detected secrets

import prisma from "@/lib/db";

export interface DetectedSecret {
  type: string;
  value: string; // Masked
  file: string;
  line: number;
  commit: string;
  confidence: "high" | "medium" | "low";
  detector: string;
}

export async function recordSecretIncident(
  repoOwner: string,
  repoName: string,
  secrets: DetectedSecret[],
  sessionId?: string,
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
