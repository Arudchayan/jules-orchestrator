import { render } from "@testing-library/react"
import type React from "react"
import { describe, expect, it, vi } from "vitest"

import { CompletedHero, FailedHero, NeedsFeedbackHero, PlanApprovalHero } from "./heroes"

vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    asChild,
    variant,
    ...props
  }: React.PropsWithChildren<Record<string, unknown>>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}))

vi.mock("@/components/ui/card", () => ({
  Card: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <section {...props}>{children}</section>
  ),
  CardContent: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <div {...props}>{children}</div>
  ),
}))

const session = {
  id: "session-1",
  name: "sessions/session-1",
  title: "Fix failing tests",
  prompt: "Fix tests",
  state: "AWAITING_USER_FEEDBACK",
  url: "https://jules.example/session-1",
  createTime: "2026-07-25T06:00:00.000Z",
  updateTime: "2026-07-25T06:05:00.000Z",
}

describe("session ops heroes", () => {
  it("matches the hero workshop snapshot", () => {
    const { container } = render(
      <div>
        <NeedsFeedbackHero session={session} latestQuestion="Which branch should I use?" />
        <PlanApprovalHero session={{ ...session, state: "AWAITING_PLAN_APPROVAL" }} />
        <FailedHero session={{ ...session, state: "FAILED" }} failReason="vitest failed" />
        <CompletedHero
          session={{ ...session, state: "COMPLETED" }}
          prUrl="https://github.com/acme/app/pull/42"
        />
      </div>,
    )

    expect(container).toMatchSnapshot()
  })
})
