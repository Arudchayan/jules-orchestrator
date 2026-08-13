import { describe, expect, it } from "vitest";

import { evaluateDrill } from "./drills";
import {
  computeCommanderRank,
  loadDrillProgress,
  mergeDrillResult,
  saveDrillProgress,
  summarizeDrillProgress,
} from "./drill-progress";
import { drillById } from "./drills";

class MemoryStorage {
  private map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function perfectResult(drillId: string) {
  const drill = drillById(drillId)!;
  const answers = Object.fromEntries(
    drill.questions.map((question) => [
      question.id,
      question.choices.find((choice) => choice.accepted)!.id,
    ]),
  );
  return evaluateDrill(drill, answers);
}

describe("drill progress", () => {
  it("round-trips progress through storage", () => {
    const storage = new MemoryStorage();
    const result = perfectResult("injection-triage");
    saveDrillProgress({ [result.drillId]: result }, storage);
    expect(loadDrillProgress(storage)[result.drillId]?.percentage).toBe(100);
  });

  it("keeps the best result per drill", () => {
    const perfect = perfectResult("injection-triage");
    const drill = drillById("injection-triage")!;
    const badAnswers = Object.fromEntries(
      drill.questions.map((question) => [
        question.id,
        question.choices.find((choice) => choice.score === 0)!.id,
      ]),
    );
    const bad = evaluateDrill(drill, badAnswers);

    const merged = mergeDrillResult({}, bad);
    const next = mergeDrillResult(merged, perfect);
    expect(next["injection-triage"].percentage).toBe(100);
  });

  it("computes commander ranks from the average score", () => {
    expect(computeCommanderRank({})).toEqual({ label: "Recruit", level: 0 });
    expect(
      computeCommanderRank({
        "injection-triage": perfectResult("injection-triage"),
        "exfil-trace": perfectResult("exfil-trace"),
      }).label,
    ).toBe("Warden");
  });

  it("summarizes completed drills and total points", () => {
    const result = perfectResult("injection-triage");
    const summary = summarizeDrillProgress({ [result.drillId]: result });
    expect(summary.completed).toBe(1);
    expect(summary.totalEarned).toBe(summary.totalMax);
    expect(summary.totalPercentage).toBe(100);
  });
});
