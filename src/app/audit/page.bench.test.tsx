import { bench, describe } from 'vitest';
import { render, act } from '@testing-library/react';
import AuditLogPage from './page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import React from 'react';

// Mock the API response
const generateActivities = (count: number) => {
  return Array.from({ length: count }, (_, i) => ({
    id: `activity-${i}`,
    type: i % 3 === 0 ? 'user_login' : 'data_change',
    action: i % 2 === 0 ? 'created' : 'updated',
    entityType: 'user',
    entityId: `user-${i}`,
    metadata: JSON.stringify({ detail: `Some detail about activity ${i}`, complex: { nested: i } }),
    parsedMetadata: { detail: `Some detail about activity ${i}`, complex: { nested: i } },
    originator: 'user',
    createdAt: new Date().toISOString(),
    timestamp: Date.now(),
    user: {
      id: `user-${i}`,
      name: `User ${i}`,
      email: `user${i}@example.com`,
      image: null,
    },
    session: null,
  }));
};

const activities = generateActivities(1000);

// Mock fetch
global.fetch = vi.fn().mockImplementation(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      activities,
      pagination: { total: 1000, limit: 1000, offset: 0, hasMore: false },
    }),
  })
);

// Mock ActivityOriginatorFilter component to avoid complex rendering
vi.mock('@/components/activity-originator-filter', () => ({
  ActivityOriginatorFilter: () => <div data-testid="originator-filter" />,
}));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
});

describe('AuditLogPage Filtering Performance', () => {
  bench('render and filter 1000 items', async () => {
    // We render the component which triggers the filtering logic internally
    // triggered by the initial render and effects
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <AuditLogPage />
        </QueryClientProvider>
      );
    });
  }, { time: 100 });
});
