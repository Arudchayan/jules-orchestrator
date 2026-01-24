"use client";

import { useState, useEffect } from "react";
import { Key, Check, AlertCircle, Trash2, Moon, Sun, Monitor, User } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
    Button,
    Input,
    Modal,
} from "@/components/ui";
import { setApiKey, clearApiKey, hasApiKey, getJulesClient, JulesApiError } from "@/lib/jules-api";
import { useAppStore } from "@/lib/store";
import { signIn, signOut, useSession } from "next-auth/react";
import Image from "next/image";

export default function SettingsPage() {
    const [apiKeyInput, setApiKeyInput] = useState("");
    const [isValidating, setIsValidating] = useState(false);
    const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
    const [hasKey, setHasKey] = useState(false);
    const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [errorDetails, setErrorDetails] = useState<string | null>(null);
    const [errorLog, setErrorLog] = useState<string[]>([]);
    const { theme, setTheme } = useAppStore();
    const { data: session } = useSession();

    useEffect(() => {
        setHasKey(hasApiKey());
    }, []);

    const handleSaveApiKey = async () => {
        if (!apiKeyInput.trim()) return;

        setIsValidating(true);
        setStatus("idle");
        setErrorMessage(null);
        setErrorDetails(null);

        try {
            // Test the API key by making a simple request
            setApiKey(apiKeyInput.trim());
            const client = getJulesClient();
            await client?.listSources(1);

            setStatus("success");
            setHasKey(true);
            setApiKeyInput("");
        } catch (error) {
            setStatus("error");
            clearApiKey();
            let message = "Unknown error while validating API key.";
            let detail = "No additional error details available.";

            if (error instanceof JulesApiError) {
                message = `API request failed (HTTP ${error.status}).`;
                detail = `HTTP ${error.status}\n${error.body || "No response body returned."}`;
            } else if (error instanceof Error) {
                message = error.message;
                detail = error.message;
            } else if (typeof error === "string") {
                message = error;
                detail = error;
            }

            setErrorMessage(message);
            setErrorDetails(detail);
            setErrorLog((prev) => [
                ...prev,
                `[${new Date().toLocaleTimeString()}] ${detail}`,
            ]);
        } finally {
            setIsValidating(false);
        }
    };

    const handleClearApiKey = () => {
        clearApiKey();
        setHasKey(false);
        setStatus("idle");
    };

    return (
        <div className="max-w-2xl mx-auto space-y-8 animate-fade-in">
            <div>
                <h1 className="text-3xl font-bold">Settings</h1>
                <p className="text-white/50 mt-1">Configure your Jules Orchestrator</p>
            </div>

            {/* Account */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
                            <User className="h-5 w-5 text-white" />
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
                                        className="h-10 w-10 rounded-full border border-white/10"
                                    />
                                ) : (
                                    <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center">
                                        <User className="h-5 w-5 text-white/50" />
                                    </div>
                                )}
                                <div>
                                    <p className="font-medium text-white">{session.user?.name}</p>
                                    <p className="text-sm text-white/50">{session.user?.email}</p>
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
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                            <Key className="h-5 w-5 text-white" />
                        </div>
                        API Key
                    </CardTitle>
                    <CardDescription>
                        Your Jules API key is used to authenticate requests.{" "}
                        <a
                            href="https://jules.google.com/settings"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-400 hover:underline"
                        >
                            Get your key →
                        </a>
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {hasKey ? (
                        <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                            <div className="flex items-center gap-3">
                                <Check className="h-5 w-5 text-emerald-400" />
                                <span className="text-emerald-300">API Key configured</span>
                            </div>
                            <Button variant="destructive" size="sm" onClick={handleClearApiKey}>
                                <Trash2 className="h-4 w-4" />
                                Remove
                            </Button>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-2">
                                <Input
                                    type="password"
                                    placeholder="Enter your Jules API key..."
                                    value={apiKeyInput}
                                    onChange={(e) => setApiKeyInput(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleSaveApiKey()}
                                />
                            </div>

                            {status === "error" && (
                                <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                                    <div className="flex items-start gap-2 text-red-300 text-sm">
                                        <AlertCircle className="h-4 w-4 mt-0.5" />
                                        <div>
                                            <p className="font-medium text-red-200">
                                                Unable to validate API key.
                                            </p>
                                            <p className="text-red-300/80">
                                                {errorMessage ||
                                                    "Invalid API key. Please check and try again."}
                                            </p>
                                        </div>
                                    </div>
                                    {errorDetails && (
                                        <div className="text-xs text-red-200/80 bg-black/30 rounded-lg p-3 font-mono whitespace-pre-wrap">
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
                                        <div className="text-xs text-white/60">
                                            <p className="mb-2 text-white/70 font-medium">
                                                Debug log
                                            </p>
                                            <div className="max-h-40 overflow-auto rounded-lg bg-white/5 p-3 font-mono whitespace-pre-wrap">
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

            {/* Theme */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                            <Sun className="h-5 w-5 text-white" />
                        </div>
                        Appearance
                    </CardTitle>
                    <CardDescription>Customize the look and feel</CardDescription>
                </CardHeader>
                <CardContent>
                    <fieldset className="flex gap-3">
                        <legend className="sr-only">Select a theme</legend>
                        {[
                            { value: "dark", icon: Moon, label: "Dark" },
                            { value: "light", icon: Sun, label: "Light" },
                            { value: "system", icon: Monitor, label: "System" },
                        ].map(({ value, icon: Icon, label }) => (
                            <label
                                key={value}
                                className={`group flex-1 flex flex-col items-center gap-2 p-4 rounded-xl border transition-all cursor-pointer focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 focus-within:ring-offset-slate-900 ${theme === value
                                    ? "border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10"
                                    : "border-white/10 bg-white/5 hover:bg-white/10"
                                    }`}
                            >
                                <input
                                    type="radio"
                                    name="theme"
                                    value={value}
                                    checked={theme === value}
                                    onChange={() => setTheme(value as "dark" | "light" | "system")}
                                    className="sr-only"
                                />
                                <div className="relative">
                                    <Icon className={`h-5 w-5 transition-colors ${theme === value ? "text-indigo-400" : "text-white/60 group-hover:text-white/80"}`} />
                                    {theme === value && (
                                        <div className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 bg-indigo-500 rounded-full flex items-center justify-center ring-2 ring-slate-900 animate-in zoom-in duration-200">
                                            <Check className="h-2 w-2 text-white" />
                                        </div>
                                    )}
                                </div>
                                <span className={`text-sm transition-colors ${theme === value ? "text-indigo-300 font-medium" : "text-white/60 group-hover:text-white/80"}`}>
                                    {label}
                                </span>
                            </label>
                        ))}
                    </fieldset>
                </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-red-500/30">
                <CardHeader>
                    <CardTitle className="text-red-400">Danger Zone</CardTitle>
                    <CardDescription>Irreversible actions</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button
                        variant="destructive"
                        onClick={() => setIsClearDataModalOpen(true)}
                    >
                        <Trash2 className="h-4 w-4" />
                        Clear All Data
                    </Button>
                </CardContent>
            </Card>

            <Modal
                isOpen={isClearDataModalOpen}
                onClose={() => setIsClearDataModalOpen(false)}
                title="Clear All Data?"
            >
                <div className="space-y-4">
                    <p className="text-white/70">
                        This will permanently remove all locally stored settings and cached data. This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-3">
                        <Button variant="ghost" onClick={() => setIsClearDataModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                localStorage.clear();
                                window.location.reload();
                            }}
                        >
                            Confirm Clear
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
