"use client";

import {
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  FileCode2,
  Loader2,
  PauseCircle,
  PlayCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";

type AutopilotStatusCardProps = {
  isActive: boolean;
  isThinking: boolean;
  analysisSessionId: string | null;
  goal: string;
  repoSummary: string | null;
  onGoalChange: (value: string) => void;
  onToggle: () => void;
};

export function AutopilotStatusCard({
  isActive,
  isThinking,
  analysisSessionId,
  goal,
  repoSummary,
  onGoalChange,
  onToggle,
}: AutopilotStatusCardProps) {
  return (
    <Card
      className={`rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5 ${isActive ? "border-primary/35 bg-primary/5" : ""}`}
    >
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
          <Button size="sm" variant={isActive ? "destructive" : "default"} onClick={onToggle}>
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
          <Label htmlFor="goal-input" className="text-sm font-medium">
            Current Goal
          </Label>
          <Textarea
            id="goal-input"
            placeholder="E.g. Refactor the authentication system and add 90% test coverage."
            className="min-h-[100px] resize-none"
            value={goal}
            onChange={(e) => onGoalChange(e.target.value)}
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
  );
}
