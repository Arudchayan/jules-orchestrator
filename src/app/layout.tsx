import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Toaster } from "sonner";
import { JobRunner } from "@/components/job-runner";
import { ErrorBoundary } from "@/components/error-boundary";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/app-header";
import { MobileNav } from "@/components/mobile-nav";
import { EnvInit } from "@/components/env-init";
import { GlobalDropzone } from "@/components/global-dropzone";
import { env } from "@/env";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Jules Orchestrator",
  description: "Manage, schedule, and chain Jules AI coding tasks",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
          <GlobalDropzone />
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset
              id="main-content"
              tabIndex={-1}
              className="min-w-0 overflow-x-hidden overflow-y-auto border border-border/60 bg-[linear-gradient(180deg,hsl(var(--background))_0%,hsl(var(--background))_45%,hsl(var(--accent)/0.16)_100%)]"
            >
              <AppHeader />
              <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-4 md:gap-6 md:px-5 md:pb-6 md:pt-5 lg:px-7 lg:pt-6">
                <JobRunner />
                <ErrorBoundary>
                  <div className="mx-auto w-full min-w-0 max-w-[1440px]">{children}</div>
                </ErrorBoundary>
              </div>
            </SidebarInset>
            <MobileNav />
          </SidebarProvider>
          <Toaster theme="system" position="bottom-center" richColors className="mb-16 md:mb-0" />
        </Providers>
      </body>
    </html>
  );
}
