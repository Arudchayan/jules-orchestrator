import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAuthClient } from "@/lib/supabase/server"
import { withErrorHandler } from "@/lib/api-error-handler"


async function GET_HANDLER(request: NextRequest) {
    const { searchParams, origin } = request.nextUrl

    const code = searchParams.get("code")
    const tokenHash = searchParams.get("token_hash")
    const type = searchParams.get("type")
    const next = searchParams.get("next") ?? "/login"

    const supabase = await createSupabaseAuthClient()

    // PKCE flow: email confirmation (sign-up verify)
    if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code)

        if (error) {
            const url = new URL("/login", origin)
            url.searchParams.set("error", "verification_failed")
            return NextResponse.redirect(url)
        }

        // If there's a `next` param (e.g. /update-password after recovery), use it.
        // Otherwise default to verified login.
        if (next && next !== "/login") {
            return NextResponse.redirect(new URL(next, origin))
        }

        const url = new URL("/login", origin)
        url.searchParams.set("verified", "1")
        return NextResponse.redirect(url)
    }

    // Token hash flow: password recovery email
    if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "recovery" | "email" })

        if (error) {
            const url = new URL("/login", origin)
            url.searchParams.set("error", "verification_failed")
            return NextResponse.redirect(url)
        }

        // For recovery type, redirect to update-password page where user sets new password
        if (type === "recovery") {
            return NextResponse.redirect(new URL("/update-password", origin))
        }

        // For email confirmation via token hash, redirect to verified login
        const url = new URL("/login", origin)
        url.searchParams.set("verified", "1")
        return NextResponse.redirect(url)
    }

    // No recognized params — send to login
    return NextResponse.redirect(new URL("/login", origin))
}

export const GET = withErrorHandler(GET_HANDLER)
