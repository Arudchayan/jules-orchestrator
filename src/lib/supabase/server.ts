import { env } from "@/env";
import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { env } from "@/env"

function getSupabaseUrl(): string {
    const url = env.NEXT_PUBLIC_SUPABASE_URL
    if (!url) {
        throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set")
    }
    return url
}

function getSupabaseAnonKey(): string {
    const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!key) {
        throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is not set")
    }
    return key
}

function getSupabaseServiceRoleKey(): string {
    const key = env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) {
        throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set")
    }
    return key
}

export async function createSupabaseAuthClient() {
    const cookieStore = await cookies()

    return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
        cookies: {
            getAll() {
                return cookieStore.getAll()
            },
            setAll(cookiesToSet) {
                try {
                    cookiesToSet.forEach(({ name, value, options }) => {
                        cookieStore.set(name, value, options)
                    })
                } catch {
                    return
                }
            },
        },
    })
}

export function createSupabaseAdminClient() {
    return createClient(getSupabaseUrl(), getSupabaseServiceRoleKey(), {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
        },
    })
}
