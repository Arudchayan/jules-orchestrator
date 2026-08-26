"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { Toaster } from "sonner";
import { hasApiKey } from "@/modules/jules-bridge";

export function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,
                retry: 1,
            },
        },
    }));

    // Re-sync API key from storage on every mount (handles cookie/localStorage
    // being available after auth redirects)
    const [keySynced, setKeySynced] = useState(false)
    useEffect(() => {
        if (!keySynced) {
            hasApiKey() // warms the currentApiKey cache
            setKeySynced(true)
        }
    }, [keySynced])

    return (
        <QueryClientProvider client={queryClient}>
            {children}
            <ThemeController />
        </QueryClientProvider>
    );
}

function ThemeController() {
    const theme = useAppStore((state) => state.theme);

    useEffect(() => {
        const root = document.documentElement;

        const applyTheme = (currentTheme: "dark" | "light" | "system") => {
            root.classList.remove("dark", "light", "system");

            if (currentTheme === "system") {
                const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
                root.classList.add("system", systemPrefersDark ? "dark" : "light");
            } else {
                root.classList.add(currentTheme);
            }
        };

        applyTheme(theme);

        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        const handleSystemThemeChange = () => {
            if (useAppStore.getState().theme === "system") {
                applyTheme("system");
            }
        };

        mediaQuery.addEventListener("change", handleSystemThemeChange);
        return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
    }, [theme]);

    return null;
}

export function ThemeToaster(props: React.ComponentProps<typeof Toaster>) {
    const theme = useAppStore((state) => state.theme);
    return <Toaster theme={theme} {...props} />;
}
