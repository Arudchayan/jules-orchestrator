import { Skeleton } from "@/components/ui/skeleton";

export function AuditLogListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading audit events">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col gap-3 rounded-xl border bg-card p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-[min(100%,28rem)]" />
            <Skeleton className="h-3 w-[min(100%,32rem)]" />
            <Skeleton className="h-3 w-[min(100%,20rem)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
