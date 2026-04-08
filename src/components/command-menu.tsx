"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  Calendar,
  Settings,
  LayoutDashboard,
  Bot,
  Workflow,
  ClipboardList,
  Zap,
  Activity,
  AlertTriangle,
  Moon,
  Sun,
  Monitor,
  PlusCircle
} from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
import { useAppStore } from "@/lib/store"
import { getJulesClient, getSessionId } from "@/lib/jules-api"
import {
  type FeatureKey,
  getDisabledFeatures,
  isFeatureEnabled,
} from "@/lib/feature-flags"

export function CommandMenu() {
  const [open, setOpen] = React.useState(false)
  const [modKey, setModKey] = React.useState("Ctrl")
  const router = useRouter()
  const { setTheme, workflows = [], runbooks = [] } = useAppStore()
  const disabled = React.useMemo(() => getDisabledFeatures(), [])
  const on = React.useCallback(
    (key: FeatureKey) => isFeatureEnabled(key, disabled),
    [disabled],
  )

  // Fetch recent sessions when menu is open
  const { data: sessionsData } = useQuery({
    queryKey: ["recent-sessions-command"],
    queryFn: () => getJulesClient()?.listSessions(10),
    enabled: open && typeof window !== "undefined",
    staleTime: 10000, // Keep fresh
  })

  React.useEffect(() => {
    const isApple =
      typeof navigator !== "undefined" &&
      (/Mac|iPhone|iPad|iPod/i.test(navigator.platform) ||
        /Mac OS X/.test(navigator.userAgent))
    setModKey(isApple ? "⌘" : "Ctrl")
  }, [])

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = React.useCallback((command: () => unknown) => {
    setOpen(false)
    command()
  }, [])

  const sessions = sessionsData?.sessions || []

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <div className="flex items-center justify-between border-b border-border/60 bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-sm text-foreground">
          <span className="text-primary">›</span>
          <span className="font-semibold">Command Shell</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {modKey} K
        </span>
      </div>
      <CommandInput className="font-mono" placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {(on("sessions") || on("workflows") || on("runbooks")) && (
          <CommandGroup heading="Actions">
            {on("sessions") && (
              <CommandItem onSelect={() => runCommand(() => router.push("/sessions/new"))}>
                <PlusCircle className="mr-2 h-4 w-4" />
                <span>Create New Session</span>
              </CommandItem>
            )}
            {on("workflows") && (
              <CommandItem onSelect={() => runCommand(() => router.push("/workflows"))}>
                <PlusCircle className="mr-2 h-4 w-4" />
                <span>Create New Workflow</span>
              </CommandItem>
            )}
            {on("runbooks") && (
              <CommandItem onSelect={() => runCommand(() => router.push("/runbooks"))}>
                <PlusCircle className="mr-2 h-4 w-4" />
                <span>Create New Runbook</span>
              </CommandItem>
            )}
          </CommandGroup>
        )}

        {(on("sessions") || on("workflows") || on("runbooks")) && <CommandSeparator />}

        {on("sessions") && sessions.length > 0 && (
          <>
            <CommandGroup heading="Recent Sessions">
              {sessions.map((session) => (
                <CommandItem
                  key={getSessionId(session)}
                  onSelect={() => runCommand(() => router.push(`/sessions/${getSessionId(session)}`))}
                  value={`session ${session.title || ""} ${getSessionId(session)}`}
                >
                  <Bot className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span className="truncate">{session.title || "Untitled Session"}</span>
                  <span className="ml-2 text-xs text-muted-foreground truncate opacity-50">
                    {getSessionId(session).substring(0, 8)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {on("workflows") && workflows.length > 0 && (
          <>
            <CommandGroup heading="Workflows">
              {workflows.map((workflow) => (
                <CommandItem
                  key={workflow.id}
                  onSelect={() => runCommand(() => router.push(`/workflows/${workflow.id}`))}
                  value={`workflow ${workflow.name}`}
                >
                  <Workflow className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>{workflow.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {on("runbooks") && runbooks.length > 0 && (
          <>
            <CommandGroup heading="Runbooks">
              {runbooks.map((runbook) => (
                <CommandItem
                  key={runbook.id}
                  onSelect={() => runCommand(() => router.push(`/runbooks?q=${encodeURIComponent(runbook.name)}`))}
                  value={`runbook ${runbook.name}`}
                >
                  <ClipboardList className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>{runbook.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runCommand(() => router.push("/"))}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>Dashboard</span>
          </CommandItem>
          {on("incidents") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/incidents"))}>
              <AlertTriangle className="mr-2 h-4 w-4" />
              <span>Incidents</span>
            </CommandItem>
          )}
          {on("sessions") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/sessions"))}>
              <Bot className="mr-2 h-4 w-4" />
              <span>All Sessions</span>
            </CommandItem>
          )}
          {on("workflows") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/workflows"))}>
              <Workflow className="mr-2 h-4 w-4" />
              <span>All Workflows</span>
            </CommandItem>
          )}
          {on("runbooks") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/runbooks"))}>
              <ClipboardList className="mr-2 h-4 w-4" />
              <span>Runbooks</span>
            </CommandItem>
          )}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Tools">
          {on("scheduler") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/scheduler"))}>
              <Calendar className="mr-2 h-4 w-4" />
              <span>Scheduler</span>
            </CommandItem>
          )}
          {on("integrations") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/integrations"))}>
              <Zap className="mr-2 h-4 w-4" />
              <span>Integrations</span>
            </CommandItem>
          )}
          {on("health") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/health"))}>
              <Activity className="mr-2 h-4 w-4" />
              <span>Codebase Health</span>
            </CommandItem>
          )}
          {on("audit") && (
            <CommandItem onSelect={() => runCommand(() => router.push("/audit"))}>
              <Activity className="mr-2 h-4 w-4" />
              <span>Audit Log</span>
            </CommandItem>
          )}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Settings">
          <CommandItem onSelect={() => runCommand(() => router.push("/settings"))}>
            <Settings className="mr-2 h-4 w-4" />
            <span>Settings</span>
            <CommandShortcut>⌘S</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Theme">
          <CommandItem onSelect={() => runCommand(() => setTheme("light"))}>
            <Sun className="mr-2 h-4 w-4" />
            <span>Light</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => setTheme("dark"))}>
            <Moon className="mr-2 h-4 w-4" />
            <span>Dark</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => setTheme("system"))}>
            <Monitor className="mr-2 h-4 w-4" />
            <span>System</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
