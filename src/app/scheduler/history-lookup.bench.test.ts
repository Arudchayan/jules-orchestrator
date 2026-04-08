import { describe, bench } from "vitest";

describe("Scheduler Page - History Job Lookup", () => {
  const scheduledJobs = Array.from({ length: 1000 }, (_, i) => ({
    id: `job-${i}`,
    workflowId: `workflow-${i}`,
  }));

  const historyJobId = "job-999";

  bench("inline array find", () => {
    scheduledJobs.find((j) => j.id === historyJobId)?.workflowId;
  });

  const jobsMap = new Map(scheduledJobs.map((j) => [j.id, j]));

  bench("map lookup", () => {
    jobsMap.get(historyJobId)?.workflowId;
  });
});
