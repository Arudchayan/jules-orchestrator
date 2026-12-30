// Native cookie helpers

// Jules API Configuration and Types

const JULES_API_BASE = "https://jules.googleapis.com/v1alpha";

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

type SessionState =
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

interface PullRequest {
    url: string;
    title: string;
    description: string;
    author?: string;
    status?: string;
    createdAt?: string;
    updatedAt?: string;
}

interface SourceContext {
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

interface GitHubRepo {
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

interface PlanStep {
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

interface ChangeSet {
    source: string;
    gitPatch?: {
        baseCommitId: string;
        unidiffPatch: string;
        suggestedCommitMessage: string;
    };
}

interface BashOutput {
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
        const RETRY_DELAYS = [0, 1000, 2000];
        let lastError: unknown;

        for (let attempt = 0; attempt < RETRY_DELAYS.length; attempt++) {
            if (attempt > 0) {
                await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt]));
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30_000);

            try {
                const response = await fetch(`${JULES_API_BASE}${endpoint}`, {
                    ...options,
                    signal: controller.signal,
                    headers: {
                        "x-goog-api-key": this.apiKey,
                        "Content-Type": "application/json",
                        ...options.headers,
                    },
                });

                if (typeof window !== "undefined" && response.headers && typeof response.headers.get === 'function') {
                    const remaining = response.headers.get("X-RateLimit-Remaining");
                    const reset = response.headers.get("X-RateLimit-Reset");
                    if (remaining !== null && reset !== null) {
                        import("./store").then(({ useAppStore }) => {
                            useAppStore.getState().setRateLimit(Number(remaining), Number(reset));
                        });
                    }
                }

                if (!response.ok) {
                    const error = await response.text();
                    if (response.status >= 400 && response.status < 500) {
                        throw new JulesApiError(response.status, error);
                    }
                    lastError = new JulesApiError(response.status, error);
                    continue;
                }

                return response.json();
            } catch (err) {
                if (err instanceof JulesApiError) throw err;
                lastError = err;
            } finally {
                clearTimeout(timeoutId);
            }
        }

        throw lastError;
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
let currentApiKey: string | null = null;

const COOKIE_NAME = "jules_api_key";

function getCookie(name: string): string | null {
    if (typeof document === "undefined" || !document.cookie) return null;
    const prefix = `${name}=`;
    for (const cookie of document.cookie.split("; ")) {
        if (cookie.startsWith(prefix)) {
            return decodeURIComponent(cookie.slice(prefix.length));
        }
    }
    return null;
}

function setCookie(name: string, value: string, days = 30) {
    if (typeof document === "undefined") return;
    const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; Expires=${expires}; Path=/; SameSite=Strict${secure}`;
}

function removeCookie(name: string) {
    if (typeof document === "undefined") return;
    document.cookie = `${name}=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Strict`;
}

function persistApiKey(key: string) {
    setCookie(COOKIE_NAME, key);
    window.localStorage.setItem(COOKIE_NAME, key);
}

export function getJulesClient(): JulesClient | null {
    if (typeof window === "undefined") return null;

    if (!currentApiKey) {
        const storedKey = getCookie(COOKIE_NAME);
        if (storedKey) {
            currentApiKey = storedKey;
        } else {
            const legacyStoredKey = window.localStorage.getItem(COOKIE_NAME);
            if (legacyStoredKey) {
                currentApiKey = legacyStoredKey;
                setCookie(COOKIE_NAME, legacyStoredKey);
            }
        }
    }

    if (!currentApiKey) return null;

    if (!clientInstance) {
        clientInstance = new JulesClient(currentApiKey);
    }
    return clientInstance;
}

/** Dispatched on same-tab persist after `setApiKey` / `clearApiKey` (browser only). */
export const JULES_API_KEY_CHANGED_EVENT = "jules:api-key-changed" as const;

function dispatchApiKeyChanged() {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(JULES_API_KEY_CHANGED_EVENT));
}

export function setApiKey(key: string) {
    if (typeof window === "undefined") return;
    currentApiKey = key;
    persistApiKey(key);
    clientInstance = new JulesClient(key);
    dispatchApiKeyChanged();
}

export function clearApiKey() {
    if (typeof window === "undefined") return;
    currentApiKey = null;
    removeCookie(COOKIE_NAME);
    window.localStorage.removeItem(COOKIE_NAME);
    clientInstance = null;
    dispatchApiKeyChanged();
}

export function hasApiKey(): boolean {
    if (typeof window === "undefined") return false;
    if (currentApiKey) return true;

    const storedKey = getCookie(COOKIE_NAME);
    if (storedKey) {
        currentApiKey = storedKey;
        return true;
    }

    const legacyStoredKey = window.localStorage.getItem(COOKIE_NAME);
    if (legacyStoredKey) {
        currentApiKey = legacyStoredKey;
        setCookie(COOKIE_NAME, legacyStoredKey);
        return true;
    }

    return false;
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
