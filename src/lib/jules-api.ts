// Jules API Configuration and Types

export const JULES_API_BASE = "https://jules.googleapis.com/v1alpha";

// Types
export interface Session {
    name: string;
    id?: string;
    prompt: string;
    title?: string;
    state: SessionState;
    url: string;
    createTime: string;
    updateTime: string;
    outputs?: SessionOutput[];
    sourceContext?: SourceContext;
}

export type SessionState =
    | "STATE_UNSPECIFIED"
    | "QUEUED"
    | "PLANNING"
    | "AWAITING_PLAN_APPROVAL"
    | "AWAITING_USER_FEEDBACK"
    | "IN_PROGRESS"
    | "PAUSED"
    | "COMPLETED"
    | "FAILED";

export interface SessionOutput {
    pullRequest?: PullRequest;
}

export interface PullRequest {
    url: string;
    title: string;
    description: string;
    author?: string;
    status?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SourceContext {
    source: string;
    githubRepoContext?: {
        startingBranch: string;
    };
}

export interface Source {
    name: string;
    id: string;
    githubRepo?: GitHubRepo;
}

export interface GitHubRepo {
    owner: string;
    repo: string;
    isPrivate: boolean;
    defaultBranch?: { displayName: string };
    branches?: { displayName: string }[];
}

export interface Activity {
    name: string;
    id: string;
    originator: "user" | "agent" | "system";
    description: string;
    createTime: string;
    artifacts?: Artifact[];
    planGenerated?: { plan: Plan };
    planApproved?: { planId: string };
    userMessaged?: { userMessage: string };
    agentMessaged?: { agentMessage: string };
    progressUpdated?: { title: string; description: string };
    sessionCompleted?: Record<string, never>;
    sessionFailed?: { reason: string };
}

export interface Plan {
    id: string;
    steps: PlanStep[];
    createTime: string;
}

export interface PlanStep {
    id: string;
    index: number;
    title: string;
    description: string;
}

export interface Artifact {
    changeSet?: ChangeSet;
    bashOutput?: BashOutput;
    media?: Media;
}

export interface ChangeSet {
    source: string;
    gitPatch?: {
        baseCommitId: string;
        unidiffPatch: string;
        suggestedCommitMessage: string;
    };
}

export interface BashOutput {
    command: string;
    output: string;
    exitCode: number;
}

export interface Media {
    mimeType: string;
    data: string;
}

export class JulesApiError extends Error {
    status: number;
    body: string;

    constructor(status: number, body: string) {
        super(`Jules API Error: ${status} - ${body}`);
        this.name = "JulesApiError";
        this.status = status;
        this.body = body;
    }
}

// API Client
export class JulesClient {
    private apiKey: string;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }

    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const { outboundRateLimiter } = await import("./outbound-rate-limit");
        const maxRetries = 3;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            await outboundRateLimiter.waitForSlot("jules-api");
            const response = await fetch(`${JULES_API_BASE}${endpoint}`, {
                ...options,
                headers: {
                    "x-goog-api-key": this.apiKey,
                    "Content-Type": "application/json",
                    ...options.headers,
                },
            });

            if (response.status === 429) {
                const retryAfterHeader = response.headers.get("retry-after");
                const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : 0;
                const retryAfterMs = Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                    ? retryAfterSeconds * 1000
                    : 1000 * attempt;
                outboundRateLimiter.recordLimit("jules-api", retryAfterMs);

                if (attempt < maxRetries) {
                    await outboundRateLimiter.waitForSlot("jules-api");
                    continue;
                }
            }

            if (!response.ok) {
                const error = await response.text();
                throw new JulesApiError(response.status, error);
            }

            return response.json();
        }

        throw new JulesApiError(429, "Rate limit exceeded");
    }

    // Sessions
    async listSessions(pageSize = 30, pageToken?: string) {
        const params = new URLSearchParams({ pageSize: String(pageSize) });
        if (pageToken) params.set("pageToken", pageToken);
        return this.request<{ sessions: Session[]; nextPageToken?: string }>(
            `/sessions?${params}`
        );
    }

    async getSession(sessionId: string) {
        return this.request<Session>(`/${sessionId}`);
    }

    async createSession(data: {
        prompt: string;
        title?: string;
        sourceContext: SourceContext;
        requirePlanApproval?: boolean;
        automationMode?: "AUTO_CREATE_PR";
    }) {
        return this.request<Session>("/sessions", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async deleteSession(sessionId: string) {
        return this.request<void>(`/${sessionId}`, { method: "DELETE" });
    }

    async sendMessage(sessionId: string, prompt: string) {
        return this.request<void>(`/${sessionId}:sendMessage`, {
            method: "POST",
            body: JSON.stringify({ prompt }),
        });
    }

    async approvePlan(sessionId: string) {
        return this.request<void>(`/${sessionId}:approvePlan`, {
            method: "POST",
            body: JSON.stringify({}),
        });
    }

    async pauseSession(sessionId: string) {
        return this.request<void>(`/${sessionId}:pauseSession`, {
            method: "POST",
            body: JSON.stringify({}),
        });
    }

    async resumeSession(sessionId: string) {
        return this.request<void>(`/${sessionId}:resumeSession`, {
            method: "POST",
            body: JSON.stringify({}),
        });
    }

    // Activities
    async listActivities(sessionId: string, pageSize = 50, pageToken?: string) {
        const params = new URLSearchParams({ pageSize: String(pageSize) });
        if (pageToken) params.set("pageToken", pageToken);
        return this.request<{ activities: Activity[]; nextPageToken?: string }>(
            `/${sessionId}/activities?${params}`
        );
    }

    async getActivity(sessionId: string, activityId: string) {
        return this.request<Activity>(`/${sessionId}/activities/${activityId}`);
    }

    // Sources
    async listSources(pageSize = 30, filter?: string, pageToken?: string) {
        const params = new URLSearchParams({ pageSize: String(pageSize) });
        if (filter) params.set("filter", filter);
        if (pageToken) params.set("pageToken", pageToken);
        return this.request<{ sources: Source[]; nextPageToken?: string }>(
            `/sources?${params}`
        );
    }

    async getSource(sourceId: string) {
        return this.request<Source>(`/sources/${sourceId}`);
    }
}

// Singleton accessor
let clientInstance: JulesClient | null = null;

export function getJulesClient(): JulesClient | null {
    if (typeof window === "undefined") return null;

    const apiKey = localStorage.getItem("jules_api_key");
    if (!apiKey) return null;

    if (!clientInstance) {
        clientInstance = new JulesClient(apiKey);
    }
    return clientInstance;
}

export function setApiKey(key: string) {
    if (typeof window === "undefined") return;
    localStorage.setItem("jules_api_key", key);
    clientInstance = new JulesClient(key);
}

export function clearApiKey() {
    if (typeof window === "undefined") return;
    localStorage.removeItem("jules_api_key");
    clientInstance = null;
}

export function hasApiKey(): boolean {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("jules_api_key");
}

export function getSessionId(session: Session): string {
    if (session.id) return session.id;
    const parts = session.name.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? session.name;
}

export function getSourceId(source: Source): string {
    if (source.id) return source.id;
    const parts = source.name.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? source.name;
}
