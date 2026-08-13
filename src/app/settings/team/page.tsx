"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Loader2, ShieldCheck, Users } from "lucide-react";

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
import type {
  Role,
  TeamMemberSummary,
  TeamMembersResponse,
  TeamSummary,
  TeamsResponse,
} from "@/modules/shell/team-types";

type TeamMemberState = {
  members: TeamMemberSummary[];
  email: string;
  role: Role;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string;
};

function createMemberState(): TeamMemberState {
  return {
    members: [],
    email: "",
    role: "operator",
    isLoading: false,
    isSubmitting: false,
    error: "",
  };
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function TeamOnboardingChecklist() {
  const items = [
    "Create or join a team with admin/operator/viewer roles.",
    "Store your server Jules key through PUT /api/settings/jules-key.",
    "Save a team space from Inbox for watched repo sets.",
    "Send a first Slack webhook to /api/webhooks/slack.",
    "Confirm automation, webhook, and operator events on Audit.",
  ];

  return (
    <Card className="border-border/70 bg-card-gradient shadow-token-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          Team onboarding checklist
        </CardTitle>
        <CardDescription>Run through this before the first team dogfood session.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3 text-sm text-muted-foreground">
          {items.map((item, index) => (
            <li key={item} className="flex gap-3 rounded-xl border border-border/70 bg-background/45 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {index + 1}
              </span>
              <span className="leading-6">{item}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export default function TeamSettingsPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [memberStateByTeam, setMemberStateByTeam] = useState<Record<string, TeamMemberState>>({});

  const derivedSlug = useMemo(() => slug || slugify(name), [name, slug]);

  const patchMemberState = (teamId: string, updates: Partial<TeamMemberState>) => {
    setMemberStateByTeam((current) => ({
      ...current,
      [teamId]: {
        ...(current[teamId] ?? createMemberState()),
        ...updates,
      },
    }));
  };

  useEffect(() => {
    let cancelled = false;

    async function loadTeams() {
      setIsLoading(true);
      setError("");
      try {
        const response = await fetch("/api/teams", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load teams.");
        const data = (await response.json()) as TeamsResponse;
        if (!cancelled) {
          setTeams(data.teams);
          setMemberStateByTeam((current) => {
            const next = { ...current };
            for (const team of data.teams) {
              next[team.id] = next[team.id] ?? createMemberState();
            }
            return next;
          });
        }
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
      patchMemberState(data.team.id, createMemberState());
      setName("");
      setSlug("");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create team.");
    } finally {
      setIsCreating(false);
    }
  }

  async function loadMembers(teamId: string) {
    patchMemberState(teamId, { isLoading: true, error: "" });
    try {
      const response = await fetch(`/api/teams/${teamId}/members`, { cache: "no-store" });
      const data = (await response.json()) as TeamMembersResponse | { error?: string };
      if (!("members" in data)) {
        throw new Error(data.error || "Unable to load team members.");
      }
      if (!response.ok) {
        throw new Error("Unable to load team members.");
      }
      patchMemberState(teamId, { members: data.members, isLoading: false });
    } catch (loadError) {
      patchMemberState(teamId, {
        isLoading: false,
        error: loadError instanceof Error ? loadError.message : "Unable to load team members.",
      });
    }
  }

  async function handleAddMember(event: FormEvent<HTMLFormElement>, teamId: string) {
    event.preventDefault();
    const state = memberStateByTeam[teamId] ?? createMemberState();
    patchMemberState(teamId, { isSubmitting: true, error: "" });

    try {
      const response = await fetch(`/api/teams/${teamId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: state.email, role: state.role }),
      });
      const data = (await response.json()) as { member?: TeamMemberSummary; error?: string };
      if (!response.ok || !data.member) {
        throw new Error(data.error || "Unable to add member.");
      }
      patchMemberState(teamId, {
        email: "",
        members: [
          data.member,
          ...state.members.filter((member) => member.user.email !== data.member?.user.email),
        ],
        isSubmitting: false,
      });
    } catch (addError) {
      patchMemberState(teamId, {
        isSubmitting: false,
        error: addError instanceof Error ? addError.message : "Unable to add member.",
      });
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-0">
      <PageHeader
        title="Team settings"
        eyebrow="Settings"
        description="Create shared teams and confirm your role for multi-user operations."
      />

      <TeamOnboardingChecklist />

      <Card className="border-border/70 bg-card-gradient shadow-token-sm">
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

      <Card className="border-border/70 bg-card-gradient shadow-token-sm">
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
              {teams.map((team) => {
                const memberState = memberStateByTeam[team.id] ?? createMemberState();
                const canInvite = (team.role ?? "operator") === "admin";

                return (
                <div key={team.id} className="space-y-4 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{team.name}</p>
                      <p className="text-sm text-muted-foreground">{team.slug ?? team.id}</p>
                    </div>
                    <Badge variant="secondary" className="w-fit capitalize">
                      {team.role ?? "operator"}
                    </Badge>
                  </div>

                  <div className="rounded-xl border bg-muted/20 p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-medium">Team members</p>
                        <p className="text-xs text-muted-foreground">
                          Add existing users by email. Teams are capped at 20 members.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void loadMembers(team.id)}
                        disabled={memberState.isLoading}
                      >
                        {memberState.isLoading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Refresh
                      </Button>
                    </div>

                    {canInvite ? (
                      <form
                        className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]"
                        onSubmit={(event) => void handleAddMember(event, team.id)}
                      >
                        <Input
                          type="email"
                          value={memberState.email}
                          onChange={(event) => patchMemberState(team.id, { email: event.target.value })}
                          placeholder="teammate@example.com"
                          aria-label={`Member email for ${team.name}`}
                          required
                        />
                        <select
                          value={memberState.role}
                          onChange={(event) =>
                            patchMemberState(team.id, { role: event.target.value as Role })
                          }
                          aria-label={`Member role for ${team.name}`}
                          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="operator">Operator</option>
                          <option value="viewer">Viewer</option>
                          <option value="admin">Admin</option>
                        </select>
                        <Button
                          type="submit"
                          disabled={memberState.isSubmitting || !memberState.email.trim()}
                        >
                          {memberState.isSubmitting ? "Adding..." : "Add member"}
                        </Button>
                      </form>
                    ) : (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Admin role required to add members.
                      </p>
                    )}

                    {memberState.error ? (
                      <div className="mt-3 rounded-lg border border-destructive/50 bg-destructive/10 p-2 text-sm text-destructive">
                        {memberState.error}
                      </div>
                    ) : null}

                    <div className="mt-3 space-y-2">
                      {memberState.members.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          Refresh members or add a teammate to see the roster.
                        </p>
                      ) : (
                        memberState.members.map((member) => (
                          <div
                            key={member.id}
                            className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-sm"
                          >
                            <span className="truncate">{member.user.email}</span>
                            <Badge variant="outline" className="capitalize">
                              {member.role}
                            </Badge>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
