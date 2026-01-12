import { auth } from "@/auth"
import { NextResponse } from "next/server"

export default auth((req) => {
    const isLoggedIn = !!req.auth
    const isOnLoginPage = req.nextUrl.pathname.startsWith('/login')

    // If logged in and on login page, redirect to dashboard
    if (isLoggedIn && isOnLoginPage) {
        return NextResponse.redirect(new URL('/', req.nextUrl))
    }

    // If not logged in and not on login page, redirect to login
    if (!isLoggedIn && !isOnLoginPage) {
        return NextResponse.redirect(new URL('/login', req.nextUrl))
    }

    return NextResponse.next()
})

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
