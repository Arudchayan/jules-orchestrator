import { performance } from 'node:perf_hooks';

const INTEGRATION_TYPES = [
  { type: "vercel", name: "Vercel" },
  { type: "github_actions", name: "GitHub Actions" },
  { type: "slack", name: "Slack" },
  { type: "discord", name: "Discord" },
  { type: "sentry", name: "Sentry" },
  { type: "railway", name: "Railway" },
  { type: "render", name: "Render" },
  { type: "linear", name: "Linear" },
  { type: "jira", name: "Jira" },
  { type: "teams", name: "Microsoft Teams" },
  { type: "snyk", name: "Snyk" },
  { type: "datadog", name: "Datadog" }
];

const STATIC_MAP = new Map(INTEGRATION_TYPES.map(t => [t.type, t]));

const mockIntegrations = Array.from({ length: 50 }, (_, i) => ({
  id: `int_${i}`,
  type: INTEGRATION_TYPES[i % INTEGRATION_TYPES.length].type,
  name: `Integration ${i}`
}));

const ITERATIONS = 10000;

function benchBaselineInlineFind() {
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    // Simulating component render mapping
    const result = mockIntegrations.map(integration => {
      const typeInfo = INTEGRATION_TYPES.find(t => t.type === integration.type);
      return { ...integration, _searchIndex: typeInfo?.name };
    });
  }
  const end = performance.now();
  return end - start;
}

function benchBaselineDynamicMap() {
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    // Simulating useMemo inline map creation (current logic in integrations/page.tsx)
    const typesMap = new Map(INTEGRATION_TYPES.map(t => [t.type, t]));
    const result = mockIntegrations.map(integration => {
      const typeInfo = typesMap.get(integration.type);
      return { ...integration, _searchIndex: typeInfo?.name };
    });
  }
  const end = performance.now();
  return end - start;
}

function benchOptimizedStaticMap() {
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    // Simulating module-scoped Map
    const result = mockIntegrations.map(integration => {
      const typeInfo = STATIC_MAP.get(integration.type);
      return { ...integration, _searchIndex: typeInfo?.name };
    });
  }
  const end = performance.now();
  return end - start;
}

console.log('--- Benchmarking Integration Types Lookup (50 items, 10,000 iterations) ---');
console.log(`Baseline (Inline .find): ${benchBaselineInlineFind().toFixed(2)} ms`);
console.log(`Baseline (Dynamic Map creation): ${benchBaselineDynamicMap().toFixed(2)} ms`);
console.log(`Optimized (Static Map lookup): ${benchOptimizedStaticMap().toFixed(2)} ms`);