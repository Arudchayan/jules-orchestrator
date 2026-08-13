import { Bot, ShieldCheck } from "lucide-react";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-32 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />
        <div className="absolute bottom-0 left-[12%] h-56 w-72 rounded-full bg-chart-2/10 blur-3xl" />
        <div className="absolute right-[8%] top-1/3 h-64 w-72 rounded-full bg-chart-4/10 blur-3xl" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col">
        <header className="flex items-center gap-2.5 px-5 py-5 sm:px-8">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-token-sm">
            <Bot className="h-4 w-4" aria-hidden />
          </span>
          <span className="text-sm font-semibold tracking-tight text-foreground">Jules Fleet</span>
          <span className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-muted/45 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:inline-flex">
            <ShieldCheck className="h-3 w-3 text-success" aria-hidden />
            Command Center
          </span>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8">{children}</main>

        <footer className="flex flex-col items-center gap-1 px-5 pb-6 text-center text-xs text-muted-foreground">
          <p>Jules Orchestrator Fleet Command Center</p>
          <p className="text-[10px] opacity-70">Session triage · Automation · Threat Lab</p>
        </footer>
      </div>
    </div>
  );
}
