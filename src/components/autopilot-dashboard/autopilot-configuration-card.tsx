"use client";

import { GitBranch, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Source } from "@/lib/jules-api";

import type { GeminiModelOption } from "./types";

type AutopilotConfigurationCardProps = {
  isActive: boolean;
  model: string;
  onModelChange: (value: string) => void;
  availableModels: GeminiModelOption[];
  sources: Source[];
  loadingSources: boolean;
  manualSourceMode: boolean;
  onManualSourceModeToggle: () => void;
  sourceId: string;
  onSourceIdChange: (value: string) => void;
  selectedBranch: string;
  onSelectedBranchChange: (value: string) => void;
  executionMode: "batch" | "continuous";
  onExecutionModeChange: (value: "batch" | "continuous") => void;
  ideasPerBatch: number;
  onIdeasPerBatchChange: (value: number) => void;
  geminiKey: string;
  onGeminiKeyChange: (value: string) => void;
};

// eslint-disable-next-line complexity
export function AutopilotConfigurationCard({
  isActive,
  model,
  onModelChange,
  availableModels,
  sources,
  loadingSources,
  manualSourceMode,
  onManualSourceModeToggle,
  sourceId,
  onSourceIdChange,
  selectedBranch,
  onSelectedBranchChange,
  executionMode,
  onExecutionModeChange,
  ideasPerBatch,
  onIdeasPerBatchChange,
  geminiKey,
  onGeminiKeyChange,
}: AutopilotConfigurationCardProps) {
  const selectedSource = sources.find((s) => s.name === sourceId);
  const branchList = selectedSource?.githubRepo?.branches;

  return (
    <Card className="rounded-[1.75rem] border-border/70 bg-card/85 shadow-sm shadow-black/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4" />
          Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="model-select" className="text-sm font-medium">
            Model
          </Label>
          <Select value={model} onValueChange={onModelChange} disabled={isActive}>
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
            <Label htmlFor="repo-input" className="text-sm font-medium">
              Repository
            </Label>
            {!loadingSources && sources.length > 0 && (
              <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={onManualSourceModeToggle}>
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
              onChange={(e) => onSourceIdChange(e.target.value)}
              disabled={isActive}
            />
          ) : (
            <Select value={sourceId} onValueChange={onSourceIdChange} disabled={isActive}>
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
          <Label htmlFor="branch-input" className="text-sm font-medium">
            Branch (Optional)
          </Label>
          <div className="relative">
            {!manualSourceMode && branchList && branchList.length > 0 ? (
              <Select value={selectedBranch} onValueChange={onSelectedBranchChange} disabled={isActive}>
                <SelectTrigger id="branch-input">
                  <SelectValue placeholder="Select branch (default: main)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="main">main (Default)</SelectItem>
                  {branchList.map((b) => (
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
                  onChange={(e) => onSelectedBranchChange(e.target.value)}
                  disabled={isActive}
                />
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="exec-mode" className="text-sm font-medium">
              Execution Strategy
            </Label>
            <Select
              value={executionMode}
              onValueChange={(v) => onExecutionModeChange(v as "batch" | "continuous")}
              disabled={isActive}
            >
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
            <Label htmlFor="ideas-count" className="text-sm font-medium">
              Ideas per Batch
            </Label>
            <Input
              id="ideas-count"
              type="number"
              min={1}
              max={20}
              value={ideasPerBatch}
              onChange={(e) => onIdeasPerBatchChange(parseInt(e.target.value, 10) || 5)}
              disabled={isActive}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="gemini-key" className="text-sm font-medium">
            Gemini API Key
          </Label>
          <Input
            id="gemini-key"
            type="password"
            placeholder="AIzaSy..."
            value={geminiKey}
            onChange={(e) => onGeminiKeyChange(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Required for brainstorming tasks. Stored locally.</p>
        </div>
      </CardContent>
    </Card>
  );
}
