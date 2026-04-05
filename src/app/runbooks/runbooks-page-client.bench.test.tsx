import { describe, bench } from "vitest";

// Mock data
const workflows = Array.from({ length: 1000 }, (_, i) => ({ id: `wf-${i}`, name: `Workflow ${i}` }));
const scheduledJobs = Array.from({ length: 10000 }, (_, i) => ({
  id: `job-${i}`,
  workflowId: `wf-${i % 1000}`,
  cron: "0 0 * * *",
}));

describe("Runbooks Page: Schedule Options Computation", () => {
  bench("current implementation (Array.find)", () => {
    let results = [];
    scheduledJobs.forEach((job) => {
      const workflowName = workflows.find((workflow) => workflow.id === job.workflowId)?.name
      results.push({
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      });
    });
  });

  bench("optimized implementation (Map lookup)", () => {
    let results = [];

    const workflowMap = new Map<string, string>(workflows.map((w) => [w.id, w.name]));
    scheduledJobs.forEach((job) => {
      const workflowName = workflowMap.get(job.workflowId)
      results.push({
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      });
    });
  });
});
