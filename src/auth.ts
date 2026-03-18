import { env } from "@/env"
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import Google from "next-auth/providers/google"
import { createClient } from "@supabase/supabase-js"

import prisma from "@/lib/db"
import { env } from "@/env"

export const { handlers, signIn, signOut, auth } = NextAuth({
    trustHost: true,
    secret: env.AUTH_SECRET || (env.NODE_ENV !== "production" ? "local-dev-auth-secret" : undefined),
    providers: [
        ...(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET ? [Google] : []),
        Credentials({
            name: "Email and Password",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : ""
                const password = typeof credentials?.password === "string" ? credentials.password : ""

                if (!email || !password) {
                    return null
                }

                const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL
                const supabaseAnonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY

                if (!supabaseUrl || !supabaseAnonKey) {
                    return null
                }

                const supabase = createClient(supabaseUrl, supabaseAnonKey, {
                    auth: { persistSession: false, autoRefreshToken: false },
                })

                const { data, error } = await supabase.auth.signInWithPassword({ email, password })
                if (error || !data.user?.email) {
                    console.error("[Auth] Supabase signInWithPassword error:", error?.message ?? "no user returned")
                    return null
                }

                return {
                    id: data.user.id,
                    email: data.user.email,
                    name: typeof data.user.user_metadata?.name === "string" ? data.user.user_metadata.name : data.user.email,
                    image: typeof data.user.user_metadata?.avatar_url === "string" ? data.user.user_metadata.avatar_url : null,
                }
            },
        }),
    ],
    callbacks: {
        async signIn({ user }) {
            if (!user.email) {
                return false
            }

            try {
                await prisma.user.upsert({
                    where: { email: user.email },
                    update: {
                        name: user.name ?? undefined,
                        image: user.image ?? undefined,
                    },
                    create: {
                        email: user.email,
                        name: user.name ?? undefined,
                        image: user.image ?? undefined,
                    },
                })
            } catch (err) {
                console.error("[Auth] Prisma upsert failed (non-blocking):", err)
            }

            return true
        },
        async jwt({ token, user }) {
            if (user?.id) {
                token.supabaseUserId = user.id
            }

            return token
        },
        async session({ session, token }) {
            if (session.user) {
                ;(session.user as { id?: string; supabaseUserId?: string }).id = typeof token.sub === "string" ? token.sub : undefined
                ;(session.user as { id?: string; supabaseUserId?: string }).supabaseUserId =
                    typeof token.supabaseUserId === "string" ? token.supabaseUserId : undefined
            }

            return session
        },
    },
    pages: {
        signIn: '/login',
    }
})
