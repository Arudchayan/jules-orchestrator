// Storage size limits to prevent localStorage quota issues
import { logger } from "@/lib/client-logger";
export const MAX_STORE_SIZE_BYTES = 4 * 1024 * 1024; // 4MB limit (5MB is browser max)
export const MAX_WORKFLOWS = 100;
export const MAX_TEMPLATES = 50;
export const MAX_SKILLS = 50;
export const MAX_RUNBOOKS = 100;

let checkStorageTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Checks if the state is within storage size limits
 * Logs a warning if approaching limit
 *
 * Optimization: Debounced by caller to prevent synchronous JSON.stringify blocking the main thread
 * during rapid state updates.
 */
export function checkStorageSize(state: unknown): void {
    try {
        const serialized = JSON.stringify(state);
        const sizeBytes = new Blob([serialized]).size;
        const percentUsed = (sizeBytes / MAX_STORE_SIZE_BYTES) * 100;

        if (sizeBytes > MAX_STORE_SIZE_BYTES * 0.8) {
            logger.warn(
                `[Store] Storage usage at ${percentUsed.toFixed(1)}% (${(sizeBytes / 1024 / 1024).toFixed(2)}MB). ` +
                `Consider cleaning up old workflows/skills.`
            );
        }
    } catch {
        // Silently fail if size check errors
    }
}

export function enqueueDebouncedStorageSizeCheck(state: unknown): void {
    if (checkStorageTimeout) {
        clearTimeout(checkStorageTimeout);
    }

    checkStorageTimeout = setTimeout(() => {
        checkStorageSize(state);
        checkStorageTimeout = null;
    }, 2000);
    checkStorageTimeout.unref?.();
}
