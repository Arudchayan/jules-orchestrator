"use client";

import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";

import { useAutopilotStore } from "@/lib/autopilot";

import { AutopilotActivityTabs } from "./autopilot-dashboard/autopilot-activity-tabs";
import { AutopilotConfigurationCard } from "./autopilot-dashboard/autopilot-configuration-card";
import { AutopilotStatusCard } from "./autopilot-dashboard/autopilot-status-card";
import { useAutopilotPolling } from "./autopilot-dashboard/use-autopilot-polling";
import { useGeminiModels } from "./autopilot-dashboard/use-gemini-models";
import { useJulesSources } from "./autopilot-dashboard/use-jules-sources";

export function AutopilotDashboard() {
  const {
    isActive,
    isThinking,
    goal,
    geminiKey,
    queue,
    history,
    sourceId,
    model,
    selectedBranch,
    analysisSessionId,
    repoSummary,
    setIsActive,
    setGoal,
    setGeminiKey,
    setSourceId,
    setModel,
    setSelectedBranch,
    clearQueue,
    tick,
    ideasPerBatch,
    executionMode,
    setIdeasPerBatch,
    setExecutionMode,
    removeTask,
    moveTask,
  } = useAutopilotStore(
    useShallow((state) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { logs, ...rest } = state;
      return rest;
    })
  );

  const { availableModels } = useGeminiModels(geminiKey);
  const { sources, loadingSources, manualSourceMode, setManualSourceMode } = useJulesSources(sourceId);

  useAutopilotPolling(isActive, tick);

  const handleToggle = () => {
    if (!geminiKey) {
      toast.error("Please set your Gemini API Key first.");
      return;
    }
    if (!goal) {
      toast.error("Please define a high-level goal.");
      return;
    }
    if (!sourceId) {
      toast.error("Please select a repository.");
      return;
    }
    setIsActive(!isActive);
  };

  return (
    <div className="flex min-h-[calc(100vh-160px)] flex-col gap-6 lg:grid lg:h-[calc(100vh-160px)] lg:grid-cols-7">
      <div className="flex flex-col gap-6 space-y-0 lg:col-span-2">
        <AutopilotStatusCard
          isActive={isActive}
          isThinking={isThinking}
          analysisSessionId={analysisSessionId}
          goal={goal}
          repoSummary={repoSummary}
          onGoalChange={setGoal}
          onToggle={handleToggle}
        />
        <AutopilotConfigurationCard
          isActive={isActive}
          model={model}
          onModelChange={setModel}
          availableModels={availableModels}
          sources={sources}
          loadingSources={loadingSources}
          manualSourceMode={manualSourceMode}
          onManualSourceModeToggle={() => setManualSourceMode(!manualSourceMode)}
          sourceId={sourceId}
          onSourceIdChange={setSourceId}
          selectedBranch={selectedBranch}
          onSelectedBranchChange={setSelectedBranch}
          executionMode={executionMode}
          onExecutionModeChange={setExecutionMode}
          ideasPerBatch={ideasPerBatch}
          onIdeasPerBatchChange={setIdeasPerBatch}
          geminiKey={geminiKey}
          onGeminiKeyChange={setGeminiKey}
        />
      </div>

      <div className="flex flex-col gap-6 lg:col-span-5 h-full overflow-hidden">
        <AutopilotActivityTabs
          queue={queue}
          history={history}
          isActive={isActive}
          onRemoveTask={removeTask}
          onMoveTask={moveTask}
          onClearQueue={clearQueue}
        />
      </div>
    </div>
  );
}
