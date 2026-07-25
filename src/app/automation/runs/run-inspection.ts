export type RunInspectionStep = {
  error?: string | null;
  output?: string | null;
};

export type RunInspectionSession = {
  julesSessionId?: string | null;
  title?: string | null;
  prUrl?: string | null;
};

export type RunInspectionInput = {
  error?: string | null;
  context?: Record<string, unknown>;
  sessions?: RunInspectionSession[];
  steps?: RunInspectionStep[];
};

export type RunInspectionLink = {
  href: string;
  label: string;
  source: string;
};

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isJulesLikePath(path: string, value: string): boolean {
  return /jules|session/i.test(path) || /jules/i.test(value);
}

function addLink(
  links: RunInspectionLink[],
  seen: Set<string>,
  href: string,
  label: string,
  source: string,
): void {
  if (seen.has(href)) return;
  seen.add(href);
  links.push({ href, label, source });
}

function collectHttpLinks(
  value: unknown,
  source: string,
  links: RunInspectionLink[],
  seen: Set<string>,
  path: string[] = [],
): void {
  if (typeof value === "string") {
    const dottedPath = path.join(".");
    const label =
      path[0] === "variables" && path.length === 2 ? path[1] : dottedPath || "link";
    if (isHttpUrl(value) && isJulesLikePath(dottedPath, value)) {
      addLink(links, seen, value, label, source);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      collectHttpLinks(item, source, links, seen, [...path, String(index)]);
    });
    return;
  }

  if (typeof value === "object" && value !== null) {
    for (const [key, nestedValue] of Object.entries(value)) {
      collectHttpLinks(nestedValue, source, links, seen, [...path, key]);
    }
  }
}

export function extractRunErrors(run: RunInspectionInput): string[] {
  const errors: string[] = [];
  if (run.error) errors.push(run.error);

  const contextErrors = run.context?.errors;
  if (Array.isArray(contextErrors)) {
    for (const error of contextErrors) {
      if (typeof error === "string") errors.push(error);
    }
  }

  for (const step of run.steps ?? []) {
    if (step.error) errors.push(step.error);
  }

  return errors;
}

export function extractRunLinks(run: RunInspectionInput): RunInspectionLink[] {
  const links: RunInspectionLink[] = [];
  const seen = new Set<string>();

  for (const session of run.sessions ?? []) {
    if (session.julesSessionId) {
      addLink(
        links,
        seen,
        `/sessions/${session.julesSessionId}`,
        session.title || session.julesSessionId,
        "Session detail",
      );
    }
    if (session.prUrl) {
      addLink(
        links,
        seen,
        session.prUrl,
        `Pull request for ${session.title || session.julesSessionId || "Jules session"}`,
        "Jules session",
      );
    }
  }

  collectHttpLinks(run.context, "Run context", links, seen);
  for (const step of run.steps ?? []) {
    collectHttpLinks(parseJsonObject(step.output), "Step output", links, seen);
  }

  return links;
}
