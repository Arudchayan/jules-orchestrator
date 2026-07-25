import { INBOX_COLUMNS, type InboxColumn, type InboxView } from "./types"

export const INBOX_SAVED_VIEWS_STORAGE_KEY = "jules-orchestrator-inbox-saved-views"

export type SavedView = {
  id: string
  name: string
  view: InboxView
  column: InboxColumn | null
  repo: string | null
}

type SavedViewOptions = {
  id?: string
  name?: string
}

type SavedViewStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

function isInboxView(value: string | null): value is InboxView {
  return value === "list" || value === "kanban"
}

function isInboxColumn(value: string | null): value is InboxColumn {
  return INBOX_COLUMNS.includes(value as InboxColumn)
}

function resolveStorage(storage?: SavedViewStorage): SavedViewStorage | null {
  if (storage) return storage
  if (typeof window === "undefined") return null
  return window.localStorage
}

function parseQuery(query: string | URLSearchParams): URLSearchParams {
  if (typeof query !== "string") return new URLSearchParams(query)
  return new URLSearchParams(query.startsWith("?") ? query.slice(1) : query)
}

function isSavedView(value: unknown): value is SavedView {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false
  }

  const candidate = value as Partial<SavedView>
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === "string" &&
    candidate.name.trim().length > 0 &&
    (candidate.view === "list" || candidate.view === "kanban") &&
    (candidate.column === null || INBOX_COLUMNS.includes(candidate.column as InboxColumn)) &&
    (candidate.repo === undefined || candidate.repo === null || typeof candidate.repo === "string")
  )
}

function normalizeSavedView(savedView: SavedView): SavedView {
  return {
    ...savedView,
    repo: savedView.repo?.trim() || null,
  }
}

export function decodeInboxQueryToSavedView(
  query: string | URLSearchParams,
  options: SavedViewOptions = {},
): SavedView {
  const params = parseQuery(query)
  const viewParam = params.get("view")
  const columnParam = params.get("column")
  const repoParam = params.get("repo")

  return {
    id: options.id ?? "current",
    name: options.name ?? "Current inbox",
    view: isInboxView(viewParam) ? viewParam : "list",
    column: isInboxColumn(columnParam) ? columnParam : null,
    repo: repoParam?.trim() || null,
  }
}

export function encodeSavedViewToInboxQuery(savedView: SavedView): string {
  const params = new URLSearchParams()
  if (savedView.view !== "list") {
    params.set("view", savedView.view)
  }
  if (savedView.column) {
    params.set("column", savedView.column)
  }
  if (savedView.repo) {
    params.set("repo", savedView.repo)
  }
  return params.toString()
}

export function loadSavedViews(storage?: SavedViewStorage): SavedView[] {
  const resolvedStorage = resolveStorage(storage)
  if (!resolvedStorage) return []

  const raw = resolvedStorage.getItem(INBOX_SAVED_VIEWS_STORAGE_KEY)
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isSavedView).map(normalizeSavedView)
  } catch {
    return []
  }
}

export function saveSavedViews(
  savedViews: readonly SavedView[],
  storage?: SavedViewStorage,
): SavedView[] {
  const resolvedStorage = resolveStorage(storage)
  const normalized = savedViews.filter(isSavedView).map(normalizeSavedView)
  if (!resolvedStorage) return normalized

  if (normalized.length === 0) {
    resolvedStorage.removeItem(INBOX_SAVED_VIEWS_STORAGE_KEY)
  } else {
    resolvedStorage.setItem(INBOX_SAVED_VIEWS_STORAGE_KEY, JSON.stringify(normalized))
  }

  return normalized
}

export function upsertSavedView(
  savedView: SavedView,
  storage?: SavedViewStorage,
): SavedView[] {
  const existing = loadSavedViews(storage)
  const index = existing.findIndex((item) => item.id === savedView.id)
  const next =
    index === -1
      ? [...existing, savedView]
      : existing.map((item) => (item.id === savedView.id ? savedView : item))
  return saveSavedViews(next, storage)
}

export function deleteSavedView(id: string, storage?: SavedViewStorage): SavedView[] {
  const next = loadSavedViews(storage).filter((savedView) => savedView.id !== id)
  return saveSavedViews(next, storage)
}
