import { bench, describe, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import React, { useMemo } from "react";

// Setup fake data
const WORKFLOW_COUNT = 1000;
const JOB_COUNT = 1000;

const workflows = Array.from({ length: WORKFLOW_COUNT }, (_, i) => ({
  id: `wf-${i}`,
  name: `Workflow ${i}`
}));

const scheduledJobs = Array.from({ length: JOB_COUNT }, (_, i) => ({
  id: `job-${i}`,
  workflowId: `wf-${i % WORKFLOW_COUNT}`,
  cron: "0 * * * *"
}));

describe("RunbooksPage Benchmark", () => {
  bench("current mapping logic", () => {
    // Mimic the current logic
    const scheduleOptions = scheduledJobs.map((job) => {
      const workflowName = workflows.find((workflow) => workflow.id === job.workflowId)?.name
      return {
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      }
    })
    expect(scheduleOptions.length).toBe(JOB_COUNT);
  });

  bench("optimized mapping logic", () => {
    // Mimic the optimized logic
    const workflowsMap = new Map(workflows.map(wf => [wf.id, wf.name]))
    const scheduleOptions = scheduledJobs.map((job) => {
      const workflowName = workflowsMap.get(job.workflowId)
      return {
        id: job.id,
        label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
      }
    })
    expect(scheduleOptions.length).toBe(JOB_COUNT);
  });
});
