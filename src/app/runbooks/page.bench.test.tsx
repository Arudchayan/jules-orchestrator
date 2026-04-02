import { bench, describe } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useMemo } from 'react';
import { Runbook, RunbookStep, ScheduledJob, Workflow } from '@/lib/store';

// Helper to generate mock data
const generateMockData = (count: number) => {
  const workflows: Workflow[] = Array.from({ length: count }, (_, i) => ({
    id: `wf-${i}`,
    name: `Workflow ${i}`,
    description: `Desc ${i}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nodes: [],
    edges: [],
  }));

  const scheduledJobs: ScheduledJob[] = Array.from({ length: count }, (_, i) => ({
    id: `job-${i}`,
    name: `Job ${i}`,
    workflowId: `wf-${i}`,
    cron: '0 * * * *',
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  return { workflows, scheduledJobs };
};

describe('Runbooks scheduleOptions Performance', () => {
  const { workflows, scheduledJobs } = generateMockData(1000);

  bench('baseline: array find', () => {
    // Current O(N^2) implementation
    renderHook(() =>
      useMemo(() => {
        return scheduledJobs.map((job) => {
          const workflowName = workflows.find((workflow) => workflow.id === job.workflowId)?.name;
          return {
            id: job.id,
            label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
          };
        });
      }, [scheduledJobs, workflows])
    );
  });

  bench('optimized: Map lookup', () => {
    // Proposed O(N) implementation
    renderHook(() =>
      useMemo(() => {
        // Build a map of workflow names for O(1) lookups
        const workflowNameMap = new Map(workflows.map((wf) => [wf.id, wf.name]));

        return scheduledJobs.map((job) => {
          const workflowName = workflowNameMap.get(job.workflowId);
          return {
            id: job.id,
            label: `${workflowName ?? "Unknown Workflow"} • ${job.cron}`,
          };
        });
      }, [scheduledJobs, workflows])
    );
  });
});
