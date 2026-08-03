"use client"

import { AlertCircle, Check, Key, Loader2 } from "lucide-react"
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

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="sr-only" aria-live="polite" aria-relevant="additions text">
        {apiKeyLiveMessage}
      </div>

      <PageHeader title="Setup" eyebrow="Configuration" />

      <Card className="overflow-hidden border-primary/30 bg-primary/5 shadow-token-sm">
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
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !saveDisabled) {
                      void handleSaveApiKey()
                    }
                  }}
                />
              </div>

              {status === "error" && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="space-y-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4"
                >
                  <div className="flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle className="mt-0.5 h-4 w-4" />
                    <div>
                      <p className="font-medium">Unable to validate API key.</p>
                      <p className="opacity-90">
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
                    <div className="text-xs opacity-80">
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
    </div>
  )
}
