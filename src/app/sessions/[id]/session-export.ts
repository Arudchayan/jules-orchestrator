import { getSessionId, type Session } from "@/lib/jules-api";

export type SessionExportPayload = {
    id: string;
    name: string;
    title: string | null;
    prompt: string;
    state: string;
    url: string;
    createTime: string;
    updateTime: string;
    outputs: Session["outputs"] | null;
    sourceContext: Session["sourceContext"] | null;
};

export function buildSessionExportPayload(session: Session): SessionExportPayload {
    return {
        id: getSessionId(session),
        name: session.name,
        title: session.title ?? null,
        prompt: session.prompt,
        state: session.state,
        url: session.url,
        createTime: session.createTime,
        updateTime: session.updateTime,
        outputs: session.outputs ?? null,
        sourceContext: session.sourceContext ?? null,
    };
}

export function formatSessionAsJson(session: Session): string {
    return JSON.stringify(buildSessionExportPayload(session), null, 2);
}

export function formatSessionAsMarkdown(session: Session): string {
    const payload = buildSessionExportPayload(session);

    return [
        `# ${payload.title ?? "Untitled Session"}`,
        "",
        `- **Session ID:** ${payload.id}`,
        `- **State:** ${payload.state}`,
        `- **Created:** ${new Date(payload.createTime).toLocaleString()}`,
        `- **Updated:** ${new Date(payload.updateTime).toLocaleString()}`,
        `- **URL:** ${payload.url}`,
        "",
        "## Prompt",
        "",
        payload.prompt || "_No prompt provided._",
    ].join("\n");
}

export function getSessionExportFilename(sessionId: string, now = new Date()): string {
    const timestamp = now.toISOString().replace(/[:.]/g, "-");
    return `session-${sessionId}-${timestamp}.json`;
}

export async function copyTextToClipboard(
    text: string,
    clipboard: Pick<Clipboard, "writeText"> | undefined = navigator.clipboard
): Promise<void> {
    if (!clipboard?.writeText) {
        throw new Error("Clipboard not available");
    }
    await clipboard.writeText(text);
}
