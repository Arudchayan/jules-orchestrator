export type SnapshotDqInput = {
  julesSessionId: string | null
  state: string | null
  updateTime: Date | null
}

export type SnapshotDqSummary = {
  checked: number
  missingId: number
  missingState: number
  missingUpdateTime: number
}

export function summarizeSnapshotDq(rows: readonly SnapshotDqInput[]): SnapshotDqSummary {
  return rows.reduce<SnapshotDqSummary>(
    (summary, row) => ({
      checked: summary.checked + 1,
      missingId: summary.missingId + (row.julesSessionId ? 0 : 1),
      missingState: summary.missingState + (row.state ? 0 : 1),
      missingUpdateTime: summary.missingUpdateTime + (row.updateTime ? 0 : 1),
    }),
    { checked: 0, missingId: 0, missingState: 0, missingUpdateTime: 0 },
  )
}
