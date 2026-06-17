"use client"

import { useState } from "react"
import Link from "next/link"
import { Key, Check, AlertCircle, Trash2, User, Download, Upload, Lock, Loader2, Bot, PlusCircle } from "lucide-react"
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
import { clearApiKey } from "@/lib/jules-api"
import {
  SettingsAppearanceCard,
} from "./components/settings-appearance-card"
import { useSettingsPage } from "./use-settings-page"

export default function SettingsPage() {
    const [apiKeyLiveMessage, setApiKeyLiveMessage] = useState("")
    const {
        user,
        signOut,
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
        theme,
        handleThemeChange,
        handleThemePickerKeyDown,
        newPassword,
        setNewPassword,
        confirmNewPassword,
        setConfirmNewPassword,
        isChangingPassword,
        handleChangePassword,
        fileInputRef,
        isImportModalOpen,
        setIsImportModalOpen,
        pendingImportFile,
        handleImportClick,
        handleFileChange,
        confirmImport,
        isClearDataModalOpen,
        setIsClearDataModalOpen,
    } = useSettingsPage({
        onApiKeySaved: () => {
            toast.success("Jules API key saved", { description: "Sessions are ready to use." })
            setApiKeyLiveMessage("Jules API key saved. Sessions are ready to use.")
        },
    })

    return (
        <div className="max-w-4xl mx-auto flex flex-col gap-4 md:gap-6 p-0">
            <div className="sr-only" aria-live="polite" aria-relevant="additions text">
                {apiKeyLiveMessage}
            </div>
            <PageHeader title="Settings" />

            {/* Account */}
            <Card className="order-2">
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <User className="h-5 w-5 text-primary" />
                        </div>
                        Account
                    </CardTitle>
                    <CardDescription>
                        {user ? "You are signed in" : "Not signed in"}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {user ? (
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                {user.image ? (
                                    <Image
                                        src={user.image}
                                        alt={user.name ?? "User"}
                                        width={40}
                                        height={40}
                                        priority
                                        className="h-10 w-10 rounded-full border"
                                    />
                                ) : (
                                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                                        <User className="h-5 w-5 text-muted-foreground" />
                                    </div>
                                )}
                                <div>
                                    <p className="font-medium">
                                        {user.name?.trim() && user.email && user.name.trim() === user.email.trim()
                                            ? user.email
                                            : user.name || user.email}
                                    </p>
                                    {user.name?.trim() &&
                                    user.email &&
                                    user.name.trim() !== user.email.trim() ? (
                                        <p className="text-sm text-muted-foreground">{user.email}</p>
                                    ) : null}
                                </div>
                            </div>
                            <Button variant="outline" onClick={() => void signOut()}>
                                Sign Out
                            </Button>
                        </div>
                    ) : null}
                </CardContent>
            </Card>

            {/* Change Password */}
            {user && (
                <Card className="order-3">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                                <Lock className="h-5 w-5 text-primary" />
                            </div>
                            Change Password
                        </CardTitle>
                        <CardDescription>Update your account password</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <label htmlFor="newPassword" className="text-sm font-medium leading-none">
                                New Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <input
                                    id="newPassword"
                                    type="password"
                                    placeholder="••••••••"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    minLength={6}
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="confirmNewPassword" className="text-sm font-medium leading-none">
                                Confirm New Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <input
                                    id="confirmNewPassword"
                                    type="password"
                                    placeholder="••••••••"
                                    value={confirmNewPassword}
                                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    minLength={6}
                                />
                            </div>
                        </div>
                        <Button
                            onClick={handleChangePassword}
                            disabled={isChangingPassword || !newPassword || !confirmNewPassword}
                        >
                            {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Update Password
                        </Button>
                    </CardContent>
                </Card>
            )}

            {/* API Key */}
            <Card className="order-1 border-primary/30 bg-primary/5">
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Key className="h-5 w-5 text-primary" />
                        </div>
                        Jules Connection
                    </CardTitle>
                    <CardDescription>
                        Connect Jules first. This unlocks sessions, dashboard metrics, repositories, and new session creation.{" "}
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
                                <Check className="h-5 w-5 text-primary" />
                                <span className="text-primary dark:text-primary font-medium">Jules API key configured</span>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/sessions">
                                        <Bot className="mr-2 h-4 w-4" />
                                        View sessions
                                    </Link>
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/sessions/new">
                                        <PlusCircle className="mr-2 h-4 w-4" />
                                        New session
                                    </Link>
                                </Button>
                                <Button variant="destructive" size="sm" onClick={handleClearApiKey}>
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Remove
                                </Button>
                            </div>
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
                                    onKeyDown={(e) => e.key === "Enter" && void handleSaveApiKey()}
                                />
                            </div>

                            {status === "error" && (
                                <div role="alert" aria-live="assertive" className="space-y-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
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
                                            onClick={() => void handleSaveApiKey()}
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
                                onClick={() => void handleSaveApiKey()}
                                disabled={!apiKeyInput.trim() || isValidating}
                                className="w-full"
                            >
                                {isValidating ? "Validating Jules API key..." : "Validate and Save Jules API Key"}
                            </Button>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Data Management */}
            <Card className="order-4">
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
                    <Button variant="outline" className="flex-1" onClick={async () => { const { exportData } = await import("@/lib/data-management"); exportData(); }}>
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

            <div className="order-5">
            <SettingsAppearanceCard
              theme={theme}
              onThemeChange={handleThemeChange}
              onThemePickerKeyDown={handleThemePickerKeyDown}
            />
            </div>

            {/* Danger Zone */}
            <Card className="order-6 border-destructive/50">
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
                        <Button onClick={() => void confirmImport()}>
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
