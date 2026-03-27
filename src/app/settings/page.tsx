"use client"

import { useState, useEffect, useRef } from "react"
import { Key, Check, AlertCircle, Trash2, Moon, Sun, Monitor, User, Download, Upload } from "lucide-react"
import { useSession, signIn, signOut } from "next-auth/react"
import Image from "next/image"
import { toast } from "sonner"

import { PageHeader } from "@/components/page-header"
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog"
import { setApiKey, clearApiKey, hasApiKey, getJulesClient, JulesApiError } from "@/lib/jules-api"
import { useAppStore } from "@/lib/store"
import { exportData, importData } from "@/lib/data-management"

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
})

export default function SettingsPage() {
    const [apiKeyInput, setApiKeyInput] = useState("")
    const [isValidating, setIsValidating] = useState(false)
    const [status, setStatus] = useState<"idle" | "success" | "error">("idle")
    const [hasKey, setHasKey] = useState(false)
    const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [errorDetails, setErrorDetails] = useState<string | null>(null)
    const [errorLog, setErrorLog] = useState<string[]>([])
    const { theme, setTheme } = useAppStore()
    const { data: session } = useSession()

    // Import state
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)
    const [pendingImportFile, setPendingImportFile] = useState<File | null>(null)

    const applyThemeToRoot = (nextTheme: "dark" | "light" | "system") => {
        const root = document.documentElement
        root.classList.remove("dark", "light", "system")

        if (nextTheme === "system") {
            const resolved = window.matchMedia("(prefers-color-scheme: dark)").matches
                ? "dark"
                : "light"
            root.classList.add("system", resolved)
            return
        }

        root.classList.add(nextTheme)
    }

    const handleThemeChange = (nextTheme: "dark" | "light" | "system") => {
        setTheme(nextTheme)
        applyThemeToRoot(nextTheme)
    }

    const themeOptions: Array<{ value: "dark" | "light" | "system"; icon: typeof Moon; label: string }> = [
      { value: "dark", icon: Moon, label: "Dark" },
      { value: "light", icon: Sun, label: "Light" },
      { value: "system", icon: Monitor, label: "System" },
    ]

    const handleThemePickerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      const currentIndex = themeOptions.findIndex((option) => option.value === theme)

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault()
        const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % themeOptions.length : 0
        handleThemeChange(themeOptions[nextIndex].value)
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault()
        const prevIndex = currentIndex >= 0 ? (currentIndex - 1 + themeOptions.length) % themeOptions.length : 0
        handleThemeChange(themeOptions[prevIndex].value)
      }

      if (event.key === "Home") {
        event.preventDefault()
        handleThemeChange(themeOptions[0].value)
      }

      if (event.key === "End") {
        event.preventDefault()
        handleThemeChange(themeOptions[themeOptions.length - 1].value)
      }
    }

    useEffect(() => {
        setHasKey(hasApiKey())
    }, [])

    const handleSaveApiKey = async () => {
        if (!apiKeyInput.trim()) return

        setIsValidating(true)
        setStatus("idle")
        setErrorMessage(null)
        setErrorDetails(null)

        try {
            setApiKey(apiKeyInput.trim())
            const client = getJulesClient()
            await client?.listSources(1)

            setStatus("success")
            setHasKey(true)
            setApiKeyInput("")
        } catch (error) {
            setStatus("error")
            clearApiKey()
            let message = "Unknown error while validating API key."
            let detail = "No additional error details available."

            if (error instanceof JulesApiError) {
                message = `API request failed (HTTP ${error.status}).`
                detail = `HTTP ${error.status}\n${error.body || "No response body returned."}`
            } else if (error instanceof Error) {
                message = error.message
                detail = error.message
            } else if (typeof error === "string") {
                message = error
                detail = error
            }

            setErrorMessage(message)
            setErrorDetails(detail)
            setErrorLog((prev) => [
                ...prev,
                `[${timeFormatter.format(Date.now())}] ${detail}`,
            ])
        } finally {
            setIsValidating(false)
        }
    }

    const handleClearApiKey = () => {
        clearApiKey()
        setHasKey(false)
        setStatus("idle")
    }

    const handleImportClick = () => {
        fileInputRef.current?.click()
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setPendingImportFile(file)
            setIsImportModalOpen(true)
        }
        // Reset input value so same file can be selected again if needed
        e.target.value = ""
    }

    const confirmImport = async () => {
        if (!pendingImportFile) return

        try {
            const text = await pendingImportFile.text()
            const result = importData(text)

            if (result.success) {
                toast.success(result.message)
                setIsImportModalOpen(false)
                setPendingImportFile(null)
            } else {
                toast.error(result.message)
                setIsImportModalOpen(false)
            }
        } catch (error) {
            toast.error("Failed to read file")
            console.error(error)
        }
    }

    return (
        <div className="max-w-3xl mx-auto flex flex-col gap-4 md:gap-6 p-0">
            <PageHeader
                title="Settings"
                description="Configure authentication, API access, data backups, and visual preferences."
            />

            {/* Account */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <User className="h-5 w-5 text-primary" />
                        </div>
                        Account
                    </CardTitle>
                    <CardDescription>
                        {session ? "You are signed in" : "Sign in to sync your preferences"}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {session ? (
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                {session.user?.image ? (
                                    <Image
                                        src={session.user.image}
                                        alt={session.user.name || "User"}
                                        width={40}
                                        height={40}
                                        className="h-10 w-10 rounded-full border"
                                    />
                                ) : (
                                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                                        <User className="h-5 w-5 text-muted-foreground" />
                                    </div>
                                )}
                                <div>
                                    <p className="font-medium">{session.user?.name}</p>
                                    <p className="text-sm text-muted-foreground">{session.user?.email}</p>
                                </div>
                            </div>
                            <Button variant="outline" onClick={() => signOut()}>
                                Sign Out
                            </Button>
                        </div>
                    ) : (
                        <Button onClick={() => signIn("google")}>
                            Sign in with Google
                        </Button>
                    )}
                </CardContent>
            </Card>

            {/* API Key */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Key className="h-5 w-5 text-primary" />
                        </div>
                        API Key
                    </CardTitle>
                    <CardDescription>
                        Your Jules API key is used to authenticate requests.{" "}
                        <a
                            href="https://jules.google.com/settings"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary hover:underline"
                        >
                            Get your key →
                        </a>
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {hasKey ? (
                        <div className="flex items-center justify-between rounded-xl border bg-muted/50 p-4">
                            <div className="flex items-center gap-3">
                                <Check className="h-5 w-5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">API Key configured</span>
                            </div>
                            <Button variant="destructive" size="sm" onClick={handleClearApiKey}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Remove
                            </Button>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <Input
                                    type="password"
                                    placeholder="Enter your Jules API key..."
                                    aria-label="Jules API key"
                                    value={apiKeyInput}
                                    onChange={(e) => setApiKeyInput(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleSaveApiKey()}
                                />
                            </div>

                            {status === "error" && (
                                <div className="space-y-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
                                    <div className="flex items-start gap-2 text-destructive text-sm">
                                        <AlertCircle className="h-4 w-4 mt-0.5" />
                                        <div>
                                            <p className="font-medium">
                                                Unable to validate API key.
                                            </p>
                                            <p className="opacity-90">
                                                {errorMessage ||
                                                    "Invalid API key. Please check and try again."}
                                            </p>
                                        </div>
                                    </div>
                                    {errorDetails && (
                                        <div className="text-xs bg-background/50 rounded-lg p-3 font-mono whitespace-pre-wrap">
                                            {errorDetails}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleSaveApiKey}
                                            disabled={isValidating || !apiKeyInput.trim()}
                                        >
                                            Retry validation
                                        </Button>
                                    </div>
                                    {errorLog.length > 0 && (
                                        <div className="text-xs opacity-80">
                                            <p className="mb-2 font-medium">
                                                Debug log
                                            </p>
                                            <div className="max-h-40 overflow-auto rounded-lg bg-background/50 p-3 font-mono whitespace-pre-wrap">
                                                {errorLog.join("\n")}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <Button
                                onClick={handleSaveApiKey}
                                disabled={!apiKeyInput.trim() || isValidating}
                                className="w-full"
                            >
                                {isValidating ? "Validating..." : "Save API Key"}
                            </Button>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Data Management */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Upload className="h-5 w-5 text-primary" />
                        </div>
                        Data Management
                    </CardTitle>
                    <CardDescription>Backup and restore your configuration</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 sm:flex-row">
                    <Button variant="outline" className="flex-1" onClick={exportData}>
                        <Download className="mr-2 h-4 w-4" />
                        Export Data
                    </Button>
                    <Button variant="outline" className="flex-1" onClick={handleImportClick}>
                        <Upload className="mr-2 h-4 w-4" />
                        Import Data
                    </Button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept=".json"
                        onChange={handleFileChange}
                    />
                </CardContent>
            </Card>

            {/* Theme */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Sun className="h-5 w-5 text-primary" />
                        </div>
                        Appearance
                    </CardTitle>
                    <CardDescription>Customize the look and feel</CardDescription>
                </CardHeader>
                <CardContent>
                    <div
                      className="grid gap-3 sm:grid-cols-3"
                      role="radiogroup"
                      aria-label="Select a theme"
                      onKeyDown={handleThemePickerKeyDown}
                    >
                        {themeOptions.map(({ value, icon: Icon, label }) => {
                            const selected = theme === value

                            return (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    tabIndex={selected ? 0 : -1}
                                    onClick={() => handleThemeChange(value as "dark" | "light" | "system")}
                                    className={`group flex flex-1 flex-col items-center gap-2 rounded-xl border p-4 transition-all hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                                        selected
                                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                                            : "border-border"
                                    }`}
                                >
                                    <div className="relative">
                                        <Icon
                                            className={`h-5 w-5 transition-colors ${
                                                selected
                                                    ? "text-primary"
                                                    : "text-muted-foreground group-hover:text-foreground"
                                            }`}
                                        />
                                        {selected ? (
                                            <div className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary animate-in zoom-in duration-200">
                                                <Check className="h-2 w-2 text-primary-foreground" />
                                            </div>
                                        ) : null}
                                    </div>
                                    <span
                                        className={`text-sm transition-colors ${
                                            selected
                                                ? "font-medium text-primary"
                                                : "text-muted-foreground group-hover:text-foreground"
                                        }`}
                                    >
                                        {label}
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-destructive/50">
                <CardHeader>
                    <CardTitle className="text-destructive">Danger Zone</CardTitle>
                    <CardDescription>Irreversible actions</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button
                        variant="destructive"
                        onClick={() => setIsClearDataModalOpen(true)}
                    >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Clear All Data
                    </Button>
                </CardContent>
            </Card>

            {/* Import Confirmation Dialog */}
            <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Import Data?</DialogTitle>
                        <DialogDescription>
                            This will overwrite your current configuration (workflows, skills, settings).
                            This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <p className="text-sm text-muted-foreground">
                            File: <span className="font-medium text-foreground">{pendingImportFile?.name}</span>
                        </p>
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsImportModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={confirmImport}>
                            Confirm Import
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={isClearDataModalOpen} onOpenChange={setIsClearDataModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Clear All Data?</DialogTitle>
                        <DialogDescription>
                            This will permanently remove all locally stored settings and cached data. This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setIsClearDataModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                clearApiKey()
                                localStorage.removeItem("jules-orchestrator-store")
                                window.location.reload()
                            }}
                        >
                            Confirm Clear
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
