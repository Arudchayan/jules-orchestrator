import { create } from "zustand";
import { persist } from "zustand/middleware";
import Cookies from "js-cookie";
import { GeminiClient, type GeneratedTask } from "./gemini";
import { getJulesClient, type Session } from "./jules-api";

const GEMINI_COOKIE_NAME = "gemini_api_key";
const COOKIE_OPTIONS = { expires: 30, secure: true, sameSite: "strict" as const };

// Configuration limits
const HISTORY_LIMIT = 20;

export interface AutopilotTask extends GeneratedTask {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  sessionId?: string;
  createdAt: string;
}

interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
}

interface AutopilotState {
  // Configuration
  isActive: boolean;
  goal: string;
  geminiKey: string;
  sourceId: string;
  maxConcurrent: number;
  model: string;
  selectedBranch: string;

  // Execution Config
  executionMode: "batch" | "continuous";
  ideasPerBatch: number;

  // Analysis State
  analysisSessionId: string | null;
  repoSummary: string | null;

  // State
  isThinking: boolean; // True when querying Gemini
  queue: AutopilotTask[];
  history: AutopilotTask[];
  logs: LogEntry[];

  // Actions
  setIsActive: (active: boolean) => void;
  setGoal: (goal: string) => void;
  setGeminiKey: (key: string) => void;
  setSourceId: (sourceId: string) => void;
  setModel: (model: string) => void;
  setSelectedBranch: (branch: string) => void;
  setExecutionMode: (mode: "batch" | "continuous") => void;
  setIdeasPerBatch: (count: number) => void;
  clearQueue: () => void;
  addLog: (message: string) => void;
  resetAnalysis: () => void;
  removeTask: (taskId: string) => void;
  moveTask: (taskId: string, direction: "up" | "down") => void;

  // The "Loop"
  tick: () => Promise<void>;
}

export const useAutopilotStore = create<AutopilotState>()(
  persist(
    (set, get) => ({
      isActive: false,
      goal: "",
      geminiKey: Cookies.get(GEMINI_COOKIE_NAME) || "",
      sourceId: "",
      maxConcurrent: 1,
                  model: "gemini-2.0-flash",
      selectedBranch: "",
      executionMode: "batch",
      ideasPerBatch: 5,

      analysisSessionId: null,
      repoSummary: null,

      isThinking: false,
      queue: [],
      history: [],
      logs: [],

      setIsActive: (active) => {
        set({ isActive: active });
        get().addLog(active ? "Autopilot enabled" : "Autopilot disabled");
      },

      setGoal: (goal) => set({ goal }),
      setGeminiKey: (geminiKey) => {
        Cookies.set(GEMINI_COOKIE_NAME, geminiKey, COOKIE_OPTIONS);
        set({ geminiKey });
      },
      setSourceId: (sourceId) => set({ sourceId, repoSummary: null, analysisSessionId: null }), // Reset analysis on source change
                  setModel: (model) => set({ model }),
      setSelectedBranch: (selectedBranch) => set({ selectedBranch }),
      setExecutionMode: (executionMode) => set({ executionMode }),
      setIdeasPerBatch: (ideasPerBatch) => set({ ideasPerBatch }),

      resetAnalysis: () => set({ repoSummary: null, analysisSessionId: null }),

      clearQueue: () => set({ queue: [] }),

      removeTask: (taskId) => set((state) => ({
        queue: state.queue.filter((t) => t.id !== taskId)
      })),

      moveTask: (taskId, direction) => set((state) => {
        const index = state.queue.findIndex((t) => t.id === taskId);
        if (index === -1) return {};

        const newQueue = [...state.queue];
        if (direction === "up") {
          if (index > 0) {
            [newQueue[index], newQueue[index - 1]] = [newQueue[index - 1], newQueue[index]];
          }
        } else {
          if (index < newQueue.length - 1) {
            [newQueue[index], newQueue[index + 1]] = [newQueue[index + 1], newQueue[index]];
          }
        }
        return { queue: newQueue };
      }),

      addLog: (message) => set((state) => ({
        logs: [{
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          message
        }, ...state.logs].slice(0, 100)
      })),

      tick: async () => {
        const state = get();
        if (!state.isActive || !state.geminiKey || !state.goal) return;

        const julesClient = getJulesClient();
        if (!julesClient) {
          state.addLog("Error: Jules Client not available (missing API key?)");
          set({ isActive: false });
          return;
        }

        try {
          // Optimization: Fetch sessions once to use for both status updates and concurrency checking.
          // This avoids N+1 API calls where N is the number of running tasks.
          const { sessions } = await julesClient.listSessions(50);
          const sessionMap = new Map<string, Session>(
              sessions.map(s => [s.name, s] as [string, Session])
          );

          // 0. Poll Running Sessions
          const runningTasks = state.history.filter(t => t.status === "running");
          if (runningTasks.length > 0) {
            let historyUpdated = false;
            const newHistory = [...state.history];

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

                    if (session.state === "COMPLETED") {
                        const index = newHistory.findIndex(t => t.id === task.id);
                        if (index !== -1) {
                            newHistory[index] = { ...task, status: "completed" };
                            historyUpdated = true;
                            state.addLog(`Task completed: ${task.title}`);
                        }
                    } else if (session.state === "FAILED") {
                         const index = newHistory.findIndex(t => t.id === task.id);
                        if (index !== -1) {
                            newHistory[index] = { ...task, status: "failed" };
                            historyUpdated = true;
                            state.addLog(`Task failed: ${task.title}`);
                        }
                    }
                } catch (e) {
                    console.error("Failed to poll session", task.sessionId, e);
                }
            }

            if (historyUpdated) {
                set({ history: newHistory });
            }
          }

          // 1. Check Active Sessions (Concurrency Limit)
          const activeCount = sessions.filter(s =>
            ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL"].includes(s.state)
          ).length;

          if (activeCount >= state.maxConcurrent) {
            return;
          }

          // Resolve Source (Must be set for any operation)
          const sourceToUse = state.sourceId;
          if (!sourceToUse) {
             state.addLog("Error: No repository selected. Please configure a source.");
             set({ isActive: false });
             return;
          }

          const sourceContext = {
             source: sourceToUse,
             ...(state.selectedBranch ? { githubRepoContext: { startingBranch: state.selectedBranch } } : {})
          };

          // 2. Analysis Phase (If queue is empty, before brainstorming)
          if (state.queue.length === 0 && !state.repoSummary) {
             if (!state.analysisSessionId) {
                 // Start Analysis
                 state.addLog("Starting repository analysis...");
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
                     state.addLog(`Analysis start failed: ${e}`);
                     set({ isActive: false });
                 }
                 return;
             } else {
                 // Poll Analysis
                 try {
                     const sessionId = state.analysisSessionId.includes("/") ? state.analysisSessionId : `sessions/${state.analysisSessionId}`;
                     const session = await julesClient.getSession(sessionId);
                     if (session.state === "COMPLETED") {
                         state.addLog("Analysis completed. Retrieving summary...");
                         const { activities } = await julesClient.listActivities(sessionId);
                         // Find the last agent message or useful output
                         const lastMessage = activities
                            .filter(a => a.agentMessaged)
                            .sort((a, b) => (b.createTime > a.createTime ? 1 : b.createTime < a.createTime ? -1 : 0))[0];

                         if (lastMessage?.agentMessaged?.agentMessage) {
                             set({ repoSummary: lastMessage.agentMessaged.agentMessage, analysisSessionId: null });
                             state.addLog("Repository summary acquired.");
                         } else {
                             // Fallback if no message found
                             set({ repoSummary: "Analysis completed but no summary found.", analysisSessionId: null });
                         }
                     } else if (session.state === "FAILED") {
                         state.addLog("Analysis failed. Proceeding without context.");
                         set({ repoSummary: "Analysis failed.", analysisSessionId: null });
                     }
                     // If still running, just wait
                     return;
                 } catch (e) {
                     state.addLog(`Analysis polling failed: ${e}`);
                     return;
                 }
             }
          }

          // 3. Check Queue
          if (state.queue.length > 0) {
            // Process next task
            const task = state.queue[0];
            const remainingQueue = state.queue.slice(1);

            state.addLog(`Starting task: ${task.title}`);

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

              set((s) => ({
                queue: remainingQueue,
                history: [updatedTask, ...s.history].slice(0, HISTORY_LIMIT)
              }));

              state.addLog(`Session created: ${updatedTask.sessionId}`);

            } catch (error) {
              state.addLog(`Failed to start task "${task.title}": ${error}`);
            }
            return;
          }

          // 4. Queue Empty & Analysis Done? Brainstorm!
          const activeTasks = state.history.filter(t => t.status === "running");
          const shouldBrainstorm = state.queue.length === 0 && !state.isThinking && (state.executionMode === "continuous" || activeTasks.length === 0);

          if (shouldBrainstorm) {
             set({ isThinking: true });
             state.addLog(`Queue empty (Mode: ${state.executionMode}). Brainstorming new tasks...`);

             try {
               const gemini = new GeminiClient(state.geminiKey, state.model);

               const completedTasks = state.history
                 .filter(t => t.status === "completed")
                 .map(t => t.title);

               const failedTasks = state.history
                  .filter(t => t.status === "failed")
                  .map(t => t.title);

               const newTasks = await gemini.generateTasks(
                 state.goal,
                 completedTasks,
                 failedTasks,
                 state.repoSummary || undefined,
                 state.ideasPerBatch
               );

               if (newTasks.length === 0) {
                 state.addLog("Gemini didn't generate any tasks. Pausing.");
                 set({ isActive: false });
               } else {
                 const newQueue = newTasks.map(t => ({
                   ...t,
                   id: crypto.randomUUID(),
                   status: "pending" as const,
                   createdAt: new Date().toISOString()
                 }));

                 set({ queue: newQueue });
                 state.addLog(`Generated ${newTasks.length} new tasks.`);
               }

             } catch (error) {
               state.addLog(`Brainstorming failed: ${error}`);
               // Don't kill the loop, just retry next tick
             } finally {
               set({ isThinking: false });
             }
          }

        } catch (error) {
          console.error("Autopilot tick error:", error);
        }
      }
    }),
    {
      name: "jules-autopilot-storage",
      version: 1,
      migrate: (persistedState: unknown, version: number) => {
        if (version === 0) {
          // Migration from version 0 (where logs were string[]) to version 1 (LogEntry[])
          // Safely access properties on unknown state
          const state = persistedState as { logs?: string[] };
          const oldLogs = Array.isArray(state.logs) ? state.logs : [];

          const newLogs: LogEntry[] = oldLogs.map((log) => ({
            id: crypto.randomUUID(),
            timestamp: Date.now(), // We don't have the original timestamp easily parsed, so use now
            message: String(log), // The old log string contained the timestamp, keep it as message for now
          }));

          return {
            ...(persistedState as object),
            logs: newLogs,
          };
        }
        return persistedState as AutopilotState;
      },
      partialize: (state) => ({
        goal: state.goal,
        // Exclude geminiKey from localStorage partialize, as it's saved in a cookie
        sourceId: state.sourceId,
        maxConcurrent: state.maxConcurrent,
        history: state.history,
        model: state.model,
        selectedBranch: state.selectedBranch,
        executionMode: state.executionMode,
        ideasPerBatch: state.ideasPerBatch,
        repoSummary: state.repoSummary, // Persist analysis
        isActive: state.isActive,
        queue: state.queue,
        logs: state.logs,
      }),
    }
  )
);
