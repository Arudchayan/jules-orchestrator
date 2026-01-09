"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SessionProvider } from "next-auth/react";
import { useAppStore } from "@/lib/store";

function ThemeSync() {
    const theme = useAppStore((state) => state.theme);

    useEffect(() => {
        const root = document.documentElement;
        const applyTheme = (mode: "dark" | "light") => {
            root.classList.remove("dark", "light");
            root.classList.add(mode);
        };

        if (theme === "system") {
            const media = window.matchMedia("(prefers-color-scheme: dark)");
            const handleChange = () => applyTheme(media.matches ? "dark" : "light");
            handleChange();
            media.addEventListener("change", handleChange);
            return () => media.removeEventListener("change", handleChange);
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
                <ThemeSync />
                {children}
            </QueryClientProvider>
        </SessionProvider>
    );
}
