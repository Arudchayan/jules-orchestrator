import { auth } from "@/auth"
import { NextResponse } from "next/server"

// Auth is available but not required for any routes
// This middleware just attaches the session to the request for optional use
export default auth(() => {
    // All routes are public - auth is optional
    // The session is attached to the request if the user is signed in
    // Components can use useSession() to check auth status optionally
    return NextResponse.next()
})

export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
