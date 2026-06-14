import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Providers, ThemeToaster } from "@/components/providers";
import { EnvInit } from "@/components/env-init";
import { AppShell } from "@/components/app-shell";
import { env } from "@/env";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: {
    template: "%s | Jules Orchestrator",
    default: "Jules Orchestrator",
  },
  description: "Manage, schedule, and chain Jules AI coding tasks — a self-hosted dashboard for sessions, workflows, and integrations.",
  manifest: "/manifest.json",
  openGraph: {
    title: "Jules Orchestrator",
    description: "Manage, schedule, and chain Jules AI coding tasks.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f172a" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeBootScript = `(function(){try{var k='jules-orchestrator-store';var r=localStorage.getItem(k);if(!r)return;var p=JSON.parse(r);var s=p.state||p;var t=s.theme;var e=document.documentElement;e.classList.remove('dark','light','system');if(t==='system'||!t){var d=window.matchMedia('(prefers-color-scheme: dark)').matches;e.classList.add('system',d?'dark':'light');}else{e.classList.add(t);}}catch(x){}})();`;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${jakarta.variable} font-sans antialiased bg-background text-foreground min-h-screen`}>
        <Script id="theme-prehydration" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <a
          href="#main-content"
          className="fixed left-4 top-4 z-[100] -translate-x-[200vw] rounded-md bg-background px-3 py-2 text-sm shadow focus:translate-x-0 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>
        <EnvInit julesApi={env.JULES_API_KEY} />
        <Providers>
          <AppShell>
            {children}
          </AppShell>
          <ThemeToaster position="bottom-center" richColors className="mb-16 md:mb-0" />
        </Providers>
      </body>
    </html>
  );
}
