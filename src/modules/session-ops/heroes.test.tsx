import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { Session } from "@/modules/jules-bridge"
import {
  CompletedHero,
  FailedHero,
  NeedsFeedbackHero,
  PlanApprovalHero,
} from "./heroes"

const baseSession: Session = {
  name: "sessions/session-123",
  id: "session-123",
  prompt: "Implement the requested change",
  title: "Session Ops foundation",
  state: "AWAITING_USER_FEEDBACK",
  url: "https://jules.example/sessions/session-123",
  createTime: "2026-07-25T05:00:00.000Z",
  updateTime: "2026-07-25T05:30:00.000Z",
}

describe("session-ops heroes", () => {
  it("renders a feedback hero with the latest Jules question and reply CTA", () => {
    render(
      <NeedsFeedbackHero
        session={baseSession}
        latestQuestion="Which branch should I target?"
        onReply={vi.fn()}
      />,
    )

    expect(screen.getByRole("heading", { name: /jules needs your feedback/i })).toBeInTheDocument()
    expect(screen.getByText("Which branch should I target?")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reply to jules/i })).toBeInTheDocument()
  })

  it("renders a plan approval hero with approve and reply CTAs", () => {
    const session = { ...baseSession, state: "AWAITING_PLAN_APPROVAL" as const }

    render(
      <PlanApprovalHero
        session={session}
        latestQuestion="Review the proposed plan before I start."
        onApprove={vi.fn()}
        onReply={vi.fn()}
      />,
    )

    expect(screen.getByRole("heading", { name: /approve the plan to start work/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /approve plan/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reply with changes/i })).toBeInTheDocument()
  })

  it("renders a failed hero with the failure reason and retry CTA", () => {
    const session = { ...baseSession, state: "FAILED" as const }

    render(<FailedHero session={session} failReason="Tests failed after retrying." />)

    expect(screen.getByRole("heading", { name: /session failed/i })).toBeInTheDocument()
    expect(screen.getByText(/taxonomy: tests/i)).toBeInTheDocument()
    expect(screen.getByText("Tests failed after retrying.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /retry session/i })).toHaveAttribute(
      "href",
      "https://jules.arudchayan.com/sessions/new?retry=session-123",
    )
  })

  it("emphasizes the pull request for completed sessions when present", () => {
    const session = { ...baseSession, state: "COMPLETED" as const }

    render(
      <CompletedHero
        session={session}
        prUrl="https://github.com/example/repo/pull/42"
      />,
    )

    expect(screen.getByRole("heading", { name: /session completed/i })).toBeInTheDocument()
    expect(screen.getByText(/pull request is ready/i)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /open pull request/i })).toHaveAttribute(
      "href",
      "https://github.com/example/repo/pull/42",
    )
    expect(screen.getByRole("link", { name: /create follow-up/i })).toHaveAttribute(
      "href",
      "/sessions/new",
    )
  })

  it("keeps Open in Jules and follow-up actions for completed sessions with a URL", () => {
    const session = { ...baseSession, state: "COMPLETED" as const }

    render(<CompletedHero session={session} />)

    expect(screen.getByRole("link", { name: /open in jules/i })).toHaveAttribute(
      "href",
      baseSession.url,
    )
    expect(screen.getByRole("link", { name: /create follow-up/i })).toHaveAttribute(
      "href",
      "/sessions/new",
    )
  })

  it("still offers Create follow-up when a completed session has no URL or PR", () => {
    const session = { ...baseSession, state: "COMPLETED" as const, url: "" }

    render(<CompletedHero session={session} />)

    expect(screen.getByRole("link", { name: /create follow-up/i })).toHaveAttribute(
      "href",
      "/sessions/new",
    )
  })
})
