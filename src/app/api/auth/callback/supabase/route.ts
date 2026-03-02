import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAuthClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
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
