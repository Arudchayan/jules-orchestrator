"use client";

import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AutopilotTask } from "@/lib/autopilot";

import { AutopilotLogs } from "./autopilot-logs";

type AutopilotActivityTabsProps = {
  queue: AutopilotTask[];
  history: AutopilotTask[];
  isActive: boolean;
  onClearQueue: () => void;
  onRemoveTask: (taskId: string) => void;
  onMoveTask: (taskId: string, direction: "up" | "down") => void;
};

export function AutopilotActivityTabs({
  queue,
  history,
  isActive,
  onClearQueue,
  onRemoveTask,
  onMoveTask,
}: AutopilotActivityTabsProps) {
  return (
    <Tabs defaultValue="queue" className="flex-1 flex flex-col">
      <div className="flex items-center justify-between pb-4">
        <TabsList className="h-11 rounded-full border border-border/70 bg-card/75 p-1 shadow-sm shadow-black/5">
          <TabsTrigger value="queue">Task Queue ({queue.length})</TabsTrigger>
          <TabsTrigger value="logs">Live Logs</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        {queue.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClearQueue} disabled={isActive}>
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
                            <Badge
                              variant="outline"
                              className={
                                task.priority === "high"
                                  ? "text-destructive border-destructive/30"
                                  : task.priority === "medium"
                                    ? "text-accent border-accent/30"
                                    : "text-primary border-primary/30"
                              }
                            >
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
                            onClick={() => onMoveTask(task.id, "up")}
                            aria-label="Move task up"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-muted-foreground hover:text-foreground"
                            disabled={isActive || i === queue.length - 1}
                            onClick={() => onMoveTask(task.id, "down")}
                            aria-label="Move task down"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-muted-foreground hover:text-destructive"
                            disabled={isActive}
                            onClick={() => onRemoveTask(task.id)}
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
  );
}
