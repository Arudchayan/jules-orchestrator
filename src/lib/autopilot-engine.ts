import { type Session, type Activity } from "./jules-api";
import { type AutopilotTask } from "./autopilot";
import { type GeminiClient } from "./gemini";

/**
 * Polls the status of running sessions and updates the task status accordingly.
 */
export async function pollRunningSessions(
    history: AutopilotTask[],
    sessionMap: Map<string, Session>,
    julesClient: any,
    addLog: (msg: string) => void
): Promise<{ newHistory: AutopilotTask[]; historyUpdated: boolean }> {
    const runningTasks = history.filter(t => t.status === "running");
    if (runningTasks.length === 0) return { newHistory: history, historyUpdated: false };

    let historyUpdated = false;
    const newHistory = [...history];

    for (const task of runningTasks) {
        if (!task.sessionId) continue;
        try {
            const sessionId = task.sessionId.includes("/") ? task.sessionId : `sessions/${task.sessionId}`;

            // Optimization: Check if session is already in the fetched list
            let session = sessionMap.get(sessionId);

            // If not in the list (e.g. older than 50 sessions), fetch individually
            if (!session) {
                session = await julesClient.getSession(sessionId);
            }
            if (!session) continue;

            if (session && session.state === "COMPLETED") {
                const index = newHistory.findIndex(t => t.id === task.id);
                if (index !== -1) {
                    newHistory[index] = { ...task, status: "completed" };
                    historyUpdated = true;
                    addLog(`Task completed: ${task.title}`);
                }
            } else if (session && session.state === "FAILED") {
                const index = newHistory.findIndex(t => t.id === task.id);
                if (index !== -1) {
                    newHistory[index] = { ...task, status: "failed" };
                    historyUpdated = true;
                    addLog(`Task failed: ${task.title}`);
                }
            }
        } catch (e) {
            console.error("Failed to poll session", task.sessionId, e);
        }
    }

    return { newHistory, historyUpdated };
}

/**
 * Handles the repository analysis phase.
 */
export async function handleAnalysisPhase(
    julesClient: any,
    sourceContext: any,
    analysisSessionId: string | null,
    addLog: (msg: string) => void,
    set: (state: any) => void
): Promise<boolean> {
    if (!analysisSessionId) {
        // Start Analysis
        addLog("Starting repository analysis...");
        try {
            const session = await julesClient.createSession({
                prompt: "Perform a DEEP ANALYSIS of this repository. 1. List all files recursively (excluding node_modules). 2. Read README.md, package.json, and AGENTS.md. 3. Summarize Tech Stack, File Structure, and Key Patterns. Output a COMPREHENSIVE report.",
                title: "[Auto-Analysis] Repository Context",
                sourceContext,
                requirePlanApproval: false,
                automationMode: undefined // Default mode for analysis
            });
            set({ analysisSessionId: session.name });
        } catch (e) {
            addLog(`Analysis start failed: ${e}`);
            set({ isActive: false });
        }
        return true; // Analysis started, wait for next tick
    } else {
        // Poll Analysis
        try {
            const sessionId = analysisSessionId.includes("/") ? analysisSessionId : `sessions/${analysisSessionId}`;
            const session = await julesClient.getSession(sessionId);
            if (!session) return true;
            if (session.state === "COMPLETED") {
                addLog("Analysis completed. Retrieving summary...");
                const { activities } = await julesClient.listActivities(sessionId);
                // Find the last agent message or useful output
                const lastMessage = activities
                    .filter((a: Activity) => a.agentMessaged)
                    .sort((a: Activity, b: Activity) => (b.createTime > a.createTime ? 1 : b.createTime < a.createTime ? -1 : 0))[0];

                if (lastMessage?.agentMessaged?.agentMessage) {
                    set({ repoSummary: lastMessage.agentMessaged.agentMessage, analysisSessionId: null });
                    addLog("Repository summary acquired.");
                } else {
                    // Fallback if no message found
                    set({ repoSummary: "Analysis completed but no summary found.", analysisSessionId: null });
                }
            } else if (session.state === "FAILED") {
                addLog("Analysis failed. Proceeding without context.");
                set({ repoSummary: "Analysis failed.", analysisSessionId: null });
            }
            // If still running or failed, we return true to indicate we are still in analysis phase (or just finished it)
            return true;
        } catch (e) {
            addLog(`Analysis polling failed: ${e}`);
            return true;
        }
    }
}

/**
 * Processes the next task in the queue.
 */
export async function processNextTask(
    task: AutopilotTask,
    remainingQueue: AutopilotTask[],
    julesClient: any,
    sourceContext: any,
    historyLimit: number,
    addLog: (msg: string) => void,
    set: (state: any) => void
): Promise<void> {
    addLog(`Starting task: ${task.title}`);

    try {
        // Create Session
        const session = await julesClient.createSession({
            prompt: task.prompt,
            title: `[Auto] ${task.title}`,
            sourceContext,
            requirePlanApproval: false, // Autopilot implies autonomy!
            automationMode: "AUTO_CREATE_PR"
        });

        const updatedTask: AutopilotTask = {
            ...task,
            status: "running",
            sessionId: session.name, // Handle both ID formats
        };

        set((s: any) => ({
            queue: remainingQueue,
            history: [updatedTask, ...s.history].slice(0, historyLimit)
        }));

        addLog(`Session created: ${updatedTask.sessionId}`);

    } catch (error) {
        addLog(`Failed to start task "${task.title}": ${error}`);
    }
}

/**
 * Brainstorms new tasks using Gemini.
 */
export async function brainstormTasks(
    goal: string,
    history: AutopilotTask[],
    repoSummary: string | null,
    ideasPerBatch: number,
    geminiClient: GeminiClient,
    addLog: (msg: string) => void,
    set: (state: any) => void
): Promise<void> {
    set({ isThinking: true });
    addLog(`Brainstorming new tasks...`);

    try {
        const completedTasks = history
            .filter(t => t.status === "completed")
            .map(t => t.title);

        const failedTasks = history
            .filter(t => t.status === "failed")
            .map(t => t.title);

        const newTasks = await geminiClient.generateTasks(
            goal,
            completedTasks,
            failedTasks,
            repoSummary || undefined,
            ideasPerBatch
        );

        if (newTasks.length === 0) {
            addLog("Gemini didn't generate any tasks. Pausing.");
            set({ isActive: false });
        } else {
            const newQueue = newTasks.map(t => ({
                ...t,
                id: crypto.randomUUID(),
                status: "pending" as const,
                createdAt: new Date().toISOString()
            }));

            set({ queue: newQueue });
            addLog(`Generated ${newTasks.length} new tasks.`);
        }

    } catch (error) {
        addLog(`Brainstorming failed: ${error}`);
    } finally {
        set({ isThinking: false });
    }
}
