"use client"

import { AlertCircle, Check, Inbox, Key, Loader2, ShieldAlert, Workflow } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"

import { useSettingsPage } from "../settings/use-settings-page"

export default function SetupPage() {
  const router = useRouter()
  const [apiKeyLiveMessage, setApiKeyLiveMessage] = useState("")
  const [apiKeyTouched, setApiKeyTouched] = useState(false)
  const {
    apiKeyInput,
    setApiKeyInput,
    isValidating,
    status,
    hasKey,
    errorMessage,
    errorDetails,
    errorLog,
    handleSaveApiKey,
    handleClearApiKey,
  } = useSettingsPage({
    onApiKeySaved: () => {
      toast.success("Jules API key saved", {
        description: "Opening your inbox.",
      })
      setApiKeyLiveMessage("Jules API key saved. Opening your inbox.")
      router.push("/inbox")
    },
  })

  const saveDisabled = !apiKeyInput.trim() || isValidating
  // Touched-only format hint (F51): non-blocking — unusually short pasted keys
  // are almost always truncated, so say so before the server round-trip.
  const showTruncatedHint =
    apiKeyTouched && apiKeyInput.trim().length > 0 && apiKeyInput.trim().length < 12
  const setupSteps = [
    {
      title: "Connect Jules",
      description: "Paste your Jules API key from jules.google.com/settings.",
      icon: Key,
    },
    {
      title: "Validate access",
      description: "The app verifies the key against the live Jules API.",
      icon: Check,
    },
    {
      title: "Open your inbox",
      description: "Triage needs-you sessions and reply directly from the fleet.",
      icon: Inbox,
    },
  ]
  const capabilities = [
    { title: "Session triage", description: "Needs-you inbox with bulk replies.", icon: Inbox },
    { title: "Threat Lab", description: "Prompt red-team scans and drills.", icon: ShieldAlert },
    { title: "Automation", description: "Durable workflow runs and approvals.", icon: Workflow },
  ]

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="sr-only" aria-live="polite" aria-relevant="additions text">
        {apiKeyLiveMessage}
      </div>

      <PageHeader title="Setup" eyebrow="Configuration" />

      <div className="grid gap-3 sm:grid-cols-3" aria-label="Setup steps">
        {setupSteps.map((step, index) => (
          <div
            key={step.title}
            className="rounded-2xl border border-border/70 bg-card-gradient p-4 shadow-token-sm"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <step.icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="ui-label-caps text-muted-foreground">Step {index + 1}</span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-foreground">{step.title}</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{step.description}</p>
          </div>
        ))}
      </div>

      <Card className="overflow-hidden border-primary/30 bg-card-gradient shadow-token-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Key className="h-5 w-5 text-primary" />
            </span>
            Connect Jules
          </CardTitle>
          <CardDescription>
            Add your Jules API key to load sessions, send replies, and triage your inbox.{" "}
            <a
              href="https://jules.google.com/settings"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary hover:underline"
            >
              Get your key
            </a>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasKey ? (
            <div className="space-y-4 rounded-xl border bg-background/80 p-4">
              <div className="flex items-center gap-3">
                <Check className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium text-primary">Jules API key configured</p>
                  <p className="text-sm text-muted-foreground">
                    Continue to the inbox or replace the saved key below.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => router.push("/inbox")}>Open Inbox</Button>
                <Button variant="outline" onClick={handleClearApiKey}>
                  Replace Key
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label htmlFor="jules-api-key" className="text-sm font-medium text-foreground">
                  Jules API key
                </label>
                <Input
                  id="jules-api-key"
                  type="password"
                  placeholder="Enter your Jules API key..."
                  autoComplete="off"
                  value={apiKeyInput}
                  onChange={(event) => setApiKeyInput(event.target.value)}
                  onBlur={() => setApiKeyTouched(true)}
                  aria-describedby={showTruncatedHint ? "jules-api-key-hint" : undefined}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !saveDisabled) {
                      void handleSaveApiKey()
                    }
                  }}
                />
                {showTruncatedHint ? (
                  <p id="jules-api-key-hint" className="text-xs text-muted-foreground">
                    That key looks unusually short — check for truncation before validating.
                  </p>
                ) : null}
              </div>

              {status === "error" && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="space-y-3 rounded-xl border border-destructive/50 bg-card p-4"
                >
                  <div className="flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle className="mt-0.5 h-4 w-4" />
                    <div>
                      <p className="font-medium">Unable to validate API key.</p>
                      <p>
                        {errorMessage || "Invalid API key. Please check and try again."}
                      </p>
                    </div>
                  </div>
                  {errorDetails && (
                    <div className="whitespace-pre-wrap rounded-lg bg-background/50 p-3 font-mono text-xs">
                      {errorDetails}
                    </div>
                  )}
                  {errorLog.length > 0 && (
                    <div className="text-xs">
                      <p className="mb-2 font-medium">Debug log</p>
                      <div className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-background/50 p-3 font-mono">
                        {errorLog.join("\n")}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <Button onClick={() => void handleSaveApiKey()} disabled={saveDisabled} className="w-full">
                {isValidating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {isValidating ? "Validating Jules API key..." : "Validate and Continue"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        {capabilities.map((capability) => (
          <div
            key={capability.title}
            className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/60 p-4 shadow-token-sm"
          >
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <capability.icon className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{capability.title}</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{capability.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
