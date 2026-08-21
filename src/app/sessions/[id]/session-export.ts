import { getSessionId, type Session } from "@/modules/jules-bridge";
import { redactArtifactSecrets } from "@/lib/integrations/security/secret-scanning";

// Optimization: Shared formatters to prevent parsing locale repeatedly
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
})

type SessionExportPayload = {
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

function buildSessionExportPayload(session: Session): SessionExportPayload {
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
    return redactArtifactSecrets(JSON.stringify(buildSessionExportPayload(session), null, 2));
}

export function formatSessionAsMarkdown(session: Session): string {
    const payload = buildSessionExportPayload(session);

    return redactArtifactSecrets([
        `# ${payload.title ?? "Untitled Session"}`,
        "",
        `- **Session ID:** ${payload.id}`,
        `- **State:** ${payload.state}`,
        `- **Created:** ${dateTimeFormatter.format(Date.parse(payload.createTime))}`,
        `- **Updated:** ${dateTimeFormatter.format(Date.parse(payload.updateTime))}`,
        `- **URL:** ${payload.url}`,
        "",
        "## Prompt",
        "",
        payload.prompt || "_No prompt provided._",
    ].join("\n"));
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
