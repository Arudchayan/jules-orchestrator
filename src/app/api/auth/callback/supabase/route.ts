import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAuthClient } from "@/lib/supabase/server"
import { withErrorHandler } from "@/lib/api-error-handler";


async function GET_HANDLER(request: NextRequest) {
    const redirectUrl = new URL("/login", request.nextUrl)
    redirectUrl.searchParams.set("verified", "1")

    const code = request.nextUrl.searchParams.get("code")
    if (!code) {
        return NextResponse.redirect(redirectUrl)
    }

    const supabase = await createSupabaseAuthClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
        redirectUrl.searchParams.set("verified", "0")
        redirectUrl.searchParams.set("error", "verification_failed")
    }

    return NextResponse.redirect(redirectUrl)
}

export const GET = withErrorHandler(GET_HANDLER);
