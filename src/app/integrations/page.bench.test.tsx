import { describe, bench } from "vitest";

// Mock data
const INTEGRATION_TYPES = Array.from({ length: 50 }, (_, i) => ({ type: `type-${i}`, name: `Integration Type ${i}` }));
const integrations = Array.from({ length: 1000 }, (_, i) => ({
  id: `int-${i}`,
  name: `Integration ${i}`,
  type: `type-${i % 50}`,
}));

describe("Integrations Page: Search Index Computation", () => {
  bench("current implementation (Array.find)", () => {
    const results = [];
    integrations.forEach((integration) => {
      const typeInfo = INTEGRATION_TYPES.find((t) => t.type === integration.type)
      const typeName = typeInfo?.name || integration.type
      results.push({
        ...integration,
        _searchIndex: (integration.name + " " + typeName).toLowerCase(),
      });
    });
  });

  bench("optimized implementation (Map lookup)", () => {
    const results = [];

    const typesMap = new Map(INTEGRATION_TYPES.map((t) => [t.type, t]))
    integrations.forEach((integration) => {
      const typeInfo = typesMap.get(integration.type)
      const typeName = typeInfo?.name || integration.type
      results.push({
        ...integration,
        _searchIndex: (integration.name + " " + typeName).toLowerCase(),
      });
    });
  });
});
