import { Spinner } from "@/components/ui/spinner"

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 rounded-xl border bg-card/40">
      <Spinner className="h-6 w-6" />
      <p className="text-sm text-muted-foreground">Loading workspace...</p>
    </div>
  )
}
