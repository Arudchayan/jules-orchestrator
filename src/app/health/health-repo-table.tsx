import { GitBranch } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { dateFormatter } from "./health-constants"
import type { SearchableRepo } from "./health-types"

export function HealthRepoTable({
  filteredRepos,
  searchQuery,
  onSelectRepo,
}: {
  filteredRepos: SearchableRepo[]
  searchQuery: string
  onSelectRepo: (owner: string, name: string) => void
}) {
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Repository</TableHead>
            <TableHead>Health Score</TableHead>
            <TableHead>Last Measured</TableHead>
            <TableHead className="w-[100px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredRepos.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="h-24 text-center">
                No repositories found matching &quot;{searchQuery}&quot;
              </TableCell>
            </TableRow>
          ) : (
            filteredRepos.map((r) => (
              <TableRow
                key={`${r.owner}/${r.name}`}
                className="cursor-pointer"
                onClick={() => onSelectRepo(r.owner, r.name)}
              >
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-muted-foreground" />
                    {r.owner}/{r.name}
                  </div>
                </TableCell>
                <TableCell>
                  {r.latestScore !== null ? (
                    <span
                      className={`font-bold ${
                        r.latestScore >= 80
                          ? "text-primary"
                          : r.latestScore >= 60
                            ? "text-accent"
                            : "text-destructive"
                      }`}
                    >
                      {r.latestScore}
                    </span>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {dateFormatter.format(Date.parse(r.lastMeasured))}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm">
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  )
}
