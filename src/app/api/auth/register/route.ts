import { env } from "@/env";
import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAuthClient } from "@/lib/supabase/server"
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";


async function POST_HANDLER(request: NextRequest) {
            const schema = z.object({
            email: z.string().email(),
            password: z.string().min(6)
        });
        const body = schema.parse(await request.json());
        const email = body.email.trim().toLowerCase();
        const password = body.password;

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
}

export const POST = withErrorHandler(POST_HANDLER);
