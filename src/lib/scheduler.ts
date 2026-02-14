export interface CronSchedule {
    minutes: Set<number>;
    hours: Set<number>;
    days: Set<number>;
    months: Set<number>;
    weekdays: Set<number>;
}

const MINUTES_IN_YEAR = 525600;

const buildRange = (start: number, end: number, step: number) => {
    const values: number[] = [];
    for (let value = start; value <= end; value += step) {
        values.push(value);
    }
    return values;
};

const parseCronField = (field: string, min: number, max: number): Set<number> | null => {
    const values = new Set<number>();
    const parts = field.split(",");

    for (const part of parts) {
        const [rangePart, stepPart] = part.split("/");
        const step = stepPart ? Number(stepPart) : 1;
        if (!Number.isFinite(step) || step <= 0) return null;

        let rangeValues: number[] = [];
        if (rangePart === "*") {
            rangeValues = buildRange(min, max, step);
        } else if (rangePart.includes("-")) {
            const [startRaw, endRaw] = rangePart.split("-");
            const start = Number(startRaw);
            const end = Number(endRaw);
            if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
            rangeValues = buildRange(start, end, step);
        } else {
            const value = Number(rangePart);
            if (!Number.isFinite(value)) return null;
            rangeValues = [value];
        }

        for (const value of rangeValues) {
            if (value < min || value > max) continue;
            values.add(value);
        }
    }

    return values.size > 0 ? values : null;
};

export const parseCronExpression = (cron: string): CronSchedule | null => {
    const parts = cron.trim().split(/\s+/);
    if (parts.length !== 5) return null;

    const minutes = parseCronField(parts[0], 0, 59);
    const hours = parseCronField(parts[1], 0, 23);
    const days = parseCronField(parts[2], 1, 31);
    const months = parseCronField(parts[3], 1, 12);
    const weekdays = parseCronField(parts[4], 0, 6);

    if (!minutes || !hours || !days || !months || !weekdays) return null;

    return { minutes, hours, days, months, weekdays };
};

export const checkSchedule = (schedule: CronSchedule, date: Date): boolean => {
    return (
        schedule.minutes.has(date.getMinutes()) &&
        schedule.hours.has(date.getHours()) &&
        schedule.days.has(date.getDate()) &&
        schedule.months.has(date.getMonth() + 1) &&
        schedule.weekdays.has(date.getDay())
    );
};

export const isDue = (cron: string, date: Date = new Date()) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return false;

    return checkSchedule(schedule, date);
};

const normalizeToMinute = (date: Date) => {
    const normalized = new Date(date);
    normalized.setSeconds(0, 0);
    return normalized;
};

export const getNextRun = (cron: string, fromDate: Date) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return undefined;

    let candidate = normalizeToMinute(fromDate);
    candidate = new Date(candidate.getTime() + 60000);

    for (let i = 0; i < MINUTES_IN_YEAR; i += 1) {
        if (checkSchedule(schedule, candidate)) {
            return candidate.toISOString();
        }
        candidate = new Date(candidate.getTime() + 60000);
    }

    return undefined;
};

export const getLastRun = (cron: string, fromDate: Date) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return undefined;

    let candidate = normalizeToMinute(fromDate);
    candidate = new Date(candidate.getTime() - 60000);

    for (let i = 0; i < MINUTES_IN_YEAR; i += 1) {
        if (checkSchedule(schedule, candidate)) {
            return candidate.toISOString();
        }
        candidate = new Date(candidate.getTime() - 60000);
    }

    return undefined;
};

export const getNextRuns = (cron: string, count: number = 5, fromDate: Date = new Date()): string[] => {
    const runs: string[] = [];

    // Parse once to validate
    const schedule = parseCronExpression(cron);
    if (!schedule) return [];

    let current = fromDate;

    // To reuse the optimized loop, we can just call getNextRun inside the loop.
    // However, calling getNextRun repeatedly will re-parse the cron expression.
    // Optimization: We could pass the schedule to getNextRun if we refactored it further.
    // For now, given count is small (e.g., 5), reparsing 5 times is negligible compared to the loop optimization we already did (parsing once per call instead of once per minute).

    // Actually, we can implement an internal helper that takes the schedule
    const findNext = (sched: CronSchedule, from: Date): Date | undefined => {
        let candidate = normalizeToMinute(from);
        candidate = new Date(candidate.getTime() + 60000);

        for (let i = 0; i < MINUTES_IN_YEAR; i += 1) {
            if (checkSchedule(sched, candidate)) {
                return candidate;
            }
            candidate = new Date(candidate.getTime() + 60000);
        }
        return undefined;
    };

    for (let i = 0; i < count; i++) {
        const next = findNext(schedule, current);
        if (!next) break;
        runs.push(next.toISOString());
        current = next;
    }

    return runs;
};
