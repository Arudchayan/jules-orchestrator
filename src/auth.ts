import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { env } from "@/env"

export interface AppSession {
    user: {
        id: string
        email: string
        name: string | null
        image: string | null
    }
}

export async function auth(): Promise<AppSession | null> {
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

    const {
        data: { user },
        error,
    } = await supabase.auth.getUser()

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
