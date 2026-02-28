import NextAuth from "next-auth"
import Google from "next-auth/providers/google"

export const { handlers, signIn, signOut, auth } = NextAuth({
    secret: process.env.AUTH_SECRET || (process.env.NODE_ENV !== "production" ? "local-dev-auth-secret" : undefined),
    providers: [Google],
    callbacks: {
        async session({ session }) {
            return session
        },
    },
    pages: {
        signIn: '/login',
    }
})
