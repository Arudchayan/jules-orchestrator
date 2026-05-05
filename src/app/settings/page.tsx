"use client"

import React from "react"
import { Key, Check, AlertCircle, Trash2, User, Download, Upload, Lock, Loader2 } from "lucide-react"
import Image from "next/image"
import { clearApiKey } from "@/lib/jules-api"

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
import { SettingsAppearanceCard } from "./components/settings-appearance-card"
import { useSettingsPage } from "./use-settings-page"

function AccountCard({
    user,
    onSignOut,
}: {
    user: { name?: string | null; email?: string | null; image?: string | null } | null | undefined
    onSignOut: () => void
}) {
    return (
        <Card>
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
                                    className="h-10 w-10 rounded-full border"
                                />
                            ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                                    <User className="h-5 w-5 text-muted-foreground" />
                                </div>
                            )}
                            <div>
                                <p className="font-medium">{user.name}</p>
                                <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                        </div>
                        <Button variant="outline" onClick={onSignOut}>
                            Sign Out
                        </Button>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    )
}

function ChangePasswordCard({
    newPassword,
    onNewPasswordChange,
    confirmNewPassword,
    onConfirmNewPasswordChange,
    isChangingPassword,
    onSubmit,
}: {
    newPassword: string
    onNewPasswordChange: (v: string) => void
    confirmNewPassword: string
    onConfirmNewPasswordChange: (v: string) => void
    isChangingPassword: boolean
    onSubmit: () => void
}) {
    return (
        <Card>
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
                            onChange={(e) => onNewPasswordChange(e.target.value)}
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
                            onChange={(e) => onConfirmNewPasswordChange(e.target.value)}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            minLength={6}
                        />
                    </div>
                </div>
                <Button
                    onClick={onSubmit}
                    disabled={isChangingPassword || !newPassword || !confirmNewPassword}
                >
                    {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Update Password
                </Button>
            </CardContent>
        </Card>
    )
}

interface ApiKeyErrorProps {
    errorMessage: string | null
    errorDetails: string | null
    errorLog: string[]
    isValidating: boolean
    apiKeyInput: string
    onSave: () => void
}

function ApiKeyError({ errorMessage, errorDetails, errorLog, isValidating, apiKeyInput, onSave }: ApiKeyErrorProps) {
    return (
        <div className="space-y-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
            <div className="flex items-start gap-2 text-destructive text-sm">
                <AlertCircle className="h-4 w-4 mt-0.5" />
                <div>
                    <p className="font-medium">
                        Unable to validate API key.
                    </p>
                    <p className="opacity-90">
                        {errorMessage || "Invalid API key. Please check and try again."}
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
                    onClick={onSave}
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
    )
}

interface ApiKeyCardProps {
    hasKey: boolean
    apiKeyInput: string
    onApiKeyInputChange: (v: string) => void
    isValidating: boolean
    status: "idle" | "success" | "error"
    errorMessage: string | null
    errorDetails: string | null
    errorLog: string[]
    onSave: () => void
    onClear: () => void
}

function ApiKeyCard({
    hasKey,
    apiKeyInput,
    onApiKeyInputChange,
    isValidating,
    status,
    errorMessage,
    errorDetails,
    errorLog,
    onSave,
    onClear,
}: ApiKeyCardProps) {
    return (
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
                            <Check className="h-5 w-5 text-primary" />
                            <span className="text-primary dark:text-primary font-medium">API Key configured</span>
                        </div>
                        <Button variant="destructive" size="sm" onClick={onClear}>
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
                                onChange={(e) => onApiKeyInputChange(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && onSave()}
                            />
                        </div>

                        {status === "error" && <ApiKeyError errorMessage={errorMessage} errorDetails={errorDetails} errorLog={errorLog} isValidating={isValidating} apiKeyInput={apiKeyInput} onSave={onSave} />}

                        <Button
                            onClick={onSave}
                            disabled={!apiKeyInput.trim() || isValidating}
                            className="w-full"
                        >
                            {isValidating ? "Validating..." : "Save API Key"}
                        </Button>
                    </>
                )}
            </CardContent>
        </Card>
    )
}

function DataManagementCard({
    onImportClick,
    onExportClick,
    fileInputRef,
    onFileChange,
}: {
    onImportClick: () => void
    onExportClick: () => void
    fileInputRef: React.RefObject<HTMLInputElement | null>
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
    return (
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
                <Button variant="outline" className="flex-1" onClick={onExportClick}>
                    <Download className="mr-2 h-4 w-4" />
                    Export Data
                </Button>
                <Button variant="outline" className="flex-1" onClick={onImportClick}>
                    <Upload className="mr-2 h-4 w-4" />
                    Import Data
                </Button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".json"
                    onChange={onFileChange}
                />
            </CardContent>
        </Card>
    )
}

function ImportConfirmationDialog({
    isOpen,
    onOpenChange,
    pendingFile,
    onConfirm,
}: {
    isOpen: boolean
    onOpenChange: (open: boolean) => void
    pendingFile: File | null
    onConfirm: () => void
}) {
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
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
                        File: <span className="font-medium text-foreground">{pendingFile?.name}</span>
                    </p>
                </div>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button onClick={onConfirm}>
                        Confirm Import
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

function ClearDataDialog({
    isOpen,
    onOpenChange,
}: {
    isOpen: boolean
    onOpenChange: (open: boolean) => void
}) {
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Clear All Data?</DialogTitle>
                    <DialogDescription>
                        This will permanently remove all locally stored settings and cached data. This action cannot be undone.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => onOpenChange(false)}>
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
    )
}

export default function SettingsPage() {
    const {
        apiKeyInput, setApiKeyInput, isValidating, status, hasKey,
        isClearDataModalOpen, setIsClearDataModalOpen,
        errorMessage, errorDetails, errorLog, theme, user, signOut,
        newPassword, setNewPassword, confirmNewPassword, setConfirmNewPassword,
        isChangingPassword, fileInputRef, isImportModalOpen, setIsImportModalOpen,
        pendingImportFile, handleThemeChange, handleThemePickerKeyDown,
        handleSaveApiKey, handleClearApiKey, handleImportClick,
        handleFileChange, confirmImport, handleChangePassword,
    } = useSettingsPage()

    return (
        <div className="max-w-3xl mx-auto flex flex-col gap-4 md:gap-6 p-0">
            <PageHeader title="Settings" />

            <AccountCard user={user} onSignOut={() => void signOut()} />

            {user && (
                <ChangePasswordCard
                    newPassword={newPassword}
                    onNewPasswordChange={setNewPassword}
                    confirmNewPassword={confirmNewPassword}
                    onConfirmNewPasswordChange={setConfirmNewPassword}
                    isChangingPassword={isChangingPassword}
                    onSubmit={handleChangePassword}
                />
            )}

            <ApiKeyCard
                hasKey={hasKey}
                apiKeyInput={apiKeyInput}
                onApiKeyInputChange={setApiKeyInput}
                isValidating={isValidating}
                status={status}
                errorMessage={errorMessage}
                errorDetails={errorDetails}
                errorLog={errorLog}
                onSave={handleSaveApiKey}
                onClear={handleClearApiKey}
            />

            <DataManagementCard
                onImportClick={handleImportClick}
                onExportClick={async () => { const { exportData } = await import("@/lib/data-management"); exportData() }}
                fileInputRef={fileInputRef}
                onFileChange={handleFileChange}
            />

            <SettingsAppearanceCard
              theme={theme}
              onThemeChange={handleThemeChange}
              onThemePickerKeyDown={handleThemePickerKeyDown}
            />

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

            <ImportConfirmationDialog
                isOpen={isImportModalOpen}
                onOpenChange={setIsImportModalOpen}
                pendingFile={pendingImportFile}
                onConfirm={confirmImport}
            />

            <ClearDataDialog
                isOpen={isClearDataModalOpen}
                onOpenChange={setIsClearDataModalOpen}
            />
        </div>
    )
}
