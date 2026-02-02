import { create } from "zustand";
import { persist } from "zustand/middleware";
import { GeminiClient, type GeneratedTask } from "./gemini";
import { getJulesClient, type Session } from "./jules-api";
import { useAppStore } from "./store";

// Configuration limits
const HISTORY_LIMIT = 20;

export interface AutopilotTask extends GeneratedTask {
  id: string;
  status: "pending" | "running" | "completed" | "failed";
  sessionId?: string;
  createdAt: string;
}

interface AutopilotState {
  // Configuration
  isActive: boolean;
  goal: string;
  geminiKey: string;
  sourceId: string;
  maxConcurrent: number;

  // State
  isThinking: boolean; // True when querying Gemini
  queue: AutopilotTask[];
  history: AutopilotTask[];
  logs: string[];

  // Actions
  setIsActive: (active: boolean) => void;
  setGoal: (goal: string) => void;
  setGeminiKey: (key: string) => void;
  setSourceId: (sourceId: string) => void;
  clearQueue: () => void;
  addLog: (message: string) => void;

  // The "Loop"
  tick: () => Promise<void>;
}

export const useAutopilotStore = create<AutopilotState>()(
  persist(
    (set, get) => ({
      isActive: false,
      goal: "",
      geminiKey: "",
      sourceId: "",
      maxConcurrent: 1,
      isThinking: false,
      queue: [],
      history: [],
      logs: [],

      setIsActive: (active) => {
        set({ isActive: active });
        get().addLog(active ? "Autopilot enabled" : "Autopilot disabled");
      },

      setGoal: (goal) => set({ goal }),
      setGeminiKey: (geminiKey) => set({ geminiKey }),
      setSourceId: (sourceId) => set({ sourceId }),

      clearQueue: () => set({ queue: [] }),

      addLog: (message) => set((state) => ({
        logs: [`[${new Date().toLocaleTimeString()}] ${message}`, ...state.logs].slice(0, 100)
      })),

      tick: async () => {
        const state = get();
        if (!state.isActive || !state.geminiKey || !state.goal) return;

        // 1. Check Active Sessions (Concurrency Limit)
        const julesClient = getJulesClient();
        if (!julesClient) {
          state.addLog("Error: Jules Client not available (missing API key?)");
          set({ isActive: false });
          return;
        }

        try {
          // Note: In a real implementation, we'd filter for *our* specific sessions,
          // but for now we just count all active sessions to be safe.
          const { sessions } = await julesClient.listSessions(50);
          const activeCount = sessions.filter(s =>
            ["QUEUED", "PLANNING", "IN_PROGRESS", "AWAITING_PLAN_APPROVAL"].includes(s.state)
          ).length;

          if (activeCount >= state.maxConcurrent) {
            // Capacity full, wait.
            return;
          }

          // 2. Check Queue
          if (state.queue.length > 0) {
            // Process next task
            const task = state.queue[0];
            const remainingQueue = state.queue.slice(1);

            state.addLog(`Starting task: ${task.title}`);

            try {
              // Resolve Source
              let sourceToUse = state.sourceId;
              if (!sourceToUse) {
                  // Try to auto-discover if not set
                  const sources = await julesClient.listSources(1);
                  if (sources.sources && sources.sources.length > 0) {
                      sourceToUse = sources.sources[0].name;
                      set({ sourceId: sourceToUse });
                      state.addLog(`Auto-selected source: ${sourceToUse}`);
                  } else {
                      throw new Error("No source repository selected or available.");
                  }
              }

              // Create Session
              const session = await julesClient.createSession({
                prompt: task.prompt,
                title: `[Auto] ${task.title}`,
                sourceContext: {
                    source: sourceToUse,
                },
                requirePlanApproval: false, // Autopilot implies autonomy!
                automationMode: "AUTO_CREATE_PR"
              });

              const updatedTask: AutopilotTask = {
                ...task,
                status: "running",
                sessionId: session.id || session.name.split("/").pop(), // Handle both ID formats
              };

              set((s) => ({
                queue: remainingQueue,
                history: [updatedTask, ...s.history].slice(0, HISTORY_LIMIT)
              }));

              state.addLog(`Session created: ${updatedTask.sessionId}`);

            } catch (error) {
              state.addLog(`Failed to start task "${task.title}": ${error}`);
              // Move to failed history? Or retry? For now, drop it to avoid blockage.
            }
            return;
          }

          // 3. Queue Empty? Brainstorm!
          if (!state.isThinking) {
             set({ isThinking: true });
             state.addLog("Queue empty. Brainstorming new tasks...");

             try {
               const gemini = new GeminiClient(state.geminiKey);

               // Get context from history
               const completedTasks = state.history
                 .filter(t => t.status === "completed") // We need to check actual session status later, assuming completed for now
                 .map(t => t.title);

               // We should actually check the session status of history items here
               // to accurately report "failed" vs "completed" to Gemini.
               // For MVP, we pass the titles.

               const newTasks = await gemini.generateTasks(
                 state.goal,
                 completedTasks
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
      partialize: (state) => ({
        goal: state.goal,
        geminiKey: state.geminiKey,
        sourceId: state.sourceId,
        maxConcurrent: state.maxConcurrent,
        history: state.history,
      }),
    }
  )
);
