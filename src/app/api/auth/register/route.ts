import { z } from "zod";
import { NextRequest, NextResponse } from "next/server"

import { createSupabaseAdminClient, createSupabaseAuthClient } from "@/lib/supabase/server"
import { withErrorHandler } from "@/lib/api-error-handler";
import { env } from "@/env";
import { logger } from "@/lib/logger";
import prisma from "@/lib/db";
import { checkRateLimit, getClientIp, RATE_LIMITS, rateLimitHeaders } from "@/lib/rate-limit";


async function POST_HANDLER(request: NextRequest) {
            const ip = getClientIp(request);
            const rateLimit = checkRateLimit(`auth:register:${ip}`, RATE_LIMITS.auth);
            if (!rateLimit.success) {
                return NextResponse.json(
                    { error: "Too many registration attempts. Please try again later." },
                    { status: 429, headers: rateLimitHeaders(rateLimit) },
                );
            }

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
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: callbackUrl },
        })

        if (error) {
            logger.error({ err: error }, "Registration failed:");
            return NextResponse.json({ error: "Unable to create account. Please try again." }, { status: 400 })
        }

        // Create local Prisma user record
        if (data.user) {
            try {
                await prisma.user.create({
                    data: {
                        id: data.user.id,
                        email: data.user.email!,
                        name: (data.user.user_metadata?.name as string | undefined) || data.user.email!,
                        image: data.user.user_metadata?.avatar_url as string | undefined,
                    },
                });
            } catch (dbError) {
                // Rollback: delete the Supabase auth user using the admin client
                try {
                    const adminClient = createSupabaseAdminClient();
                    await adminClient.auth.admin.deleteUser(data.user.id);
                } catch {
                    logger.error({ userId: data.user.id }, "Failed to rollback Supabase auth user after Prisma create failure");
                }
                throw dbError;
            }
        }

        return NextResponse.json({ success: true })
}

export const POST = withErrorHandler(POST_HANDLER);
