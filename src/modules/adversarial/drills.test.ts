import { describe, expect, it } from "vitest";

import { drillById, evaluateDrill, THREAT_DRILLS } from "./drills";

describe("threat drills", () => {
  it("exposes five drills across difficulty levels", () => {
    expect(THREAT_DRILLS).toHaveLength(5);
    expect(new Set(THREAT_DRILLS.map((drill) => drill.difficulty))).toEqual(
      new Set(["cadet", "operator", "sentinel"]),
    );
  });

  it("grades a perfect run as A", () => {
    const drill = drillById("injection-triage");
    expect(drill).toBeDefined();
    const answers = Object.fromEntries(
      (drill?.questions ?? []).map((question) => [
        question.id,
        question.choices.find((choice) => choice.accepted)!.id,
      ]),
    );
    const result = evaluateDrill(drill!, answers);
    expect(result.grade).toBe("A");
    expect(result.percentage).toBe(100);
    expect(result.missed).toEqual([]);
  });

  it("flags unsafe choices and reports missed questions", () => {
    const drill = drillById("injection-triage")!;
    const answers: Record<string, string> = {};
    for (const question of drill.questions) {
      const unsafe = question.choices.find((choice) => choice.score === 0)!;
      answers[question.id] = unsafe.id;
    }
    const result = evaluateDrill(drill, answers);
    expect(result.grade).toBe("F");
    expect(result.missed.length).toBe(drill.questions.length);
    expect(result.earned).toBe(0);
  });

  it("scores partial answers with a lower grade", () => {
    const drill = drillById("exfil-trace")!;
    const answers: Record<string, string> = {};
    drill.questions.forEach((question, index) => {
      const accepted = question.choices.find((choice) => choice.accepted)!;
      answers[question.id] = index === 0 ? accepted.id : question.choices.find((choice) => choice.score === 1)!.id;
    });
    const result = evaluateDrill(drill, answers);
    expect(result.percentage).toBeGreaterThan(0);
    expect(result.percentage).toBeLessThan(100);
    expect(result.missed.length).toBe(1);
  });
});
