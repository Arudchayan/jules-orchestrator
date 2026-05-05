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

    const { data: { user } } = await supabase.auth.getUser()
    return !!user
}

function handleApiRequest(pathname: string, _req: NextRequest): NextResponse {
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

function handleFeatureGateRedirect(pathname: string, req: NextRequest): NextResponse | null {
    if (!pathSkipsFeatureGate(pathname) && !isPathAllowedByFeatureFlags(pathname)) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }
    return null
}

function handleAuthRedirect(pathname: string, loggedIn: boolean, req: NextRequest): NextResponse | null {
    const isOnLoginPage = pathname.startsWith("/login")
    const isOnAuthPage = isOnLoginPage
        || pathname.startsWith("/forgot-password")
        || pathname.startsWith("/update-password")
        || pathname.startsWith("/reset-password")
    if (loggedIn && isOnLoginPage) {
        return NextResponse.redirect(new URL("/", req.nextUrl))
    }
    if (!loggedIn && !isOnAuthPage) {
        return NextResponse.redirect(new URL("/login", req.nextUrl))
    }
    return null
}

function isStaticAssetPath(pathname: string) {
    return pathname.startsWith("/_next/static")
        || pathname.startsWith("/_next/image")
        || pathname === "/favicon.ico"
        || /\.(svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|map)$/.test(pathname)
}

export default async function middleware(req: NextRequest) {
    const pathname = req.nextUrl.pathname

    if (isStaticAssetPath(pathname)) {
        return NextResponse.next()
    }

    if (pathname.startsWith("/api/")) {
        return handleApiRequest(pathname, req)
    }

    const featureGateResponse = handleFeatureGateRedirect(pathname, req)
    if (featureGateResponse) return featureGateResponse

    const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1"
    if (env.E2E_BYPASS_AUTH === "true" && isLocalhost) {
        return NextResponse.next()
    }

    const loggedIn = await isAuthenticated(req)
    const authResponse = handleAuthRedirect(pathname, loggedIn, req)
    if (authResponse) return authResponse

    return NextResponse.next()
}

export const config = {
    matcher: [
        "/",
        "/api/:path*",
        "/settings/:path*",
        "/workflows/:path*",
        "/sessions/:path*",
        "/integrations/:path*",
        "/login",
        "/forgot-password",
        "/update-password",
    ],
}
