import { describe, bench } from "vitest";

// Mock data
const workflows = Array.from({ length: 1000 }, (_, i) => ({ id: `wf-${i}`, name: `Workflow ${i}` }));
const scheduledJobs = Array.from({ length: 10000 }, (_, i) => ({
  id: `job-${i}`,
  workflowId: `wf-${i % 1000}`,
  cron: "0 0 * * *",
  enabled: true,
  lastRun: new Date().toISOString()
}));

describe("Search Page: Workflow Lookup", () => {
  bench("current implementation (Array.find)", () => {
    let results = [];
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    scheduledJobs.forEach((job) => {
      const workflowName = workflows.find((w) => w.id === job.workflowId)?.name || "Unknown Workflow";
      results.push({
        id: job.id,
        title: workflowName,
        _searchIndex: (workflowName + " " + job.cron).toLowerCase(),
      });
    });
  });

  bench("optimized implementation (Map lookup)", () => {
    let results = [];
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    // Convert to map
    const workflowMap = new Map(workflows.map((w) => [w.id, w]));

    scheduledJobs.forEach((job) => {
      const workflowName = workflowMap.get(job.workflowId)?.name || "Unknown Workflow";
      results.push({
        id: job.id,
        title: workflowName,
        _searchIndex: (workflowName + " " + job.cron).toLowerCase(),
      });
    });
  });
});
