"use client";

import { AlertCircle, Inbox } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export function NoApiKeyState() {
  return (
    <div className="mx-auto flex min-h-[54vh] max-w-2xl flex-col items-center justify-center rounded-3xl border border-border/70 bg-card-gradient p-8 text-center shadow-token-sm">
      <div className="rounded-2xl border border-border/80 bg-muted/60 p-4 shadow-token-sm">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
      </div>
      <div className="mt-6 space-y-3">
        <span className="ui-label-caps inline-flex items-center rounded-full border border-border/70 bg-muted/55 px-3 py-1 tracking-[0.18em] text-muted-foreground">
          Setup required
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">Connect Jules to open Inbox</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Add your Jules API key once, then triage sessions from this shared inbox.
        </p>
      </div>
      <Button asChild size="lg" className="mt-8 rounded-xl px-6">
        <Link href="/setup">Set up Jules API key</Link>
      </Button>
    </div>
  );
}

export function EmptyInboxState({
  hasFilter,
  onClearFilter,
}: {
  hasFilter: boolean;
  onClearFilter: () => void;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-border/80 bg-muted/20 p-8 text-center">
      <Inbox className="mx-auto h-10 w-10 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-semibold">
        {hasFilter ? "No sessions match this view" : "Inbox is clear"}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        {hasFilter
          ? "Clear filters or switch team spaces to widen the queue."
          : "Get the fleet flowing:"}
      </p>
      {!hasFilter ? (
        <ol className="mx-auto mt-4 max-w-md space-y-2 text-left text-sm">
          <li>
            <span className="font-medium text-foreground">1.</span>{" "}
            <Link href="/setup" className="font-medium text-primary hover:underline">
              Connect Jules
            </Link>{" "}
            <span className="text-muted-foreground">— paste an API key (takes under a minute).</span>
          </li>
          <li>
            <span className="font-medium text-foreground">2.</span>{" "}
            <Link href="/integrations" className="font-medium text-primary hover:underline">
              Add Slack or repo webhooks
            </Link>{" "}
            <span className="text-muted-foreground">— turn mentions and pushes into inbox cards.</span>
          </li>
          <li>
            <span className="font-medium text-foreground">3.</span>{" "}
            <Link href="/settings/team" className="font-medium text-primary hover:underline">
              Invite a teammate
            </Link>{" "}
            <span className="text-muted-foreground">— claim cards so two people never reply twice.</span>
          </li>
        </ol>
      ) : null}
      {hasFilter ? (
        <Button variant="outline" className="mt-4 rounded-xl" onClick={onClearFilter}>
          Show all columns
        </Button>
      ) : null}
    </div>
  );
}
