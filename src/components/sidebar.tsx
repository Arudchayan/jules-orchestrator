"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import {
    LayoutDashboard,
    Play,
    GitBranch,
    Calendar,
    Settings,
    Layers,
    Zap,
    FolderGit2,
    Menu,
    X,
    BarChart3,
    Plug,
    Activity,
    Brain,
    Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/sessions", label: "Sessions", icon: Play },
    { href: "/sources", label: "Sources", icon: FolderGit2 },
    { href: "/workflows", label: "Workflows", icon: GitBranch },
    { href: "/templates", label: "Templates", icon: Layers },
    { href: "/models", label: "Models", icon: Zap },
    { href: "/scheduler", label: "Scheduler", icon: Calendar },
    { href: "/skills", label: "Skills", icon: Wrench },
    { href: "/memory", label: "Memory", icon: Brain },
    { href: "/integrations", label: "Integrations", icon: Plug },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/activity", label: "Activity", icon: Activity },
    { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);

    // Close sidebar on route change (mobile)
    const prevPathname = useRef(pathname);
    useEffect(() => {
        if (prevPathname.current !== pathname) {
            prevPathname.current = pathname;
            // This is intentional: close mobile sidebar on navigation
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsOpen(false);
        }
    }, [pathname]);

    // Close sidebar on escape key
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false);
        };
        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, []);

    return (
        <>
            {/* Mobile menu button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed top-4 left-4 z-50 lg:hidden h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25"
                aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={isOpen}
                aria-controls="sidebar-nav"
            >
                {isOpen ? (
                    <X className="h-5 w-5 text-white" aria-hidden="true" />
                ) : (
                    <Menu className="h-5 w-5 text-white" aria-hidden="true" />
                )}
            </button>

            {/* Backdrop for mobile */}
            {isOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={() => setIsOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar */}
            <aside
                className={cn(
                    "fixed left-0 top-0 z-40 h-screen w-64 border-r border-white/10 bg-gradient-to-b from-slate-900/95 to-slate-950/95 backdrop-blur-xl transition-transform duration-300 ease-in-out",
                    "lg:translate-x-0",
                    isOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                {/* Logo */}
                <Link
                    href="/"
                    className="flex h-16 items-center gap-3 border-b border-white/10 px-6 hover:bg-white/5 transition-colors"
                    aria-label="Jules Orchestrator Dashboard"
                >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/25">
                        <Zap className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold text-white">Jules</h1>
                        <p className="text-xs text-white/50">Orchestrator</p>
                    </div>
                </Link>

                {/* Navigation */}
                <nav id="sidebar-nav" aria-label="Main navigation" className="flex flex-col gap-1 p-4 overflow-y-auto max-h-[calc(100vh-12rem)]">
                    {navItems.map((item) => {
                        const isActive =
                            pathname === item.href ||
                            (item.href !== "/" && pathname.startsWith(item.href));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={isActive ? "page" : undefined}
                                className={cn(
                                    "group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
                                    isActive
                                        ? "bg-gradient-to-r from-indigo-500/20 to-purple-500/10 text-white border border-indigo-500/30 shadow-lg shadow-indigo-500/10"
                                        : "text-white/60 hover:text-white hover:bg-white/5"
                                )}
                            >
                                <item.icon
                                    className={cn(
                                        "h-5 w-5 transition-colors",
                                        isActive
                                            ? "text-indigo-400"
                                            : "text-white/40 group-hover:text-white/70"
                                    )}
                                />
                                {item.label}
                                {isActive && (
                                    <div className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400 shadow-lg shadow-indigo-400/50" />
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* Footer */}
                <div className="absolute bottom-0 left-0 right-0 border-t border-white/10 p-4">
                    <div className="rounded-xl bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-white/10 p-4">
                        <p className="text-xs text-white/50 mb-1">Powered by</p>
                        <p className="text-sm font-medium text-white">Jules API v1alpha</p>
                    </div>
                </div>
            </aside>
        </>
    );
}
