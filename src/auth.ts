import { createServerClient } from "@supabase/ssr"
import { cookies, headers } from "next/headers"
import { env } from "@/env"
import { isE2EAuthBypassEnabled, isTrustedLoopbackRequest } from "@/lib/auth-bypass"

export interface AppSession {
    user: {
        id: string
        email: string
        name: string | null
        image: string | null
    }
}

async function isLoopbackRequest(): Promise<boolean> {
    try {
        const h = await headers()
        return isTrustedLoopbackRequest(h.get("host"), h.get("x-forwarded-host"))
    } catch {
        return false
    }
}

export async function auth(): Promise<AppSession | null> {
    // Local E2E/dev mode: impersonate an operator without a real Supabase session.
    // Refused in production unless ALLOW_INSECURE_AUTH_BYPASS=true (local Docker only).
    // Refused on non-loopback hosts, matching middleware (Host header spoofing fails closed).
    if (isE2EAuthBypassEnabled() && (await isLoopbackRequest())) {
        return {
            user: {
                id: "e2e-bypass-user",
                email: "e2e@jules.local",
                name: "Local Operator",
                image: null,
            },
        }
    }

    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    if (!supabaseUrl || !supabaseAnonKey) {
        return null
    }

    const cookieStore = await cookies()

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
            getAll() {
                return cookieStore.getAll()
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) =>
                        cookieStore.set(name, value, options),
                    )
                } catch {
                    // Supabase SSR: setAll is a no-op in Server Components, safe to swallow
                }
            },
        },
    })

    // Timeout after 5s — treat as unauthenticated
    const timeout = new Promise<{ data: { user: null }; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: { user: null }, error: new Error("Auth timeout") }), 5000),
    )

    const {
        data: { user },
        error,
    } = await Promise.race([supabase.auth.getUser(), timeout])

    if (error || !user?.email) {
        return null
    }

    return {
        user: {
            id: user.id,
            email: user.email,
            name:
                typeof user.user_metadata?.name === "string"
                    ? user.user_metadata.name
                    : user.email,
            image:
                typeof user.user_metadata?.avatar_url === "string"
                    ? user.user_metadata.avatar_url
                    : null,
        },
    }
}
