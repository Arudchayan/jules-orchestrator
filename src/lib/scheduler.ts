export interface CronSchedule {
    minutes: Set<number>;
    hours: Set<number>;
    days: Set<number>;
    months: Set<number>;
    weekdays: Set<number>;
}

const buildRange = (start: number, end: number, step: number) => {
    const values: number[] = [];
    for (let value = start; value <= end; value += step) {
        values.push(value);
    }
    return values;
};

const parseStep = (part: string): { rangePart: string; step: number } => {
    const [rangePart, stepPart] = part.split("/");
    const step = stepPart ? Number(stepPart) : 1;
    return { rangePart, step };
};

const buildRangeValues = (rangePart: string, min: number, max: number, step: number): number[] | null => {
    if (rangePart === "*") {
        return buildRange(min, max, step);
    }
    if (rangePart.includes("-")) {
        const [startRaw, endRaw] = rangePart.split("-");
        const start = Number(startRaw);
        const end = Number(endRaw);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
        return buildRange(start, end, step);
    }
    const value = Number(rangePart);
    if (!Number.isFinite(value)) return null;
    return [value];
};

const parseCronField = (field: string, min: number, max: number): Set<number> | null => {
    const values = new Set<number>();
    const parts = field.split(",");

    for (const part of parts) {
        const { rangePart, step } = parseStep(part);
        if (!Number.isFinite(step) || step <= 0) return null;

        const rangeValues = buildRangeValues(rangePart, min, max, step);
        if (rangeValues === null) return null;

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

const checkSchedule = (schedule: CronSchedule, date: Date): boolean => {
    return (
        schedule.minutes.has(date.getUTCMinutes()) &&
        schedule.hours.has(date.getUTCHours()) &&
        schedule.days.has(date.getUTCDate()) &&
        schedule.months.has(date.getUTCMonth() + 1) &&
        schedule.weekdays.has(date.getUTCDay())
    );
};

export const isDue = (cron: string, date: Date = new Date()) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return false;

    return checkSchedule(schedule, date);
};

const normalizeToMinute = (date: Date) => {
    const normalized = new Date(date);
    normalized.setUTCSeconds(0, 0);
    return normalized;
};

// Optimization: Look ahead 5 years max to prevent infinite loops
const MAX_LOOKAHEAD_YEARS = 5;

/**
 * Optimized helper to find next run given a pre-parsed schedule.
 * Avoids re-parsing the cron string.
 */
export const findNextRun = (schedule: CronSchedule, fromDate: Date): string | undefined => {
    let candidate = normalizeToMinute(fromDate);
    candidate = new Date(candidate.getTime() + 60000); // Start from next minute

    const endDate = new Date(candidate);
    endDate.setFullYear(endDate.getFullYear() + MAX_LOOKAHEAD_YEARS);

    while (candidate < endDate) {
        // 1. Check Month
        if (!schedule.months.has(candidate.getUTCMonth() + 1)) {
            candidate.setUTCMonth(candidate.getUTCMonth() + 1);
            candidate.setUTCDate(1);
            candidate.setUTCHours(0, 0, 0, 0);
            continue;
        }

        // 2. Check Day
        if (!schedule.days.has(candidate.getUTCDate()) || !schedule.weekdays.has(candidate.getUTCDay())) {
            candidate.setUTCDate(candidate.getUTCDate() + 1);
            candidate.setUTCHours(0, 0, 0, 0);
            continue;
        }

        // 3. Check Hour
        if (!schedule.hours.has(candidate.getUTCHours())) {
            candidate.setUTCHours(candidate.getUTCHours() + 1, 0, 0, 0);
            continue;
        }

        // 4. Check Minute
        if (!schedule.minutes.has(candidate.getUTCMinutes())) {
            candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
            continue;
        }

        return candidate.toISOString();
    }

    return undefined;
};

export const getNextRun = (cron: string, fromDate: Date) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return undefined;

    return findNextRun(schedule, fromDate);
};

/**
 * Optimized helper to find last run given a pre-parsed schedule.
 * Avoids re-parsing the cron string.
 */
export const findLastRun = (schedule: CronSchedule, fromDate: Date): string | undefined => {
    let candidate = normalizeToMinute(fromDate);
    candidate = new Date(candidate.getTime() - 60000); // Start from previous minute

    const endDate = new Date(candidate);
    endDate.setFullYear(endDate.getFullYear() - MAX_LOOKAHEAD_YEARS);

    while (candidate > endDate) {
        // 1. Check Month
        if (!schedule.months.has(candidate.getUTCMonth() + 1)) {
            // Go to last day of previous month
            candidate.setUTCDate(0);
            candidate.setUTCHours(23, 59, 0, 0);
            continue;
        }

        // 2. Check Day
        if (!schedule.days.has(candidate.getUTCDate()) || !schedule.weekdays.has(candidate.getUTCDay())) {
            candidate.setUTCDate(candidate.getUTCDate() - 1);
            candidate.setUTCHours(23, 59, 0, 0);
            continue;
        }

        // 3. Check Hour
        if (!schedule.hours.has(candidate.getUTCHours())) {
            candidate.setUTCHours(candidate.getUTCHours() - 1, 59, 0, 0);
            continue;
        }

        // 4. Check Minute
        if (!schedule.minutes.has(candidate.getUTCMinutes())) {
            candidate.setUTCMinutes(candidate.getUTCMinutes() - 1);
            continue;
        }

        return candidate.toISOString();
    }

    return undefined;
};

export const getLastRun = (cron: string, fromDate: Date) => {
    const schedule = parseCronExpression(cron);
    if (!schedule) return undefined;

    return findLastRun(schedule, fromDate);
};

export const getNextRuns = (cron: string, count: number = 5, fromDate: Date = new Date()): string[] => {
    const runs: string[] = [];

    // Parse once to validate and reuse
    const schedule = parseCronExpression(cron);
    if (!schedule) return [];

    let current = fromDate;

    for (let i = 0; i < count; i++) {
        // Optimization: Use findNextRun with pre-parsed schedule
        // This avoids re-parsing the cron string 'count' times
        const next = findNextRun(schedule, current);
        if (!next) break;
        runs.push(next);
        current = new Date(next);
    }

    return runs;
};
