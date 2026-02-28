import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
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

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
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
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground min-h-screen`}>
        <EnvInit julesApi={process.env.JULES_API} geminiApi={process.env.GEMINI_API} />
        <Providers>
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset id="main-content">
              <AppHeader />
              <a
                href="#main-content"
                className="fixed -left-[9999px] top-4 z-[100] rounded-md bg-background px-3 py-2 text-sm shadow focus:left-4"
              >
                Skip to main content
              </a>
              <div className="flex flex-1 flex-col gap-4 p-3 md:gap-6 md:p-4 lg:p-6 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-4 lg:pb-6">
                <JobRunner />
                <ErrorBoundary>{children}</ErrorBoundary>
              </div>
            </SidebarInset>
            <MobileNav />
          </SidebarProvider>
          <Toaster theme="dark" position="bottom-center" richColors className="mb-16 md:mb-0" />
        </Providers>
      </body>
    </html>
  );
}
