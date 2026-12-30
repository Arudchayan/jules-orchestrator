import { createServerClient } from "@supabase/ssr"
import { NextRequest, NextResponse } from "next/server"
import { isE2EAuthBypassEnabled, isTrustedLoopbackRequest } from "@/lib/auth-bypass"

/**
 * Edge middleware must not import `@/env` / `@t3-oss/env-nextjs`.
 * That module validates server-only production secrets (DATABASE_URL,
 * INTEGRATION_CONFIG_ENCRYPTION_KEY, …). A missing secret would throw
 * "Invalid environment variables" and take down every request with
 * MIDDLEWARE_INVOCATION_FAILED.
 *
 * Only read the public Supabase client vars needed for session checks.
 */
function getPublicSupabaseConfig(): { url: string; anonKey: string } | null {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null
    return { url, anonKey }
}

function misconfiguredResponse(): NextResponse {
    return new NextResponse(
        "Service misconfigured: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.",
        {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8" },
        },
    )
}

interface AuthCheckResult {
    status: "authenticated" | "unauthenticated" | "misconfigured"
    response: NextResponse | null
}

function copyAuthCookies(response: NextResponse, authResponse: NextResponse | null): NextResponse {
    if (!authResponse) return response

    const headers = authResponse.headers as Headers & { getSetCookie?: () => string[] }
    const setCookies = headers.getSetCookie?.() ?? []
    if (setCookies.length > 0) {
        for (const cookie of setCookies) {
            response.headers.append("set-cookie", cookie)
        }
        return response
    }

    const setCookie = authResponse.headers.get("set-cookie")
    if (setCookie) response.headers.append("set-cookie", setCookie)
    return response
}

async function isAuthenticated(req: NextRequest): Promise<AuthCheckResult> {
    const config = getPublicSupabaseConfig()
    if (!config) return { status: "misconfigured", response: null }

    const response = NextResponse.next({ request: req })

    const supabase = createServerClient(config.url, config.anonKey, {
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
    return { status: user ? "authenticated" : "unauthenticated", response }
}

function isAuthBypassed(req: NextRequest): boolean {
    if (!isE2EAuthBypassEnabled()) return false
    // Authoritative Host header only: a spoofed `X-Forwarded-Host: localhost`
    // on an external Host must not enable the bypass. Fail closed on a
    // mismatch or a missing Host; `nextUrl.hostname` is not trusted here.
    return isTrustedLoopbackRequest(req.headers.get("host"), req.headers.get("x-forwarded-host"))
}

function isOnAuthPage(pathname: string): boolean {
    return pathname.startsWith("/login")
        || pathname.startsWith("/forgot-password")
        || pathname.startsWith("/update-password")
        || pathname.startsWith("/reset-password")
}

export default async function middleware(req: NextRequest) {
    try {
        const pathname = req.nextUrl.pathname

        if (isAuthBypassed(req)) {
            return NextResponse.next()
        }

        const authResult = await isAuthenticated(req)
        if (authResult.status === "misconfigured") {
            return misconfiguredResponse()
        }

        const loggedIn = authResult.status === "authenticated"

        // Only bounce authenticated users from the sign-in page. /update-password is
        // reached right after the recovery callback signs the user in, and
        // /forgot-password is harmless — redirecting either would break password reset.
        if (loggedIn && pathname.startsWith("/login")) {
            return copyAuthCookies(
                NextResponse.redirect(new URL("/", req.nextUrl)),
                authResult.response,
            )
        }

        if (!loggedIn && !isOnAuthPage(pathname)) {
            return copyAuthCookies(
                NextResponse.redirect(new URL("/login", req.nextUrl)),
                authResult.response,
            )
        }

        return authResult.response ?? NextResponse.next()
    } catch (error) {
        console.error("[middleware] unexpected failure:", error)
        return new NextResponse("Temporary authentication failure. Please retry.", {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8" },
        })
    }
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf|map)$).*)"],
}
