import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { env } from "@/env"
import {
    apiFeatureGateDenied,
    isPathAllowedByFeatureFlags,
    pathSkipsFeatureGate,
} from "@/lib/feature-flags"

const authMiddleware = auth((req) => {
    const isLoggedIn = !!req.auth
    const isOnLoginPage = req.nextUrl.pathname.startsWith('/login')

    // If logged in and on login page, redirect to dashboard
    if (isLoggedIn && isOnLoginPage) {
        return NextResponse.redirect(new URL('/', req.nextUrl))
    }

    // If not logged in and not on login page, redirect to login
    if (!isLoggedIn && !isOnLoginPage) {
        return NextResponse.redirect(new URL('/login', req.nextUrl))
    }

    return NextResponse.next()
})

export default function middleware(...args: Parameters<typeof authMiddleware>) {
    const [req] = args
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

    // Allow deterministic local E2E/perf runs without external OAuth.
    // Guarded by hostname to reduce the risk of accidental use in real deployments.
    const isLocalhost = req.nextUrl.hostname === "localhost" || req.nextUrl.hostname === "127.0.0.1"
    if (env.E2E_BYPASS_AUTH === "true" && isLocalhost) {
        return NextResponse.next()
    }

    return authMiddleware(...args)
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
