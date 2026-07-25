import { describe, expect, it } from "vitest"

import {
  decodeInboxQueryToSavedView,
  deleteSavedView,
  encodeSavedViewToInboxQuery,
  loadTeamSpaces,
  loadSavedViews,
  saveSavedViews,
  saveTeamSpaces,
  upsertTeamSpace,
  upsertSavedView,
  type SavedView,
  type TeamSpace,
} from "./saved-views"

class MemoryStorage implements Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  private readonly data = new Map<string, string>()

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }
}

describe("inbox saved views", () => {
  it("decodes inbox query params into a normalized saved view", () => {
    expect(
      decodeInboxQueryToSavedView("view=kanban&column=needs_you&repo=acme%2Fapp", {
        id: "mine",
        name: "Needs review",
      }),
    ).toEqual({
      id: "mine",
      name: "Needs review",
      view: "kanban",
      column: "needs_you",
      repo: "acme/app",
    })
  })

  it("falls back to the default inbox query shape for invalid params", () => {
    expect(decodeInboxQueryToSavedView("view=grid&column=unknown")).toEqual({
      id: "current",
      name: "Current inbox",
      view: "list",
      column: null,
      repo: null,
    })
  })

  it("encodes saved views back to canonical inbox query params", () => {
    expect(
      encodeSavedViewToInboxQuery({
        id: "running",
        name: "Running",
        view: "list",
        column: "running",
        repo: "acme/app",
      }),
    ).toBe("column=running&repo=acme%2Fapp")

    expect(
      encodeSavedViewToInboxQuery({
        id: "kanban",
        name: "Kanban",
        view: "kanban",
        column: null,
        repo: null,
      }),
    ).toBe("view=kanban")
  })

  it("loads, saves, upserts, and deletes saved views from storage", () => {
    const storage = new MemoryStorage()
    const first: SavedView = {
      id: "needs-you",
      name: "Needs you",
      view: "list",
      column: "needs_you",
      repo: null,
    }
    const updated: SavedView = {
      ...first,
      name: "Needs attention",
      view: "kanban",
    }

    saveSavedViews([first], storage)
    expect(loadSavedViews(storage)).toEqual([first])

    expect(upsertSavedView(updated, storage)).toEqual([updated])
    expect(loadSavedViews(storage)).toEqual([updated])

    expect(deleteSavedView("needs-you", storage)).toEqual([])
    expect(loadSavedViews(storage)).toEqual([])
  })

  it("returns an empty list for malformed storage", () => {
    const storage = new MemoryStorage()
    storage.setItem("jules-orchestrator-inbox-saved-views", "{")

    expect(loadSavedViews(storage)).toEqual([])
  })

  it("loads, saves, and upserts team spaces with repo sets and watches", () => {
    const storage = new MemoryStorage()
    const space: TeamSpace = {
      id: "space-acme",
      name: "Acme app",
      repoFilters: ["acme/app", " acme/api "],
      watches: ["NeedsYou", "failed"],
    }

    expect(saveTeamSpaces([space], storage)).toEqual([
      {
        id: "space-acme",
        name: "Acme app",
        repoFilters: ["acme/app", "acme/api"],
        watches: ["NeedsYou", "failed"],
      },
    ])
    expect(loadTeamSpaces(storage)).toHaveLength(1)

    expect(
      upsertTeamSpace(
        {
          ...space,
          repoFilters: ["acme/docs"],
          watches: ["review"],
        },
        storage,
      ),
    ).toEqual([
      {
        id: "space-acme",
        name: "Acme app",
        repoFilters: ["acme/docs"],
        watches: ["review"],
      },
    ])
  })
})
