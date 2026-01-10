"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SessionProvider } from "next-auth/react";
import { useAppStore } from "@/lib/store";

function ThemeController() {
    const theme = useAppStore((state) => state.theme);

    useEffect(() => {
        const root = document.documentElement;

        const applyTheme = (resolvedTheme: "dark" | "light") => {
            root.classList.remove("dark", "light", "system");
            if (theme === "system") {
                root.classList.add("system", resolvedTheme);
            } else {
                root.classList.add(theme);
            }
        };

        if (theme === "system") {
            const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
            const updateSystemTheme = () =>
                applyTheme(mediaQuery.matches ? "dark" : "light");

            updateSystemTheme();
            mediaQuery.addEventListener("change", updateSystemTheme);
            return () => mediaQuery.removeEventListener("change", updateSystemTheme);
        }

        applyTheme(theme);
        return undefined;
    }, [theme]);

    return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: {
                        staleTime: 30 * 1000, // 30 seconds
                        refetchInterval: 30 * 1000, // Poll every 30 seconds
                    },
                },
            })
    );

    return (
        <SessionProvider>
            <QueryClientProvider client={queryClient}>
                <ThemeController />
                {children}
            </QueryClientProvider>
        </SessionProvider>
    );
}
