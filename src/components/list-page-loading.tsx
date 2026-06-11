import { Skeleton } from "@/components/ui/skeleton"

export default function ListPageLoading() {
  return (
    <div
      className="flex min-h-[50vh] flex-col gap-4 rounded-xl border bg-card/40 p-6"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <div className="mt-4 space-y-3">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </div>
  )
}
