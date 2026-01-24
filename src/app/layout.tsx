import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { Providers } from "@/components/providers";
import { Toaster } from "sonner";
import { JobRunner } from "@/components/job-runner";
import { ErrorBoundary } from "@/components/error-boundary";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Jules Orchestrator",
  description: "Manage, schedule, and chain Jules AI coding tasks",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} font-sans antialiased bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white min-h-screen`}
      >
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-md focus:shadow-lg focus:font-medium focus:ring-2 focus:ring-white/20"
          >
            Skip to main content
          </a>
          <Sidebar />
          <JobRunner />
          <main id="main-content" className="lg:ml-64 min-h-screen">
            <div className="p-4 pt-20 lg:pt-8 lg:p-8">
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
          <Toaster theme="dark" position="top-right" richColors />
        </Providers>
      </body>
    </html>
  );
}
