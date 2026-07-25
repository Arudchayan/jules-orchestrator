"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { TeamSummary, TeamsResponse } from "@/modules/shell/team-types";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function TeamSettingsPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");

  const derivedSlug = useMemo(() => slug || slugify(name), [name, slug]);

  useEffect(() => {
    let cancelled = false;

    async function loadTeams() {
      setIsLoading(true);
      setError("");
      try {
        const response = await fetch("/api/teams", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load teams.");
        const data = (await response.json()) as TeamsResponse;
        if (!cancelled) setTeams(data.teams);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load teams.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadTeams();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreateTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setError("");

    try {
      const response = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug: derivedSlug }),
      });
      const data = (await response.json()) as { team?: TeamSummary; error?: string };
      if (!response.ok || !data.team) {
        throw new Error(data.error || "Unable to create team.");
      }
      setTeams((current) => [data.team as TeamSummary, ...current]);
      setName("");
      setSlug("");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create team.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-0">
      <PageHeader
        title="Team settings"
        eyebrow="Settings"
        description="Create shared teams and confirm your role for multi-user operations."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            Create team
          </CardTitle>
          <CardDescription>Teams are always enabled for authenticated users.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={handleCreateTeam}>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Team name"
              aria-label="Team name"
              required
            />
            <Input
              value={slug}
              onChange={(event) => setSlug(slugify(event.target.value))}
              placeholder={slugify(name) || "team-slug"}
              aria-label="Team slug"
            />
            <Button type="submit" disabled={isCreating || !name.trim() || !derivedSlug}>
              {isCreating ? "Creating..." : "Create"}
            </Button>
          </form>
          {error ? (
            <div className="mt-4 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your teams</CardTitle>
          <CardDescription>Memberships returned by the teams API.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading teams...</p>
          ) : teams.length === 0 ? (
            <p className="text-sm text-muted-foreground">No teams yet. Create one to get started.</p>
          ) : (
            <div className="divide-y divide-border rounded-xl border">
              {teams.map((team) => (
                <div key={team.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{team.name}</p>
                    <p className="text-sm text-muted-foreground">{team.slug ?? team.id}</p>
                  </div>
                  <Badge variant="secondary" className="w-fit capitalize">
                    {team.role ?? "operator"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
