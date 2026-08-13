import { describe, expect, it } from "vitest";

import { AUTOMATION_STARTER_TEMPLATES } from "./templates";
import { analyzeWorkflowRisk } from "@/modules/adversarial";

describe("automation starter template risk profiles", () => {
  it("analyzes every starter template without throwing", () => {
    for (const template of AUTOMATION_STARTER_TEMPLATES) {
      const findings = analyzeWorkflowRisk({
        id: template.id,
        name: template.name,
        steps: template.steps,
      });
      expect(Array.isArray(findings)).toBe(true);
    }
  });

  it("flags templates that run state-changing work without an approval gate", () => {
    const flakyTest = AUTOMATION_STARTER_TEMPLATES.find((template) => template.id === "flaky-test")!;
    const findings = analyzeWorkflowRisk({
      id: flakyTest.id,
      name: flakyTest.name,
      steps: flakyTest.steps,
    });
    expect(findings.some((finding) => finding.title.includes("no approval gate"))).toBe(true);
  });

  it("keeps templates with approval gates clean of approval findings", () => {
    const linearBug = AUTOMATION_STARTER_TEMPLATES.find((template) => template.id === "linear-bug")!;
    const findings = analyzeWorkflowRisk({
      id: linearBug.id,
      name: linearBug.name,
      steps: linearBug.steps,
    });
    expect(findings.some((finding) => finding.title.includes("no approval gate"))).toBe(false);
  });
});
