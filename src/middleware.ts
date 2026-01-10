import { auth } from "@/auth"
import { NextRequest, NextResponse } from "next/server"

export default auth((req: NextRequest & { auth: unknown }) => {
    const isLoggedIn = !!req.auth
    const pathname = req.nextUrl.pathname
    const publicPaths = [
        "/",
        "/login", // Placeholder if we add a login page
        "/settings",
        "/sessions",
        "/templates",
        "/workflows",
        "/scheduler",
    ]
    const isPublicPage = publicPaths.some((path) => (path === "/" ? pathname === "/" : pathname.startsWith(path)))

    // If not logged in and not on a public page, redirect to settings (which has sign-in)
    if (!isLoggedIn && !isPublicPage) {
        return NextResponse.redirect(new URL("/settings", req.url))
    }

    return NextResponse.next()
})

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
