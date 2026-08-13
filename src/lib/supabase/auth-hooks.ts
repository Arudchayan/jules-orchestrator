"use client"

import { createBrowserClient } from "@supabase/ssr"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

function getBrowserClient() {
    return createBrowserClient(
        supabaseUrl!,
        supabaseAnonKey!,
    )
}

interface AuthState {
    loading: boolean
    error: string | null
}

export function useSignUp() {
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signUp = useCallback(async ({ email, password }: { email: string; password: string }) => {
        setState({ loading: true, error: null })

        const response = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        })

        const result = (await response.json()) as { success?: boolean; error?: string }
        if (!response.ok || !result.success) {
            const message = result.error ?? "Unable to create account"
            setState({ loading: false, error: message })
            return { success: false, error: message }
        }

        setState({ loading: false, error: null })
        return { success: true, message: "Check your email for a verification link." }
    }, [])

    return { signUp, ...state }
}

export function useSignIn() {
    const router = useRouter()
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signIn = useCallback(async ({ email, password }: { email: string; password: string }) => {
        setState({ loading: true, error: null })

        const supabase = getBrowserClient()
        const { error } = await supabase.auth.signInWithPassword({ email, password })

        if (error) {
            const message =
                error.message.toLowerCase().includes("email not confirmed")
                    ? "Email not verified. Check your inbox for a verification link."
                    : error.message.toLowerCase().includes("invalid")
                    ? "Invalid email or password."
                    : "Unable to sign in. Please try again."
            console.error("Sign in error:", error.message)
            setState({ loading: false, error: message })
            return { success: false, error: message }
        }

        setState({ loading: false, error: null })
        router.push("/")
        router.refresh()
        return { success: true }
    }, [router])

    return { signIn, ...state }
}

export function useSignOut() {
    const router = useRouter()
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signOut = useCallback(async () => {
        setState({ loading: true, error: null })
        const supabase = getBrowserClient()
        await supabase.auth.signOut()
        setState({ loading: false, error: null })
        router.push("/login")
        router.refresh()
        return { success: true }
    }, [router])

    return { signOut, ...state }
}

interface SupabaseUser {
    id: string
    email: string
    name: string | null
    image: string | null
}

export function useUser() {
    const [user, setUser] = useState<SupabaseUser | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const supabase = getBrowserClient()

        supabase.auth.getUser().then(({ data: { user: u } }) => {
            if (u?.email) {
                setUser({
                    id: u.id,
                    email: u.email,
                    name: typeof u.user_metadata?.name === "string" ? u.user_metadata.name : u.email,
                    image: typeof u.user_metadata?.avatar_url === "string" ? u.user_metadata.avatar_url : null,
                })
            } else {
                setUser(null)
            }
            setLoading(false)
        })

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            const u = session?.user
            if (u?.email) {
                setUser({
                    id: u.id,
                    email: u.email,
                    name: typeof u.user_metadata?.name === "string" ? u.user_metadata.name : u.email,
                    image: typeof u.user_metadata?.avatar_url === "string" ? u.user_metadata.avatar_url : null,
                })
            } else {
                setUser(null)
            }
        })

        return () => subscription.unsubscribe()
    }, [])

    return { user, loading }
}
