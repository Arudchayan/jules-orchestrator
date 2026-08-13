"use client"

import { Bot, Mail, Lock, Loader2 } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useSignIn, useSignUp } from "@/lib/supabase/auth-hooks"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function LoginPage() {
  const searchParams = useSearchParams()
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [notice, setNotice] = useState<string | null>(
    searchParams.get("error") === "verification_failed"
      ? "Email verification failed. Please try again or request a new link."
      : searchParams.get("verified") === "1"
      ? "Email verified. You can sign in now."
      : searchParams.get("password_updated") === "1"
      ? "Password updated successfully. Sign in with your new password."
      : null
  )
  const [noticeType, setNoticeType] = useState<"success" | "error" | "info">(
    searchParams.get("error") === "verification_failed"
      ? "error"
      : searchParams.get("verified") === "1" || searchParams.get("password_updated") === "1"
      ? "success"
      : "info"
  )

  const { signIn, loading: signInLoading, error: signInError } = useSignIn()
  const { signUp, loading: signUpLoading, error: signUpError } = useSignUp()

  const loading = signInLoading || signUpLoading
  const error = signInError || signUpError

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setNoticeType("info")
    setNotice(null)

    if (isSignUp) {
      if (password !== confirmPassword) {
        setNoticeType("error")
        setNotice("Passwords do not match")
        return
      }
      if (password.length < 6) {
        setNoticeType("error")
        setNotice("Password must be at least 6 characters")
        return
      }
      const result = await signUp({ email, password })
      if (result.success) {
        setNoticeType("success")
        setNotice(result.message ?? "Check your email for a verification link.")
      }
    } else {
      await signIn({ email, password })
    }
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 animate-in fade-in zoom-in-95 duration-500">
      <h1 className="sr-only">Sign in</h1>
      <Card className="w-full max-w-md border-primary/20 bg-card-gradient shadow-token-md">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-chart-2 to-chart-4 shadow-lg shadow-primary/25">
            <Bot className="h-8 w-8 text-primary-foreground" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
            <CardDescription className="text-base mt-2">
              Sign in to access your Jules Orchestrator dashboard
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isSignUp && (
                  <Link
                    href="/forgot-password"
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                  required
                  minLength={6}
                />
              </div>
            </div>

            {isSignUp && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10"
                    required
                    minLength={6}
                  />
                </div>
              </div>
            )}

            {notice && (
              <div
                role={noticeType === "error" ? "alert" : "status"}
                aria-live={noticeType === "error" ? "assertive" : "polite"}
                className={`text-sm p-3 rounded-md border ${
                noticeType === "error"
                  ? "text-destructive bg-destructive/10 border-destructive/20"
                  : noticeType === "success"
                  ? "text-primary bg-primary/10 border-primary/20"
                  : "text-primary bg-primary/50 border-primary/20 dark:bg-primary/30 dark:border-primary/80"
              }`}>
                {notice}
              </div>
            )}

            {error && (
              <div role="alert" aria-live="assertive" className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSignUp ? "Sign Up" : "Sign In"}
            </Button>
          </form>

          <div className="text-center text-sm">
            {isSignUp ? (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setIsSignUp(false)}
                  className="text-primary hover:underline font-medium"
                >
                  Sign In
                </button>
              </>
            ) : (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => setIsSignUp(true)}
                  className="text-primary hover:underline font-medium"
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
