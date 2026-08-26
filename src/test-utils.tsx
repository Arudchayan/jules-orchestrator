import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, type RenderOptions } from "@testing-library/react"
import type { ReactElement, ReactNode } from "react"

import type { Activity, Session } from "@/modules/jules-bridge"

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper"> & { queryClient?: QueryClient },
) {
  const queryClient = options?.queryClient ?? createTestQueryClient()

  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }

  return {
    ...render(ui, { wrapper: Wrapper, ...options }),
    queryClient,
  }
}

export function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    name: "sessions/test-1",
    id: "test-1",
    prompt: "Build a todo app",
    title: "Test Session",
    state: "IN_PROGRESS",
    url: "https://jules.googleapis.com/v1alpha/sessions/test-1",
    createTime: "2024-01-01T00:00:00Z",
    updateTime: "2024-01-01T00:00:00Z",
    ...overrides,
  }
}

export function createMockActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    name: "sessions/test-1/activities/act-1",
    id: "act-1",
    originator: "agent",
    description: "Working…",
    createTime: "2024-01-01T00:00:00Z",
    ...overrides,
  }
}

export function createMockActivities(count: number): Activity[] {
  return Array.from({ length: count }, (_, i) =>
    createMockActivity({
      id: `act-${i + 1}`,
      name: `sessions/test-1/activities/act-${i + 1}`,
      description: `Activity ${i + 1}`,
      createTime: new Date(Date.UTC(2024, 0, 1, 0, i)).toISOString(),
    }),
  )
}
