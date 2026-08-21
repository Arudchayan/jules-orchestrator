"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  Database,
  Download,
  Key,
  Loader2,
  Lock,
  PlusCircle,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  Users,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { exportData } from "@/lib/data-management";
import { clearApiKey } from "@/modules/jules-bridge";

import { SettingsAppearanceCard } from "./components/settings-appearance-card";
import { useSettingsPage } from "./use-settings-page";
import { computeCommanderRank, loadDrillProgress, summarizeDrillProgress } from "@/modules/adversarial/drill-progress";

function formatSyncLag(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "Unknown"
  if (seconds < 60) return `${seconds}s`

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}m`

  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

function isSyncLagSloBreached(seconds: number | null | undefined): boolean {
  return typeof seconds === "number" && seconds > 15 * 60
}

const OPS_SETTINGS_STORAGE_KEY = "jules-operator-ops-settings";

type OpsSettings = {
  dailyQuota: string;
  concurrentLimit: string;
  weeklyDigestEnabled: boolean;
};

const DEFAULT_OPS_SETTINGS: OpsSettings = {
  dailyQuota: "50",
  concurrentLimit: "5",
  weeklyDigestEnabled: false,
};

export default function SettingsPage() {
  const [apiKeyLiveMessage, setApiKeyLiveMessage] = useState("");
  const [opsSettings, setOpsSettings] = useState<OpsSettings>(DEFAULT_OPS_SETTINGS);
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
    syncStatus,
  } = useSettingsPage({
    onApiKeySaved: () => {
      toast.success("Jules API key saved", {
        description: "Sessions are ready to use.",
      });
      setApiKeyLiveMessage("Jules API key saved. Sessions are ready to use.");
    },
  });

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(OPS_SETTINGS_STORAGE_KEY);
      if (!stored) return;
      const parsed = JSON.parse(stored) as Partial<OpsSettings>;
      setOpsSettings({
        dailyQuota: parsed.dailyQuota ?? DEFAULT_OPS_SETTINGS.dailyQuota,
        concurrentLimit: parsed.concurrentLimit ?? DEFAULT_OPS_SETTINGS.concurrentLimit,
        weeklyDigestEnabled: parsed.weeklyDigestEnabled ?? DEFAULT_OPS_SETTINGS.weeklyDigestEnabled,
      });
    } catch {
      setOpsSettings(DEFAULT_OPS_SETTINGS);
    }
  }, []);

  const saveOpsSettings = () => {
    window.localStorage.setItem(OPS_SETTINGS_STORAGE_KEY, JSON.stringify(opsSettings));
    toast.success("Operator settings saved", {
      description: "Quota limits and digest preference are stored for this operator.",
    });
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-0 md:gap-6">
      <div
        className="sr-only"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {apiKeyLiveMessage}
      </div>
      <PageHeader title="Settings" />

      <Tabs defaultValue="jules-key" className="w-full">
        <TabsList className="mb-4 grid w-full grid-cols-2 rounded-2xl border border-border/60 bg-muted/30 p-1 sm:grid-cols-6">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="jules-key">Jules key</TabsTrigger>
          <TabsTrigger value="ops">Ops</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="danger">Danger</TabsTrigger>
        </TabsList>

        <TabsContent
          value="jules-key"
          className="space-y-4 sm:space-y-6"
        >
          <Card className="border-primary/30 bg-card-gradient shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Key className="h-5 w-5 text-primary" />
                </div>
                Jules key
              </CardTitle>
              <CardDescription>
                Connect Jules first. This unlocks sessions, dashboard metrics,
                repositories, and new session creation.{" "}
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
                <div className="flex flex-col gap-3 rounded-2xl border border-success/25 bg-success/8 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-success/10 text-success">
                      <Check className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="font-medium text-foreground">
                      Jules API key configured
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Live fleet access enabled
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/inbox">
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
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleClearApiKey}
                    >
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
                      onChange={(event) => setApiKeyInput(event.target.value)}
                      onKeyDown={(event) =>
                        event.key === "Enter" && void handleSaveApiKey()
                      }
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
                        <div className="whitespace-pre-wrap rounded-lg bg-background/50 p-3 font-mono text-xs">
                          {errorDetails}
                        </div>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleSaveApiKey()}
                        disabled={isValidating || !apiKeyInput.trim()}
                      >
                        Retry validation
                      </Button>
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

                  <Button
                    onClick={() => void handleSaveApiKey()}
                    disabled={!apiKeyInput.trim() || isValidating}
                    className="w-full"
                  >
                    {isValidating
                      ? "Validating Jules API key..."
                      : "Validate and Save Jules API Key"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4 sm:space-y-6">
          <Card className="border-border/70 bg-card-gradient shadow-token-sm">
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
                        {user.name?.trim() &&
                        user.email &&
                        user.name.trim() === user.email.trim()
                          ? user.email
                          : user.name || user.email}
                      </p>
                      {user.name?.trim() &&
                      user.email &&
                      user.name.trim() !== user.email.trim() ? (
                        <p className="text-sm text-muted-foreground">
                          {user.email}
                        </p>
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

          {user && (
            <Card className="border-border/70 bg-card-gradient shadow-token-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  Team settings
                </CardTitle>
                <CardDescription>
                  Create teams and review your role for shared operations.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" asChild>
                  <Link href="/settings/team">Open team settings</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {user && (
            <Card className="border-border/70 bg-card-gradient shadow-token-sm">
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
                  <label
                    htmlFor="newPassword"
                    className="text-sm font-medium leading-none"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <input
                      id="newPassword"
                      type="password"
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      minLength={6}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="confirmNewPassword"
                    className="text-sm font-medium leading-none"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <input
                      id="confirmNewPassword"
                      type="password"
                      placeholder="••••••••"
                      value={confirmNewPassword}
                      onChange={(event) =>
                        setConfirmNewPassword(event.target.value)
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 pl-10 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      minLength={6}
                    />
                  </div>
                </div>
                <Button
                  onClick={handleChangePassword}
                  disabled={
                    isChangingPassword || !newPassword || !confirmNewPassword
                  }
                >
                  {isChangingPassword && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Update Password
                </Button>
              </CardContent>
            </Card>
          )}

        </TabsContent>

        <TabsContent value="ops" className="space-y-4 sm:space-y-6">
          <Card className="border-border/70 bg-card-gradient shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/10">
                  <ShieldAlert className="h-5 w-5 text-warning" />
                </div>
                Threat readiness
              </CardTitle>
              <CardDescription>
                Your adversarial training record and live fleet posture live in Threat Lab.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
                  <p className="ui-label-caps tracking-wide text-muted-foreground">Commander rank</p>
                  <p className="mt-1 text-lg font-semibold text-foreground">
                    {typeof window === "undefined" ? "Recruit" : computeCommanderRank(loadDrillProgress()).label}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/70 bg-background/55 p-4">
                  <p className="ui-label-caps tracking-wide text-muted-foreground">Drills completed</p>
                  <p className="mt-1 tabular-nums text-lg font-semibold text-foreground">
                    {typeof window === "undefined" ? 0 : summarizeDrillProgress(loadDrillProgress()).completed}
                  </p>
                </div>
                <div className="rounded-2xl border border-success/25 bg-success/8 p-4">
                  <p className="ui-label-caps tracking-wide text-muted-foreground">Training score</p>
                  <p className="mt-1 tabular-nums text-lg font-semibold text-success">
                    {typeof window === "undefined" ? 0 : summarizeDrillProgress(loadDrillProgress()).totalPercentage}%
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-4 h-8 rounded-full text-xs">
                <Link href="/adversarial">
                  Open Threat Lab
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card-gradient shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Database className="h-5 w-5 text-primary" />
                </div>
                Operator limits
              </CardTitle>
              <CardDescription>
                Set manual quota guardrails for Jules usage and opt into the weekly operator digest.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="daily-quota-limit">
                    Daily Jules session limit
                  </label>
                  <Input
                    id="daily-quota-limit"
                    type="number"
                    min="0"
                    value={opsSettings.dailyQuota}
                    onChange={(event) =>
                      setOpsSettings((prev) => ({ ...prev, dailyQuota: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="concurrent-session-limit">
                    Concurrent session limit
                  </label>
                  <Input
                    id="concurrent-session-limit"
                    type="number"
                    min="0"
                    value={opsSettings.concurrentLimit}
                    onChange={(event) =>
                      setOpsSettings((prev) => ({ ...prev, concurrentLimit: event.target.value }))
                    }
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-border"
                  checked={opsSettings.weeklyDigestEnabled}
                  onChange={(event) =>
                    setOpsSettings((prev) => ({
                      ...prev,
                      weeklyDigestEnabled: event.target.checked,
                    }))
                  }
                />
                <span>
                  <span className="block font-medium">Send weekly operator digest</span>
                  <span className="text-muted-foreground">
                    Stores this operator preference locally.
                  </span>
                </span>
              </label>

              <Button onClick={saveOpsSettings}>Save operator settings</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data" className="space-y-4 sm:space-y-6">
          <Card className="border-border/70 bg-card-gradient shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Upload className="h-5 w-5 text-primary" />
                </div>
                Data Management
              </CardTitle>
              <CardDescription>
                Backup and restore local workflows and preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  exportData();
                }}
              >
                <Download className="mr-2 h-4 w-4" />
                Export local workflows & preferences
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleImportClick}
              >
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

          <Card className="border-border/70 bg-card-gradient shadow-token-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <Database className="h-5 w-5 text-primary" />
                </div>
                Jules Snapshot Sync
              </CardTitle>
              <CardDescription>
                Data plane ingestion status for Jules session snapshots.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {syncStatus.isLoading ? (
                <p className="text-muted-foreground">Loading sync status...</p>
              ) : syncStatus.error ? (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-destructive">
                  {syncStatus.error}
                </div>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {syncStatus.data?.message ?? "Sync status is unavailable."}
                  </p>
                  <dl className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase text-muted-foreground">
                        Last success
                      </dt>
                      <dd className="font-medium">
                        {syncStatus.data?.cursor?.lastSuccessAt
                          ? new Date(
                              syncStatus.data.cursor.lastSuccessAt,
                            ).toLocaleString()
                          : "Never"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase text-muted-foreground">
                        Cursor
                      </dt>
                      <dd className="font-medium">
                        {syncStatus.data?.cursor?.cursor || "Idle"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase text-muted-foreground">
                        Sync lag
                      </dt>
                      <dd className="font-medium">
                        {formatSyncLag(syncStatus.data?.lagSeconds)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase text-muted-foreground">
                        Sync lag SLO
                      </dt>
                      <dd className="font-medium">
                        {isSyncLagSloBreached(syncStatus.data?.lagSeconds)
                          ? "Breached (>15m)"
                          : "Within 15m target"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs uppercase text-muted-foreground">
                        Last error
                      </dt>
                      <dd className="font-medium">
                        {syncStatus.data?.cursor?.lastError || "None"}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted-foreground">
                    Run{" "}
                    <code className="rounded bg-muted px-1 py-0.5">
                      npm run sync:jules
                    </code>{" "}
                    from a server environment with DATABASE_URL and
                    JULES_API_KEY configured.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

        </TabsContent>

        <TabsContent value="appearance" className="space-y-4 sm:space-y-6">
          <SettingsAppearanceCard
            theme={theme}
            onThemeChange={handleThemeChange}
            onThemePickerKeyDown={handleThemePickerKeyDown}
          />

        </TabsContent>

        <TabsContent value="danger" className="space-y-4 sm:space-y-6">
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
        </TabsContent>
      </Tabs>

      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Data?</DialogTitle>
            <DialogDescription>
              This will overwrite your local workflows and preferences. This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              File:{" "}
              <span className="font-medium text-foreground">
                {pendingImportFile?.name}
              </span>
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsImportModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void confirmImport()}>Confirm Import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isClearDataModalOpen}
        onOpenChange={setIsClearDataModalOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear All Data?</DialogTitle>
            <DialogDescription>
              This will permanently remove all locally stored settings and
              cached data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setIsClearDataModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                clearApiKey();
                localStorage.removeItem("jules-orchestrator-store");
                window.location.reload();
              }}
            >
              Confirm Clear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
