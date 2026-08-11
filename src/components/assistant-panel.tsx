"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bot, ChevronDown, ChevronUp, FileText, Lightbulb, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getJulesClient } from "@/lib/jules-api";
import { useIsMobile } from "@/hooks/use-mobile";

type AssistantPanelProps = {
  title?: string;
  description?: string;
  contextLabel?: string;
  sessionId?: string;
  sessionTitle?: string;
  sessionState?: string;
};

const QUICK_ACTIONS = [
  {
    key: "summarize",
    label: "Summarize",
    icon: FileText,
    buildPrompt: (sessionLabel: string) =>
      `Summarize ${sessionLabel} so far. Focus on progress, blockers, and next steps.`,
  },
  {
    key: "explain",
    label: "Explain",
    icon: Lightbulb,
    buildPrompt: (sessionLabel: string) =>
      `Explain the latest activity in ${sessionLabel} and the reasoning behind it.`,
  },
  {
    key: "suggest",
    label: "Suggest",
    icon: Sparkles,
    buildPrompt: (sessionLabel: string) =>
      `Suggest the best next actions for ${sessionLabel}, including priorities and risks.`,
  },
];

const formatSessionState = (state?: string) => {
  if (!state) return "";
  return state.toLowerCase().replace(/_/g, " ");
};

function QuickActionButtons(props: {
  sessionLabel: string;
  isActionDisabled: boolean;
  onAction: (prompt: string) => void;
  isPending: boolean;
}) {
  const { sessionLabel, isActionDisabled, onAction, isPending } = props;
  return (
    <div className="grid gap-2 lg:grid-cols-3">
      {QUICK_ACTIONS.map((action) => (
        <Button
          key={action.key}
          variant="outline"
          className="h-auto min-h-11 justify-start gap-3 rounded-2xl border-border/80 bg-background/80 px-4 py-3 text-left shadow-token-sm hover:bg-accent/70"
          disabled={isActionDisabled || isPending}
          onClick={() => onAction(action.buildPrompt(sessionLabel))}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <action.icon className="h-4 w-4" />
          </span>
          <span className="flex flex-col items-start">
            <span className="font-medium text-foreground">{action.label}</span>
            <span className="text-xs text-muted-foreground">
              {action.key === "summarize"
                ? "Progress, blockers, next steps"
                : action.key === "explain"
                  ? "Latest activity and reasoning"
                  : "Recommended next actions"}
            </span>
          </span>
        </Button>
      ))}
    </div>
  );
}

export function AssistantPanel({
  title = "Assistant",
  description,
  contextLabel = "Context",
  sessionId,
  sessionTitle,
  sessionState,
}: AssistantPanelProps) {
  const client = getJulesClient();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [hasUserControlledOpen, setHasUserControlledOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const defaultDesktopOpen = Boolean(sessionId) && !isMobile;
  const open = !mounted ? false : hasUserControlledOpen ? isOpen : defaultDesktopOpen;

  const sessionLabel = useMemo(() => {
    if (sessionTitle) return `the session \"${sessionTitle}\"`;
    if (sessionId) return `the session ${sessionId}`;
    return "this page";
  }, [sessionId, sessionTitle]);

  const sendQuickAction = useMutation({
    mutationFn: async (prompt: string) => {
      if (!client || !sessionId) return;
      const normalizedId = sessionId.startsWith("sessions/")
        ? sessionId
        : `sessions/${sessionId}`;
      await client.sendMessage(normalizedId, prompt);
    },
    onSuccess: () => {
      if (!sessionId) return;
      queryClient.invalidateQueries({ queryKey: ["activities", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
    },
  });

  const isActionDisabled = !client || !sessionId || sendQuickAction.isPending;

  const headerBlock = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-token-sm">
            <Bot className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ui-label-caps inline-flex items-center rounded-full border border-border/70 bg-muted/60 px-2.5 py-1 tracking-[0.16em] text-muted-foreground">
                {contextLabel}
              </span>
              {sessionState ? (
                <Badge variant="outline" className="capitalize">
                  {formatSessionState(sessionState)}
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-2 text-lg font-semibold tracking-tight text-foreground md:text-xl">
              {title}
            </h2>
          </div>
        </div>
        {description ? (
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <span className="sr-only">Toggle assistant panel</span>
        </Button>
      </CollapsibleTrigger>
    </div>
  );

  const focusedRow = (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span className="font-medium text-foreground">Focused on</span>
      <span className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-sm text-foreground shadow-token-sm">
        {sessionTitle || sessionLabel}
      </span>
    </div>
  );

  const quickActionsBlock = (
    <>
      <QuickActionButtons
        sessionLabel={sessionLabel}
        isActionDisabled={isActionDisabled}
        isPending={sendQuickAction.isPending}
        onAction={(prompt) => sendQuickAction.mutate(prompt)}
      />
      {!sessionId && (
        <p className="text-xs leading-5 text-muted-foreground">
          Open a session to enable assistant actions.
        </p>
      )}
    </>
  );

  return (
    <>
      <div className="hidden min-w-0 md:block">
        <Collapsible
          open={open}
          onOpenChange={(nextOpen) => {
            setHasUserControlledOpen(true);
            setIsOpen(nextOpen);
          }}
          className="rounded-[1.75rem] border border-border/70 bg-card-gradient-muted shadow-token-sm"
        >
          <div className="flex flex-col gap-4 p-4 md:p-5">
            {headerBlock}
            {focusedRow}
            <CollapsibleContent className="grid gap-3 border-t border-border/70 pt-4 data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              {quickActionsBlock}
            </CollapsibleContent>
          </div>
        </Collapsible>
      </div>

      <div className="md:hidden">
        <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
          <SheetContent
            side="bottom"
            className="max-h-[88dvh] overflow-y-auto rounded-t-2xl border-border/70 bg-background"
          >
            <SheetHeader className="text-left">
              <SheetTitle>{title}</SheetTitle>
              <SheetDescription>
                {contextLabel}
                {sessionState ? ` · ${formatSessionState(sessionState)}` : ""}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4 flex flex-col gap-4">
              {focusedRow}
              {quickActionsBlock}
            </div>
          </SheetContent>
        </Sheet>
        <Button
          type="button"
          size="icon"
          className="fixed bottom-24 right-4 z-40 h-12 w-12 rounded-full shadow-lg"
          onClick={() => setMobileSheetOpen(true)}
        >
          <Bot className="h-6 w-6" aria-hidden />
          <span className="sr-only">Open assistant</span>
        </Button>
      </div>
    </>
  );
}
