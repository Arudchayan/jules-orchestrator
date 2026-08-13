"use client"

import { Bot, Lock, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { createBrowserClient } from "@supabase/ssr"

export default function UpdatePasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<{ message: string; type: "success" | "error" } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice(null)

    if (password !== confirmPassword) {
      setNotice({ message: "Passwords do not match.", type: "error" })
      return
    }
    if (password.length < 6) {
      setNotice({ message: "Password must be at least 6 characters.", type: "error" })
      return
    }

    setLoading(true)

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    const { error } = await supabase.auth.updateUser({ password })

    if (error) {
      setLoading(false)
      setNotice({ message: error.message, type: "error" })
      return
    }

    await supabase.auth.signOut()
    setLoading(false)
    router.push("/login?password_updated=1")
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 animate-in fade-in zoom-in-95 duration-500">
      <h1 className="sr-only">Set new password</h1>
      <Card className="w-full max-w-md border-primary/20 bg-card-gradient shadow-token-md">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-chart-2 to-chart-4 shadow-lg shadow-primary/25">
            <Bot className="h-8 w-8 text-primary-foreground" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold">Set New Password</CardTitle>
            <CardDescription className="text-base mt-2">
              Choose a new password for your account
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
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
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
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

            {notice && (
              <div
                role={notice.type === "error" ? "alert" : "status"}
                aria-live={notice.type === "error" ? "assertive" : "polite"}
                className={`text-sm p-3 rounded-md border ${
                  notice.type === "error"
                    ? "text-destructive bg-destructive/10 border-destructive/20"
                    : "text-primary bg-primary/10 border-primary/20"
                }`}
              >
                {notice.message}
              </div>
            )}

            <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
