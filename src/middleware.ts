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

function handleApiRoute(req: NextRequest): NextResponse {
    const pathname = req.nextUrl.pathname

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

function isAuthBypassed(req: NextRequest): boolean {
    const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1"
    return env.E2E_BYPASS_AUTH === "true" && isLocalhost
}

function isOnAuthPage(pathname: string): boolean {
    return pathname.startsWith("/login")
        || pathname.startsWith("/forgot-password")
        || pathname.startsWith("/update-password")
        || pathname.startsWith("/reset-password")
}

export default async function middleware(req: NextRequest) {
    const pathname = req.nextUrl.pathname

    if (pathname.startsWith("/api/")) {
        return handleApiRoute(req)
    }

    if (!pathSkipsFeatureGate(pathname) && !isPathAllowedByFeatureFlags(pathname)) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }

    if (isAuthBypassed(req)) {
        return NextResponse.next()
    }

    const loggedIn = await isAuthenticated(req)

    // Only bounce authenticated users from the sign-in page. /update-password is
    // reached right after the recovery callback signs the user in, and
    // /forgot-password is harmless — redirecting either would break password reset.
    if (loggedIn && pathname.startsWith("/login")) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }

    if (!loggedIn && !isOnAuthPage(pathname)) {
        return NextResponse.redirect(new URL("/login", req.nextUrl))
    }

    return NextResponse.next()
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|map)$).*)"],
}
