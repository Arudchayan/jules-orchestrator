"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  Settings,
  Bot,
  FileText,
  Inbox,
  LayoutDashboard,
  ChartNoAxesCombined,
  ListChecks,
  ShieldAlert,
  Users,
  KeyRound,
  Workflow,
  Zap,
  Moon,
  Sun,
  Monitor,
  PlusCircle,
  CheckCircle2,
  MessageSquare,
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
import { ShortcutHint } from "@/components/ui/tooltip"
import { useAppStore } from "@/lib/store"
import { getJulesClient, getSessionId, type Session } from "@/modules/jules-bridge"
import { isTypingInInput } from "@/lib/utils"

export function CommandMenu() {
  const [open, setOpen] = React.useState(false)
  const [modKey, setModKey] = React.useState("Ctrl")
  const router = useRouter()
  const setTheme = useAppStore((s) => s.setTheme)
  const workflows = useAppStore((s) => s.workflows ?? [])

  const { data: sessionsData } = useQuery({
    queryKey: ["recent-sessions-command"],
    queryFn: () => getJulesClient()?.listSessions(10),
    enabled: open && typeof window !== "undefined",
    staleTime: 10000,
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
        if (isTypingInInput(e)) return
        e.preventDefault()
        setOpen((o) => !o)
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
  const awaitingPlanSession = sessions.find(
    (session: Session) => session.state === "AWAITING_PLAN_APPROVAL",
  )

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

        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => runCommand(() => router.push("/sessions/new"))}>
            <PlusCircle className="mr-2 h-4 w-4" />
            <span>Create New Session</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/inbox?column=NeedsYou"))}>
            <Inbox className="mr-2 h-4 w-4" />
            <span>Jump to NeedsYou</span>
            <CommandShortcut><ShortcutHint shortcut="G I" /></CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/inbox?column=NeedsYou&bulk=note"))}>
            <MessageSquare className="mr-2 h-4 w-4" />
            <span>Bulk note visible NeedsYou</span>
            <CommandShortcut><ShortcutHint shortcut="B N" /></CommandShortcut>
          </CommandItem>
          {awaitingPlanSession ? (
            <CommandItem
              onSelect={() =>
                runCommand(() => router.push(`/sessions/${getSessionId(awaitingPlanSession)}`))
              }
              value={`approve awaiting plan ${awaitingPlanSession.title || ""} ${getSessionId(awaitingPlanSession)}`}
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              <span>Approve awaiting plan</span>
              <CommandShortcut><ShortcutHint shortcut="A" /></CommandShortcut>
            </CommandItem>
          ) : null}
          <CommandItem onSelect={() => runCommand(() => router.push("/workflows"))}>
            <PlusCircle className="mr-2 h-4 w-4" />
            <span>Open Workflows</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {sessions.length > 0 && (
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

        {workflows.length > 0 && (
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

        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runCommand(() => router.push("/dashboard"))}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>Dashboard</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/inbox"))}>
            <Inbox className="mr-2 h-4 w-4" />
            <span>Inbox</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/analytics"))}>
            <ChartNoAxesCombined className="mr-2 h-4 w-4" />
            <span>Analytics</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/audit"))}>
            <ListChecks className="mr-2 h-4 w-4" />
            <span>Audit</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/adversarial"))}>
            <ShieldAlert className="mr-2 h-4 w-4" />
            <span>Adversarial Analysis</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/sessions/new"))}>
            <Bot className="mr-2 h-4 w-4" />
            <span>New Session</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/workflows"))}>
            <Workflow className="mr-2 h-4 w-4" />
            <span>All Workflows</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/automation/templates"))}>
            <FileText className="mr-2 h-4 w-4" />
            <span>Automation Templates</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/integrations"))}>
            <Zap className="mr-2 h-4 w-4" />
            <span>Integrations</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/settings"))}>
            <Settings className="mr-2 h-4 w-4" />
            <span>Settings</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/settings/team"))}>
            <Users className="mr-2 h-4 w-4" />
            <span>Team</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => router.push("/setup"))}>
            <KeyRound className="mr-2 h-4 w-4" />
            <span>Setup</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Help">
          <CommandItem onSelect={() => runCommand(() => {
            const event = new KeyboardEvent("keydown", { key: "?", bubbles: true })
            document.dispatchEvent(event)
          })}>
            <Monitor className="mr-2 h-4 w-4" />
            <span>Keyboard Shortcuts</span>
            <CommandShortcut><ShortcutHint shortcut="?" /></CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Settings">
          <CommandItem onSelect={() => runCommand(() => router.push("/settings"))}>
            <Settings className="mr-2 h-4 w-4" />
            <span>Settings</span>
            <CommandShortcut><ShortcutHint shortcut="CMD+S" /></CommandShortcut>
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
