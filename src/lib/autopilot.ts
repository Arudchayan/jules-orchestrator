import { create } from "zustand";
import { persist } from "zustand/middleware";
import Cookies from "js-cookie";
import { GeminiClient, type GeneratedTask } from "./gemini";
import { getJulesClient, type Session } from "./jules-api";
import {
  pollRunningSessions,
  handleAnalysisPhase,
  processNextTask,
  brainstormTasks
} from "./autopilot-engine";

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
          const { sessions } = await julesClient.listSessions(50);
          const sessionMap = new Map<string, Session>(
            sessions.map(s => [s.name, s] as [string, Session])
          );

          // 0. Poll Running Sessions
          const { newHistory, historyUpdated } = await pollRunningSessions(
            state.history,
            sessionMap,
            julesClient,
            state.addLog
          );

          if (historyUpdated) {
            set({ history: newHistory });
          }

          // 1. Check Concurrency Limit
          const activeCount = sessions.filter(s =>
            ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL"].includes(s.state)
          ).length;

          if (activeCount >= state.maxConcurrent) return;

          // Resolve Source
          if (!state.sourceId) {
            state.addLog("Error: No repository selected. Please configure a source.");
            set({ isActive: false });
            return;
          }

          const sourceContext = {
            source: state.sourceId,
            ...(state.selectedBranch ? { githubRepoContext: { startingBranch: state.selectedBranch } } : {})
          };

          // 2. Analysis Phase
          if (state.queue.length === 0 && !state.repoSummary) {
            const inAnalysis = await handleAnalysisPhase(
              julesClient,
              sourceContext,
              state.analysisSessionId,
              state.addLog,
              set
            );
            if (inAnalysis) return;
          }

          // 3. Process Queue
          if (state.queue.length > 0) {
            await processNextTask(
              state.queue[0],
              state.queue.slice(1),
              julesClient,
              sourceContext,
              HISTORY_LIMIT,
              state.addLog,
              set
            );
            return;
          }

          // 4. Brainstorm
          const activeTasks = state.history.filter(t => t.status === "running");
          const shouldBrainstorm = state.queue.length === 0 &&
            !state.isThinking &&
            (state.executionMode === "continuous" || activeTasks.length === 0);

          if (shouldBrainstorm) {
            const gemini = new GeminiClient(state.geminiKey, state.model);
            await brainstormTasks(
              state.goal,
              state.history,
              state.repoSummary,
              state.ideasPerBatch,
              gemini,
              state.addLog,
              set
            );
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
