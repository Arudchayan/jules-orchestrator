import { env } from "@/env";
import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAuthClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as { email?: string; password?: string }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
        const password = typeof body.password === "string" ? body.password : ""

        if (!email || !password) {
            return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
        }

        if (password.length < 6) {
            return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
        }

        const supabase = await createSupabaseAuthClient()
        const appUrl = env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
        const callbackUrl = `${appUrl}/api/auth/callback/supabase`
        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: callbackUrl },
        })

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 })
        }

        return NextResponse.json({ success: true })
    } catch (err) {
        console.error("[Register] Unexpected error:", err)
        return NextResponse.json({ error: "Failed to register account" }, { status: 500 })
    }
}
