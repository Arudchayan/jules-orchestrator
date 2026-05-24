import { createServerClient } from "@supabase/ssr"
import { NextRequest, NextResponse } from "next/server"
import { env } from "@/env"
import {
    apiFeatureGateDenied,
    isPathAllowedByFeatureFlags,
    pathSkipsFeatureGate,
} from "@/lib/feature-flags"

async function isAuthenticated(req: NextRequest): Promise<boolean> {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !supabaseAnonKey) return false

    const response = NextResponse.next({ request: req })

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
            getAll() {
                return req.cookies.getAll()
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value))
                cookiesToSet.forEach(({ name, value, options }) =>
                    response.cookies.set(name, value, options),
                )
            },
        },
    })

    // Timeout after 5s — treat as unauthenticated
    const timeout = new Promise<{ data: { user: null } }>((resolve) =>
        setTimeout(() => resolve({ data: { user: null } }), 5000),
    )

    const { data: { user } } = await Promise.race([supabase.auth.getUser(), timeout])
    return !!user
}

export default async function middleware(req: NextRequest) {
    const pathname = req.nextUrl.pathname

    if (pathname.startsWith("/api/")) {
        if (pathSkipsFeatureGate(pathname)) {
            return NextResponse.next()
        }
        const denied = apiFeatureGateDenied(pathname)
        if (denied) {
            return NextResponse.json(
                { error: "feature_disabled", feature: denied },
                { status: 403 },
            )
        }
        return NextResponse.next()
    }

    if (!pathSkipsFeatureGate(pathname) && !isPathAllowedByFeatureFlags(pathname)) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }

    const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1"
    if (env.E2E_BYPASS_AUTH === "true" && isLocalhost) {
        return NextResponse.next()
    }

    const isOnLoginPage = pathname.startsWith("/login")
    const isOnAuthPage = isOnLoginPage
        || pathname.startsWith("/forgot-password")
        || pathname.startsWith("/update-password")
        || pathname.startsWith("/reset-password")
    const loggedIn = await isAuthenticated(req)

    if (loggedIn && isOnLoginPage) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }

    if (!loggedIn && !isOnAuthPage) {
        return NextResponse.redirect(new URL("/login", req.nextUrl))
    }

    return NextResponse.next()
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|map)$).*)"],
}
