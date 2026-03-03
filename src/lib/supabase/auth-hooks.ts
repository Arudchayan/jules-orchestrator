"use client"

import { useRouter } from "next/navigation"
import { signIn, signOut, useSession } from "next-auth/react"
import { useCallback, useState } from "react"

interface SignUpParams {
    email: string
    password: string
}

interface SignInParams {
    email: string
    password: string
}

interface AuthState {
    loading: boolean
    error: string | null
}

export function useSignUp() {
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signUpWithEmail = useCallback(async ({ email, password }: SignUpParams) => {
        setState({ loading: true, error: null })

        const response = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        })

        const result = (await response.json()) as { success?: boolean; error?: string }
        if (!response.ok || !result.success) {
            const message = result.error || "Unable to create account"
            setState({ loading: false, error: message })
            return { success: false, error: message }
        }

        setState({ loading: false, error: null })
        return { success: true, message: "Check your email for a verification link." }
    }, [])

    return { signUp: signUpWithEmail, ...state }
}

export function useSignIn() {
    const router = useRouter()
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signInWithEmail = useCallback(async ({ email, password }: SignInParams) => {
        setState({ loading: true, error: null })

        const result = await signIn("credentials", {
            email,
            password,
            redirect: false,
            callbackUrl: "/",
        })

        if (!result || result.error) {
            const raw = result?.error ?? "Unknown"
            // Map NextAuth internal error codes to human-readable messages
            const message =
                raw === "CredentialsSignin" ? "Invalid email or password. Make sure your email is verified."
                : raw === "CallbackRouteError" ? "Sign in failed due to a server error. Please try again."
                : raw === "AccessDenied" ? "Access denied. Please contact support."
                : raw
            setState({ loading: false, error: message })
            return { success: false, error: message }
        }

        setState({ loading: false, error: null })
        router.push(result.url || "/")
        router.refresh()
        return { success: true }
    }, [router])

    return { signIn: signInWithEmail, ...state }
}

export function useSignOut() {
    const [state, setState] = useState<AuthState>({ loading: false, error: null })

    const signOutUser = useCallback(async () => {
        setState({ loading: true, error: null })
        await signOut({ callbackUrl: "/login" })
        setState({ loading: false, error: null })
        return { success: true }
    }, [])

    return { signOut: signOutUser, ...state }
}

export function useUser() {
    const { data, status } = useSession()
    return {
        user: data?.user || null,
        loading: status === "loading",
        fetchUser: async () => undefined,
    }
}
