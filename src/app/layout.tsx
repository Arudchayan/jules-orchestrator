import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { Providers } from "@/components/providers";
import { Toaster } from "sonner";
import { JobRunner } from "@/components/job-runner";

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
          <Sidebar />
          <JobRunner />
          <main className="lg:ml-64 min-h-screen">
            <div className="p-4 pt-20 lg:pt-8 lg:p-8">{children}</div>
          </main>
          <Toaster theme="dark" position="top-right" richColors />
        </Providers>
      </body>
    </html>
  );
}
