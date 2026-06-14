"use client"

import Link from "next/link"
import { useEffect } from "react"

import { env } from "@/env"

function GoHomeLink() {
  return (
    <Link
      href="/"
      className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
      style={{
        padding: "0.5rem 1.25rem",
        borderRadius: "8px",
        border: "1px solid rgba(250,250,250,0.2)",
        background: "transparent",
        color: "#fafafa",
        fontSize: "0.875rem",
        fontWeight: 500,
        textDecoration: "none",
        display: "inline-block",
      }}
    >
      Go home
    </Link>
  )
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[GlobalError]", error)
  }, [error])

  const isEnvError = error.message?.toLowerCase().includes("environment variable") ||
    error.message?.toLowerCase().includes("invalid environment")

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#0a0a0a", color: "#fafafa" }}>
        <div style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
        }}>
          <div style={{
            maxWidth: "480px",
            width: "100%",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: "12px",
            background: "rgba(239,68,68,0.05)",
            padding: "2rem",
            textAlign: "center",
          }}>
            <div style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              background: "rgba(239,68,68,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 1rem",
              fontSize: "1.5rem",
            }}>
              ⚠
            </div>

            <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>
              {isEnvError ? "Configuration Error" : "Application Error"}
            </h1>

            <p style={{ fontSize: "0.875rem", color: "rgba(250,250,250,0.7)", marginBottom: "1.5rem" }}>
              {isEnvError
                ? "One or more required environment variables are missing or invalid. Check that NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set correctly in your deployment."
                : "A critical error occurred loading the application. Try refreshing the page."}
            </p>

            {env.NODE_ENV !== "production" && (
              <pre style={{
                fontSize: "0.75rem",
                textAlign: "left",
                background: "rgba(0,0,0,0.4)",
                borderRadius: "8px",
                padding: "1rem",
                overflowX: "auto",
                marginBottom: "1.5rem",
                color: "rgba(250,250,250,0.6)",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}>
                {error.message}
              </pre>
            )}

            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                onClick={reset}
                className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                style={{
                  padding: "0.5rem 1.25rem",
                  borderRadius: "8px",
                  border: "none",
                  background: "#2563eb",
                  color: "#fff",
                  fontSize: "0.875rem",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Try again
              </button>
              <GoHomeLink />
            </div>

            {error.digest && (
              <p style={{ fontSize: "0.7rem", color: "rgba(250,250,250,0.3)", marginTop: "1.5rem" }}>
                Error ID: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  )
}
