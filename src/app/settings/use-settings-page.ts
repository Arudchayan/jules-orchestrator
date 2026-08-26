import { useState, useEffect, useRef, type KeyboardEvent, type ChangeEvent } from "react"
import { toast } from "sonner"
import { createBrowserClient } from "@supabase/ssr"
import { getApiErrorMessage } from "@/lib/api-client"
import { logger } from "@/lib/client-logger"
import { setApiKey, clearApiKey, hasApiKey, getJulesClient, JulesApiError, JULES_API_KEY_CHANGED_EVENT } from "@/modules/jules-bridge"
import { useAppStore } from "@/lib/store"
import { useUser, useSignOut } from "@/lib/supabase/auth-hooks"
import { type ThemeChoice } from "./components/settings-appearance-card"

// Optimization: Shared formatters to prevent parsing locale on render
const timeFormatter = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
})

type UseSettingsPageOptions = {
    onApiKeySaved?: () => void
}

type TelemetrySyncCursor = {
    key: string
    cursor: string | null
    lastSuccessAt: string | null
    lastError: string | null
    updatedAt: string | null
}

type TelemetrySyncStatus = {
    configured: boolean
    cursor: TelemetrySyncCursor | null
    lagSeconds: number | null
    message: string
}

type TelemetrySyncStatusState = {
    data: TelemetrySyncStatus | null
    isLoading: boolean
    error: string | null
}

function useApiKeySettings(onApiKeySaved?: () => void) {
    const [apiKeyInput, setApiKeyInput] = useState("")
    const [isValidating, setIsValidating] = useState(false)
    const [status, setStatus] = useState<"idle" | "success" | "error">("idle")
    const [hasKey, setHasKey] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [errorDetails, setErrorDetails] = useState<string | null>(null)
    const [errorLog, setErrorLog] = useState<string[]>([])

    useEffect(() => {
        const sync = () => {
            setHasKey(hasApiKey())
        }
        sync()
        window.addEventListener(JULES_API_KEY_CHANGED_EVENT, sync)
        window.addEventListener("storage", sync)
        return () => {
            window.removeEventListener(JULES_API_KEY_CHANGED_EVENT, sync)
            window.removeEventListener("storage", sync)
        }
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
            onApiKeySaved?.()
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
            setErrorLog((prev) => [...prev, `[${timeFormatter.format(Date.now())}] ${detail}`])
        } finally {
            setIsValidating(false)
        }
    }

    const handleClearApiKey = () => { clearApiKey(); setHasKey(false); setStatus("idle") }

    return { apiKeyInput, setApiKeyInput, isValidating, status, hasKey, errorMessage, errorDetails, errorLog, handleSaveApiKey, handleClearApiKey }
}

function useThemeSettings() {
    const theme = useAppStore((state) => state.theme)
    const setTheme = useAppStore((state) => state.setTheme)
    const themeOrder: ThemeChoice[] = ["dark", "light", "system"]

    const applyThemeToRoot = (nextTheme: "dark" | "light" | "system") => {
        const root = document.documentElement
        root.classList.remove("dark", "light", "system")
        if (nextTheme === "system") {
            const resolved = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
            root.classList.add("system", resolved)
            return
        }
        root.classList.add(nextTheme)
    }

    const handleThemeChange = (nextTheme: "dark" | "light" | "system") => {
        setTheme(nextTheme)
        applyThemeToRoot(nextTheme)
    }

    const handleThemePickerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const currentIndex = themeOrder.indexOf(theme)
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault()
            handleThemeChange(themeOrder[currentIndex >= 0 ? (currentIndex + 1) % themeOrder.length : 0])
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault()
            handleThemeChange(themeOrder[currentIndex >= 0 ? (currentIndex - 1 + themeOrder.length) % themeOrder.length : 0])
        }
        if (event.key === "Home") { event.preventDefault(); handleThemeChange(themeOrder[0]) }
        if (event.key === "End") { event.preventDefault(); handleThemeChange(themeOrder[themeOrder.length - 1]) }
    }

    return { theme, handleThemeChange, handleThemePickerKeyDown }
}

function usePasswordChange() {
    const [newPassword, setNewPassword] = useState("")
    const [confirmNewPassword, setConfirmNewPassword] = useState("")
    const [isChangingPassword, setIsChangingPassword] = useState(false)

    const handleChangePassword = async () => {
        if (newPassword !== confirmNewPassword) { toast.error("Passwords do not match."); return }
        if (newPassword.length < 6) { toast.error("Password must be at least 6 characters."); return }
        setIsChangingPassword(true)
        const supabase = createBrowserClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        )
        const { error } = await supabase.auth.updateUser({ password: newPassword })
        setIsChangingPassword(false)
        if (error) { console.error("Password change error:", error); toast.error("Unable to update password. Please try again.") } else {
            toast.success("Password updated successfully.")
            setNewPassword("")
            setConfirmNewPassword("")
        }
    }

    return { newPassword, setNewPassword, confirmNewPassword, setConfirmNewPassword, isChangingPassword, handleChangePassword }
}

function useImportSettings() {
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [isImportModalOpen, setIsImportModalOpen] = useState(false)
    const [pendingImportFile, setPendingImportFile] = useState<File | null>(null)

    const handleImportClick = () => { fileInputRef.current?.click() }

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) { setPendingImportFile(file); setIsImportModalOpen(true) }
        // Reset input value so same file can be selected again if needed
        e.target.value = ""
    }

    const confirmImport = async () => {
        if (!pendingImportFile) return
        try {
            const text = await pendingImportFile.text()
            const { importData } = await import("@/lib/data-management")
            const result = importData(text)
            if (result.success) { toast.success(result.message) } else { toast.error(result.message) }
            setIsImportModalOpen(false)
            setPendingImportFile(null)
        } catch (error) {
            logger.error({ error }, "Failed to read file")
            toast.error("Failed to read file")
        }
    }

    return { fileInputRef, isImportModalOpen, setIsImportModalOpen, pendingImportFile, handleImportClick, handleFileChange, confirmImport }
}

function useTelemetrySyncStatus() {
    const [syncStatus, setSyncStatus] = useState<TelemetrySyncStatusState>({
        data: null,
        isLoading: true,
        error: null,
    })

    useEffect(() => {
        let isMounted = true
        const controller = new AbortController()

        async function loadSyncStatus() {
            try {
                const response = await fetch("/api/telemetry/sync-status", {
                    signal: controller.signal,
                })
                if (!response.ok) {
                    throw new Error(await getApiErrorMessage(response, "Failed to fetch sync status"))
                }
                const data = (await response.json()) as TelemetrySyncStatus
                if (isMounted) {
                    setSyncStatus({ data, isLoading: false, error: null })
                }
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return

                if (isMounted) {
                    setSyncStatus({
                        data: null,
                        isLoading: false,
                        error: error instanceof Error ? error.message : "Failed to fetch sync status",
                    })
                }
            }
        }

        void loadSyncStatus()

        return () => {
            isMounted = false
            controller.abort()
        }
    }, [])

    return syncStatus
}

export function useSettingsPage(options?: UseSettingsPageOptions) {
    const { user } = useUser()
    const { signOut } = useSignOut()
    const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false)
    const apiKey = useApiKeySettings(options?.onApiKeySaved)
    const theme = useThemeSettings()
    const password = usePasswordChange()
    const importSettings = useImportSettings()
    const syncStatus = useTelemetrySyncStatus()

    return {
        ...apiKey,
        ...theme,
        ...password,
        ...importSettings,
        syncStatus,
        user,
        signOut,
        isClearDataModalOpen,
        setIsClearDataModalOpen,
    }
}
