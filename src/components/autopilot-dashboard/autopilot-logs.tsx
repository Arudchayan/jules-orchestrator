"use client";

import { Terminal } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAutopilotStore } from "@/lib/autopilot";

import { timeFormatter } from "./constants";

export function AutopilotLogs() {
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
