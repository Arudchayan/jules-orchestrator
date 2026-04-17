import type { GeminiClient, GeneratedTask } from "./gemini";
import type { Session, JulesClient } from "./jules-api";
import type { AutopilotTask } from "./autopilot";

type SetFn = (updater: ((state: unknown) => Partial<unknown>) | Partial<unknown>) => void;

export async function pollRunningSessions(
  history: AutopilotTask[],
  sessionMap: Map<string, Session>,
  julesClient: JulesClient,
  addLog: (msg: string) => void
): Promise<{ newHistory: AutopilotTask[]; historyUpdated: boolean }> {
  let historyUpdated = false;
  const newHistory = [...history];

  for (const task of newHistory) {
    if (task.status !== "running" || !task.sessionId) continue;

    const cached = sessionMap.get(task.sessionId);
    const session = cached ?? await julesClient.getSession(task.sessionId).catch(() => null);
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
  }

  return { newHistory, historyUpdated };
}

type SourceContext = { source: string; githubRepoContext?: { startingBranch: string } };

export async function handleAnalysisPhase(
  julesClient: JulesClient,
  sourceContext: SourceContext,
  analysisSessionId: string | null,
  addLog: (msg: string) => void,
  set: SetFn
): Promise<boolean> {
  if (!analysisSessionId) {
    addLog("Starting repository analysis...");
    try {
      const session = await julesClient.createSession({
        prompt: "Analyze this repository and provide a high-level overview of its architecture, key modules, and main technologies used.",
        sourceContext,
      });
      set({ analysisSessionId: session.id ?? session.name ?? null });
    } catch (e) {
      addLog(`Failed to start analysis: ${e instanceof Error ? e.message : String(e)}`);
    }
    return true;
  }

  return false;
}

export async function processNextTask(
  task: AutopilotTask,
  remainingQueue: AutopilotTask[],
  julesClient: JulesClient,
  sourceContext: SourceContext,
  historyLimit: number,
  addLog: (msg: string) => void,
  set: SetFn
): Promise<void> {
  addLog(`Starting task: ${task.title}`);
  set((state: { history: AutopilotTask[] }) => ({
    queue: remainingQueue,
    history: [{ ...task, status: "running" as const }, ...state.history].slice(0, historyLimit),
  }));

  try {
    const session = await julesClient.createSession({
      prompt: task.prompt,
      title: task.title,
      sourceContext,
    });
    const sessionId = session.id ?? session.name ?? "";
    set((state: { history: AutopilotTask[] }) => ({
      history: state.history.map(t =>
        t.id === task.id ? { ...t, sessionId } : t
      ),
    }));
    addLog(`Task submitted as session ${sessionId}`);
  } catch (e) {
    addLog(`Failed to start task "${task.title}": ${e instanceof Error ? e.message : String(e)}`);
    set((state: { history: AutopilotTask[] }) => ({
      history: state.history.map(t =>
        t.id === task.id ? { ...t, status: "failed" as const } : t
      ),
    }));
  }
}

export async function brainstormTasks(
  goal: string,
  history: AutopilotTask[],
  repoSummary: string | null,
  ideasPerBatch: number,
  gemini: GeminiClient,
  addLog: (msg: string) => void,
  set: SetFn
): Promise<void> {
  addLog("Brainstorming new tasks...");
  set({ isThinking: true });

  try {
    const completedTasks = history
      .filter(t => t.status === "completed")
      .map(t => t.title);
    const failedTasks = history
      .filter(t => t.status === "failed")
      .map(t => t.title);

    const generated: GeneratedTask[] = await gemini.generateTasks(
      goal,
      completedTasks,
      failedTasks,
      repoSummary ?? undefined,
      ideasPerBatch
    );

    const newTasks: AutopilotTask[] = generated.map(t => ({
      ...t,
      id: crypto.randomUUID(),
      status: "pending" as const,
      createdAt: new Date().toISOString(),
    }));

    set((state: { queue: AutopilotTask[] }) => ({ queue: [...state.queue, ...newTasks] }));
    addLog(`Added ${newTasks.length} new tasks to the queue.`);
  } catch (e) {
    addLog(`Brainstorm failed: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    set({ isThinking: false });
  }
}
