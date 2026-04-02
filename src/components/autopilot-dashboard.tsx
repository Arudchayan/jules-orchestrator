"use client";

import React, { useEffect } from "react";
import {
  Bot,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  ArrowDown,
  ArrowUp,
  PauseCircle,
  PlayCircle,
  Settings2,
  Terminal,
  Trash2
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAutopilotStore } from "@/lib/autopilot";
import { GeminiClient } from "@/lib/gemini";
import { getJulesClient, type Source } from "@/lib/jules-api";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ChevronDown, FileCode2, GitBranch } from "lucide-react";
import { useShallow } from "zustand/react/shallow";

// Optimization: Shared formatter to avoid creation on every render
const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

function AutopilotLogs() {
  const logs = useAutopilotStore((state) => state.logs);

  return (
    <Card className="flex h-full flex-col rounded-[1.75rem] border-border/70 bg-card/85 text-foreground shadow-sm shadow-black/5">
      <CardHeader className="border-b border-border/70 py-4">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <Terminal className="h-3 w-3" />
          System Logs
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 min-h-0">
        <ScrollArea className="h-full p-4">
          <div className="font-mono text-xs space-y-1">
            {logs.map((log) => (
              <div key={log.id} className="opacity-80 border-b border-border/50 py-0.5 last:border-0 flex gap-2">
                <span className="opacity-50 shrink-0">
                  [{timeFormatter.format(log.timestamp)}]
                </span>
                <span>{log.message}</span>
              </div>
            ))}
            {logs.length === 0 && (
              <span className="opacity-50 italic">No logs yet.</span>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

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
    moveTask
  } = useAutopilotStore(
    useShallow((state) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { logs, ...rest } = state;
      return rest;
    })
  );

  const [sources, setSources] = React.useState<Source[]>([]);
  const [loadingSources, setLoadingSources] = React.useState(false);
  const [manualSourceMode, setManualSourceMode] = React.useState(false);
  const [availableModels, setAvailableModels] = React.useState<
    { name: string; displayName: string }[]
  >([]);

  // Fetch Models
  useEffect(() => {
    async function fetchModels() {
      if (!geminiKey) return;
      const client = new GeminiClient(geminiKey);
      const models = await client.listModels();
      if (models.length > 0) {
        setAvailableModels(models);
      }
    }
    fetchModels();
  }, [geminiKey]);

  // Fetch Sources on Mount
  useEffect(() => {
    async function fetchSources() {
      const client = getJulesClient();
      if (!client) return;

      setLoadingSources(true);
      try {
        const { sources } = await client.listSources(50);
        setSources(sources || []);
        if ((!sources || sources.length === 0) && !sourceId) {
          setManualSourceMode(true);
        }
      } catch (e) {
        console.error("Failed to fetch sources:", e);
        // Fallback to manual mode if auth fails or no sources
        setManualSourceMode(true);
      } finally {
        setLoadingSources(false);
      }
    }
    fetchSources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The Heartbeat
  useEffect(() => {
    let interval: NodeJS.Timeout;

    const startPolling = () => {
      if (!isActive) return;
      if (document.visibilityState === 'visible') {
        tick();
      }
      interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          tick();
        }
      }, 10000);
    };

    const stopPolling = () => {
      if (interval) clearInterval(interval);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (isActive) {
          tick(); // instant poll on return
        }
      }
    };

    if (isActive) {
      startPolling();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isActive, tick]);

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
      {/* Left Column: Configuration & Status */}
      <div className="flex flex-col gap-6 space-y-0 lg:col-span-2">
        <Card className={`rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5 ${isActive ? "border-primary/35 bg-primary/5" : ""}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              Autopilot Status
            </CardTitle>
            <CardDescription>
              {isActive
                ? "Autonomous agent is actively managing the project."
                : "Agent is standing by."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isActive ? (
                  <Badge variant="outline" className="border-primary text-primary bg-primary/10">
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    RUNNING
                  </Badge>
                ) : (
                  <Badge variant="secondary">PAUSED</Badge>
                )}
                {isThinking && (
                  <Badge variant="secondary" className="animate-pulse">
                    <BrainCircuit className="mr-1 h-3 w-3" />
                    THINKING
                  </Badge>
                )}
                {analysisSessionId && (
                    <Badge variant="secondary" className="animate-pulse bg-primary/10 text-primary border-primary/30">
                        <FileCode2 className="mr-1 h-3 w-3" />
                        ANALYZING REPO
                    </Badge>
                )}
              </div>
              <Button
                size="sm"
                variant={isActive ? "destructive" : "default"}
                onClick={handleToggle}
              >
                {isActive ? (
                  <>
                    <PauseCircle className="mr-2 h-4 w-4" /> Stop
                  </>
                ) : (
                  <>
                    <PlayCircle className="mr-2 h-4 w-4" /> Start
                  </>
                )}
              </Button>
            </div>

            <div className="space-y-2">
                <Label htmlFor="goal-input" className="text-sm font-medium">Current Goal</Label>
                <Textarea
                    id="goal-input"
                    placeholder="E.g. Refactor the authentication system and add 90% test coverage."
                    className="min-h-[100px] resize-none"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    disabled={isActive}
                />
            </div>

            {repoSummary && (
                <Collapsible className="group">
                    <div className="flex items-center justify-between">
                         <label className="text-sm font-medium flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-primary" />
                            Context Loaded
                         </label>
                        <CollapsibleTrigger asChild>
                             <Button variant="ghost" size="sm" className="h-6 w-6 p-0" aria-label="Toggle context details">
                                <ChevronDown className="h-4 w-4 transition-transform group-data-[state=closed]:-rotate-90" />
                            </Button>
                        </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent>
                        <ScrollArea className="h-[150px] w-full rounded-md border p-2 mt-2 text-xs text-muted-foreground bg-muted/30">
                            <div className="whitespace-pre-wrap font-mono">{repoSummary}</div>
                        </ScrollArea>
                    </CollapsibleContent>
                </Collapsible>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Settings2 className="h-4 w-4" />
                    Configuration
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="model-select" className="text-sm font-medium">Model</Label>
                    <Select value={model} onValueChange={setModel} disabled={isActive}>
                        <SelectTrigger id="model-select">
                            <SelectValue placeholder="Select model" />
                        </SelectTrigger>
                        <SelectContent>
                            {availableModels.length > 0 ? (
                                availableModels.map((m) => (
                                    <SelectItem key={m.name} value={m.name}>
                                        {m.displayName}
                                    </SelectItem>
                                ))
                            ) : (
                                <>
                                    <SelectItem value="gemini-2.0-flash">Gemini 2.0 Flash (Recommended)</SelectItem>
                                    <SelectItem value="gemini-1.5-pro">Gemini 1.5 Pro</SelectItem>
                                    <SelectItem value="gemini-1.5-flash">Gemini 1.5 Flash</SelectItem>
                                </>
                            )}
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                         <Label htmlFor="repo-input" className="text-sm font-medium">Repository</Label>
                         {!loadingSources && sources.length > 0 && (
                             <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setManualSourceMode(!manualSourceMode)}>
                                 {manualSourceMode ? "Select from list" : "Enter manually"}
                             </Button>
                         )}
                    </div>
                    {loadingSources ? (
                        <div className="h-9 w-full rounded-md border border-input bg-muted animate-pulse" />
                    ) : manualSourceMode ? (
                        <Input
                            id="repo-input"
                            placeholder="owner/repo"
                            value={sourceId}
                            onChange={(e) => setSourceId(e.target.value)}
                            disabled={isActive}
                        />
                    ) : (
                        <Select value={sourceId} onValueChange={setSourceId} disabled={isActive}>
                            <SelectTrigger id="repo-input">
                                <SelectValue placeholder="Select a repository..." />
                            </SelectTrigger>
                            <SelectContent>
                                {sources.map((source) => (
                                    <SelectItem key={source.name} value={source.name}>
                                        {source.githubRepo ? `${source.githubRepo.owner}/${source.githubRepo.repo}` : source.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="branch-input" className="text-sm font-medium">Branch (Optional)</Label>
                    <div className="relative">
                        {!manualSourceMode && sources.find((s) => s.name === sourceId)?.githubRepo?.branches &&
                        sources.find((s) => s.name === sourceId)!.githubRepo!.branches!.length > 0 ? (
                            <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={isActive}>
                                <SelectTrigger id="branch-input">
                                    <SelectValue placeholder="Select branch (default: main)" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="main">main (Default)</SelectItem>
                                    {sources
                                        .find((s) => s.name === sourceId)
                                        ?.githubRepo?.branches?.map((b) => (
                                            <SelectItem key={b.displayName} value={b.displayName}>
                                                {b.displayName}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        ) : (
                            <>
                                <GitBranch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="branch-input"
                                    className="pl-9"
                                    placeholder="main"
                                    value={selectedBranch}
                                    onChange={(e) => setSelectedBranch(e.target.value)}
                                    disabled={isActive}
                                />
                            </>
                        )}
                    </div>
                </div>


                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="exec-mode" className="text-sm font-medium">Execution Strategy</Label>
                        <Select value={executionMode} onValueChange={(v: "batch" | "continuous") => setExecutionMode(v)} disabled={isActive}>
                            <SelectTrigger id="exec-mode">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="batch">Batch (Wait for all)</SelectItem>
                                <SelectItem value="continuous">Continuous (Queue-based)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="ideas-count" className="text-sm font-medium">Ideas per Batch</Label>
                        <Input
                            id="ideas-count"
                            type="number"
                            min={1}
                            max={20}
                            value={ideasPerBatch}
                            onChange={(e) => setIdeasPerBatch(parseInt(e.target.value) || 5)}
                            disabled={isActive}
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="gemini-key" className="text-sm font-medium">Gemini API Key</Label>
                    <Input
                        id="gemini-key"
                        type="password"
                        placeholder="AIzaSy..."
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                        Required for brainstorming tasks. Stored locally.
                    </p>
                </div>
            </CardContent>
        </Card>
      </div>

      {/* Right Column: Queue & Activity */}
      <div className="lg:col-span-5 h-full flex flex-col gap-6 min-h-[500px]">
        <Tabs defaultValue="queue" className="flex-1 flex flex-col">
            <div className="flex items-center justify-between pb-4">
                <TabsList className="h-11 rounded-full border border-border/70 bg-card/75 p-1 shadow-sm shadow-black/5">
                    <TabsTrigger value="queue">Task Queue ({queue.length})</TabsTrigger>
                    <TabsTrigger value="logs">Live Logs</TabsTrigger>
                    <TabsTrigger value="history">History</TabsTrigger>
                </TabsList>
                {queue.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={clearQueue} disabled={isActive}>
                        <Trash2 className="mr-2 h-4 w-4" /> Clear Queue
                    </Button>
                )}
            </div>

            <TabsContent value="queue" className="flex-1 min-h-0">
                <Card className="flex h-full flex-col rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
                    <CardHeader className="py-4">
                        <CardTitle className="text-sm font-medium">Upcoming Tasks</CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 p-0 min-h-0">
                        <ScrollArea className="h-full">
                            {queue.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                                    <CheckCircle2 className="h-10 w-10 mb-4 opacity-20" />
                                    <p>Queue is empty.</p>
                                    <p className="text-sm">Start Autopilot to brainstorm new tasks.</p>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {queue.map((task, i) => (
                                        <div key={task.id} className="p-4 transition-colors hover:bg-muted/35">
                                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                                <div className="space-y-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-mono text-muted-foreground">#{i + 1}</span>
                                                        <h4 className="font-medium text-sm">{task.title}</h4>
                                                        <Badge variant="outline" className={
                                                            task.priority === "high" ? "text-destructive border-destructive/30" :
                                                            task.priority === "medium" ? "text-accent border-accent/30" :
                                                            "text-primary border-primary/30"
                                                        }>
                                                            {task.priority}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground line-clamp-2">{task.prompt}</p>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1 shrink-0">
                                                    {i === 0 && isActive && (
                                                        <Badge className="bg-primary/10 text-primary hover:bg-primary/20 mr-2">Next</Badge>
                                                    )}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-11 w-11 text-muted-foreground hover:text-foreground"
                                                        disabled={isActive || i === 0}
                                                        onClick={() => moveTask(task.id, "up")}
                                                        aria-label="Move task up"
                                                    >
                                                        <ArrowUp className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-11 w-11 text-muted-foreground hover:text-foreground"
                                                        disabled={isActive || i === queue.length - 1}
                                                        onClick={() => moveTask(task.id, "down")}
                                                        aria-label="Move task down"
                                                    >
                                                        <ArrowDown className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-11 w-11 text-muted-foreground hover:text-destructive"
                                                        disabled={isActive}
                                                        onClick={() => removeTask(task.id)}
                                                        aria-label="Remove task"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ScrollArea>
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="logs" className="flex-1 min-h-0">
                <AutopilotLogs />
            </TabsContent>

            <TabsContent value="history" className="flex-1 min-h-0">
                <Card className="flex h-full flex-col rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
                    <CardContent className="flex-1 p-0 min-h-0">
                         <ScrollArea className="h-full">
                            {history.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground">No history yet.</div>
                            ) : (
                                <div className="divide-y">
                                    {history.map((task) => (
                                        <div key={task.id} className="p-4 opacity-75">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="font-medium text-sm line-through">{task.title}</h4>
                                                    <p className="text-xs text-muted-foreground">
                                                        Session: {task.sessionId?.split("/").pop()}
                                                    </p>
                                                </div>
                                                <Badge variant="secondary">Completed</Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                         </ScrollArea>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
