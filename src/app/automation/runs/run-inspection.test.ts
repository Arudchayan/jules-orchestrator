import { describe, expect, it } from "vitest";

import { extractRunErrors, extractRunLinks } from "./run-inspection";

describe("run inspection helpers", () => {
  it("collects workflow, context, and step errors", () => {
    expect(
      extractRunErrors({
        error: "Workflow failed",
        context: { errors: ["Step step-1: Missing source"] },
        steps: [{ error: "Missing source" }, { error: null }],
      }),
    ).toEqual(["Workflow failed", "Step step-1: Missing source", "Missing source"]);
  });

  it("collects Jules and PR links from sessions, context, and step output", () => {
    const links = extractRunLinks({
      context: {
        variables: {
          lastSessionUrl: "https://jules.google.com/session/abc",
        },
      },
      sessions: [
        {
          julesSessionId: "abc",
          title: "Fix tests",
          prUrl: "https://github.com/acme/app/pull/1",
        },
      ],
      steps: [
        {
          output: JSON.stringify({
            session: { url: "https://jules.google.com/session/def" },
          }),
        },
      ],
    });

    expect(links).toEqual([
      {
        href: "/sessions/abc",
        label: "Fix tests",
        source: "Session detail",
      },
      {
        href: "https://github.com/acme/app/pull/1",
        label: "Pull request for Fix tests",
        source: "Jules session",
      },
      {
        href: "https://jules.google.com/session/abc",
        label: "lastSessionUrl",
        source: "Run context",
      },
      {
        href: "https://jules.google.com/session/def",
        label: "session.url",
        source: "Step output",
      },
    ]);
  });
});
