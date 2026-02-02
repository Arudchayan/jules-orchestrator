"use client";

import React, { useEffect } from "react";
import {
  Bot,
  BrainCircuit,
  CheckCircle2,
  Loader2,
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

export function AutopilotDashboard() {
  const {
    isActive,
    isThinking,
    goal,
    geminiKey,
    queue,
    history,
    logs,
    setIsActive,
    setGoal,
    setGeminiKey,
    clearQueue,
    tick
  } = useAutopilotStore();

  // The Heartbeat
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive) {
      // Run immediately
      tick();
      // Then every 10 seconds
      interval = setInterval(() => {
        tick();
      }, 10000);
    }
    return () => clearInterval(interval);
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
    setIsActive(!isActive);
  };

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7 h-[calc(100vh-120px)]">
      {/* Left Column: Configuration & Status */}
      <div className="col-span-2 space-y-6">
        <Card className={isActive ? "border-emerald-500/50 bg-emerald-500/5" : ""}>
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
                  <Badge variant="outline" className="border-emerald-500 text-emerald-500 bg-emerald-500/10">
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
                <label className="text-sm font-medium">Current Goal</label>
                <Textarea
                    placeholder="E.g. Refactor the authentication system and add 90% test coverage."
                    className="min-h-[100px] resize-none"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    disabled={isActive}
                />
            </div>
          </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Settings2 className="h-4 w-4" />
                    Configuration
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <label className="text-sm font-medium">Gemini API Key</label>
                    <Input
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
      <div className="col-span-5 h-full flex flex-col gap-6">
        <Tabs defaultValue="queue" className="flex-1 flex flex-col">
            <div className="flex items-center justify-between pb-4">
                <TabsList>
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
                <Card className="h-full flex flex-col">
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
                                        <div key={task.id} className="p-4 hover:bg-muted/50 transition-colors">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-mono text-muted-foreground">#{i + 1}</span>
                                                        <h4 className="font-medium text-sm">{task.title}</h4>
                                                        <Badge variant="outline" className={
                                                            task.priority === "high" ? "text-red-500 border-red-500/30" :
                                                            task.priority === "medium" ? "text-yellow-500 border-yellow-500/30" :
                                                            "text-blue-500 border-blue-500/30"
                                                        }>
                                                            {task.priority}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground line-clamp-2">{task.prompt}</p>
                                                </div>
                                                {i === 0 && isActive && (
                                                    <Badge className="bg-primary/10 text-primary hover:bg-primary/20">Next</Badge>
                                                )}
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
                 <Card className="h-full bg-slate-950 text-slate-50 border-slate-800 flex flex-col">
                    <CardHeader className="py-3 border-b border-slate-900">
                        <CardTitle className="text-xs font-mono flex items-center gap-2">
                            <Terminal className="h-3 w-3" />
                            System Logs
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 p-0 min-h-0">
                        <ScrollArea className="h-full p-4">
                            <div className="font-mono text-xs space-y-1">
                                {logs.map((log, i) => (
                                    <div key={i} className="opacity-80 border-b border-slate-900/50 py-0.5 last:border-0">
                                        {log}
                                    </div>
                                ))}
                                {logs.length === 0 && (
                                    <span className="opacity-50 italic">No logs yet.</span>
                                )}
                            </div>
                        </ScrollArea>
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="history" className="flex-1 min-h-0">
                <Card className="h-full flex flex-col">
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
                                                        Session: {task.sessionId}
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
