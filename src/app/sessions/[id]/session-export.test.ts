import { describe, expect, it, vi } from "vitest";
import type { Session } from "@/modules/jules-bridge";
import { copyTextToClipboard, formatSessionAsJson } from "./session-export";

const mockSession: Session = {
    name: "sessions/abc123",
    id: "abc123",
    prompt: "Generate a demo export.",
    title: "Export Demo",
    state: "IN_PROGRESS",
    url: "https://example.com/sessions/abc123",
    createTime: "2024-05-01T12:00:00Z",
    updateTime: "2024-05-01T12:30:00Z",
};

describe("formatSessionAsJson", () => {
    it("formats session details as pretty JSON", () => {
        const formatted = formatSessionAsJson(mockSession);

        expect(formatted).toBe(
            JSON.stringify(
                {
                    id: "abc123",
                    name: "sessions/abc123",
                    title: "Export Demo",
                    prompt: "Generate a demo export.",
                    state: "IN_PROGRESS",
                    url: "https://example.com/sessions/abc123",
                    createTime: "2024-05-01T12:00:00Z",
                    updateTime: "2024-05-01T12:30:00Z",
                    outputs: null,
                    sourceContext: null,
                },
                null,
                2
            )
        );
    });

    it("redacts secret-like values from exported artifacts", () => {
        const formatted = formatSessionAsJson({
            ...mockSession,
            prompt: "Use token ghp_abcdefghijklmnopqrstuvwxyzABCDEFGHIJ for debugging.",
        });

        expect(formatted).toContain("[REDACTED_SECRET]");
        expect(formatted).not.toContain("ghp_abcdefghijklmnopqrstuvwxyzABCDEFGHIJ");
    });

    it("preserves 40-character hashes in exported artifacts", () => {
        const sha1 = "a".repeat(40);
        const formatted = formatSessionAsJson({
            ...mockSession,
            prompt: `Commit ${sha1} reviewed.`,
        });

        expect(formatted).toContain(sha1);
        expect(formatted).not.toContain("[REDACTED_SECRET]");
    });
});

describe("copyTextToClipboard", () => {
    it("writes text to the clipboard adapter", async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);

        await copyTextToClipboard("hello", { writeText });

        expect(writeText).toHaveBeenCalledWith("hello");
    });

    it("throws when clipboard is not available", async () => {
        await expect(copyTextToClipboard("hello", undefined)).rejects.toThrow(
            "Clipboard not available"
        );
    });
});
