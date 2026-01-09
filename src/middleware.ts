import { auth } from "@/auth"
import { NextRequest, NextResponse } from "next/server"

export default auth((req: NextRequest & { auth: unknown }) => {
    const isLoggedIn = !!req.auth
    const isSettingsPage = req.nextUrl.pathname === "/settings"
    const isPublicPage = req.nextUrl.pathname === "/login" // Placeholder if we add a login page

    // If not logged in and not on a public page, redirect to settings (which has sign-in)
    if (!isLoggedIn && !isSettingsPage && !isPublicPage) {
        return NextResponse.redirect(new URL("/settings", req.url))
    }

    return NextResponse.next()
})

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
