import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// DOM-only mocks (matchMedia, localStorage) — skipped in the node environment,
// which API route tests use (jsdom's AbortController clashes with undici's
// Request brand check on Node >= 24).
if (typeof window !== "undefined") {
    // Mock window.matchMedia
    Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    });

// Mock crypto.randomUUID
Object.defineProperty(globalThis, "crypto", {
    value: {
        randomUUID: () => `${Math.random().toString(36).substring(2)}-${Date.now()}`,
    },
});

    // Mock localStorage
    const localStorageMock = {
        getItem: vi.fn(),
        setItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn(),
    };
    Object.defineProperty(window, "localStorage", {
        value: localStorageMock,
    });
}
