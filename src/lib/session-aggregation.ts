import type { Session } from "@/lib/jules-api";

export interface SessionsOverTimeDatum {
    date: string;
    sessions: number;
    completed: number;
    failed: number;
}

const DEFAULT_WINDOW_DAYS = 7;

interface SessionsOverTimeOptions {
    referenceDate?: Date;
    days?: number;
}

export function buildSessionsOverTimeSeries(
    sessions: Session[],
    { referenceDate = new Date(), days = DEFAULT_WINDOW_DAYS }: SessionsOverTimeOptions = {}
): SessionsOverTimeDatum[] {
    const buckets = Array.from({ length: days }, (_, index) => {
        const date = new Date(referenceDate);
        date.setDate(date.getDate() - (days - 1 - index));
        return {
            key: date.toDateString(),
            label: date.toLocaleDateString("en-US", { weekday: "short" }),
            sessions: 0,
            completed: 0,
            failed: 0,
        };
    });

    const indexByKey = new Map(buckets.map((bucket, index) => [bucket.key, index]));

    // Optimization: Calculate cutoff timestamp to avoid parsing dates for old sessions
    const cutoffDate = new Date(referenceDate);
    cutoffDate.setDate(cutoffDate.getDate() - (days - 1));
    cutoffDate.setHours(0, 0, 0, 0);
    const cutoffIso = cutoffDate.toISOString();

    sessions.forEach((session) => {
        if (session.createTime < cutoffIso) return;

        const created = new Date(session.createTime);
        const key = created.toDateString();
        const bucketIndex = indexByKey.get(key);

        if (bucketIndex !== undefined) {
            const bucket = buckets[bucketIndex];
            bucket.sessions += 1;
            if (session.state === "COMPLETED") bucket.completed += 1;
            if (session.state === "FAILED") bucket.failed += 1;
        }
    });

    return buckets.map(({ label, sessions, completed, failed }) => ({
        date: label,
        sessions,
        completed,
        failed,
    }));
}
