/**
 * Supabase Auth Hooks
 * 
 * React hooks for Supabase authentication (email/password)
 * For Google OAuth, continue using NextAuth
 */

"use client"

import { useRouter } from "next/navigation"
import { createSupabaseClient } from "@/lib/supabase/client"
import { useState, useCallback } from "react"
import type { User } from "@supabase/supabase-js"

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

/**
 * Hook for signing up with email/password
 */
export function useSignUp() {
  const supabase = createSupabaseClient()
  const router = useRouter()
  const [state, setState] = useState<AuthState>({ loading: false, error: null })

  const signUp = useCallback(async ({ email, password }: SignUpParams) => {
    setState({ loading: true, error: null })
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/api/auth/callback/supabase`,
      },
    })

    if (error) {
      setState({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }

    setState({ loading: false, error: null })
    return { success: true, message: "Check your email for confirmation link!" }
  }, [supabase, router])

  return { signUp, ...state }
}

/**
 * Hook for signing in with email/password
 */
export function useSignIn() {
  const supabase = createSupabaseClient()
  const router = useRouter()
  const [state, setState] = useState<AuthState>({ loading: false, error: null })

  const signIn = useCallback(async ({ email, password }: SignInParams) => {
    setState({ loading: true, error: null })

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setState({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }

    // Refresh the page to update auth state
    setState({ loading: false, error: null })
    router.refresh()
    router.push("/")
    return { success: true, user: data.user }
  }, [supabase, router])

  return { signIn, ...state }
}

/**
 * Hook for signing out
 */
export function useSignOut() {
  const supabase = createSupabaseClient()
  const router = useRouter()
  const [state, setState] = useState<AuthState>({ loading: false, error: null })

  const signOut = useCallback(async () => {
    setState({ loading: true, error: null })

    const { error } = await supabase.auth.signOut()

    if (error) {
      setState({ loading: false, error: error.message })
      return { success: false, error: error.message }
    }

    setState({ loading: false, error: null })
    router.refresh()
    router.push("/login")
    return { success: true }
  }, [supabase, router])

  return { signOut, ...state }
}

/**
 * Hook for getting current user
 */
export function useUser() {
  const supabase = createSupabaseClient()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchUser = useCallback(async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    setUser(user)
    setLoading(false)
  }, [supabase])

  return { user, loading, fetchUser }
}
