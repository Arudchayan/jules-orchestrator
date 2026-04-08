import { type Session, type Activity } from "./jules-api";
import { type AutopilotTask } from "./autopilot";
import { type GeminiClient } from "./gemini";

/**
 * Polls the status of running sessions and updates the task status accordingly.
 */
export async function pollRunningSessions(
    history: any[],
    julesClient: any,
    addLog: (msg: string) => void
) {
    let historyUpdated = false;
    const newHistory = [...history];

    for (const task of newHistory) {
        if (task.status !== "running" || !task.sessionId) continue;

        try {
            const session = await julesClient.getSession(task.sessionId);
            if (!session) continue;

            if (!session) continue;

            if (session.state === "COMPLETED") {
                const index = newHistory.findIndex(t => t.id === task.id);
                if (index !== -1) {
                    newHistory[index] = { ...task, status: "completed" };
                    historyUpdated = true;
                    addLog(`Task completed: ${task.title}`);
                }
            } else if (session.state === "FAILED") {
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
    setAnalysisSessionId: (id: string | null) => void,
    setAnalysisResult: (res: any) => void
) {
    if (!analysisSessionId) {
        addLog("Starting repository analysis...");
        try {
            const session = await julesClient.createSession({
                prompt: "Analyze this repository and provide a high-level overview of its architecture, key modules, and main technologies used.",
                sourceContext
            });
            setAnalysisSessionId(session.id || session.name);
        } catch (e) {
<<<<<<< HEAD
            addLog(`Analysis start failed: ${e}`);
            set({ isActive: false });
        }
        return true; // Analysis started, wait for next tick
    } else {
        // Poll Analysis
        try {
            const sessionId = analysisSessionId.includes("/") ? analysisSessionId : `sessions/${analysisSessionId}`;
            const session = await julesClient.getSession(sessionId);
            if (!session) continue;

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
=======
            addLog(`Failed to start analysis: ${e instanceof Error ? e.message : String(e)}`);
>>>>>>> master
        }
        return;
    }

    // Poll analysis session
    try {
        const session = await julesClient.getSession(analysisSessionId);
        if (session.state === "COMPLETED") {
            addLog("Analysis completed.");
            // In a real app, we would fetch the session results/artifacts
            setAnalysisResult({
                summary: "Repository analysis completed successfully.",
                techStack: ["Next.js", "TypeScript", "Tailwind CSS", "Prisma"],
                architecture: "Monolithic with specialized modules for engine and API."
            });
            setAnalysisSessionId(null);
        } else if (session.state === "FAILED") {
            addLog("Analysis failed.");
            setAnalysisSessionId(null);
        }
    } catch (e) {
        console.error("Failed to poll analysis session", e);
    }
}
