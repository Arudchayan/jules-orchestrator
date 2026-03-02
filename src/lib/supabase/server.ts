/**
 * Supabase Client - Server-side
 * 
 * Use this for server-side operations (API routes, Server Components)
 * Uses the service role key for admin operations (bypasses RLS)
 * 
 * ⚠️ WARNING: Only use this in trusted server-side contexts!
 * ⚠️ Never use in client-side code!
 */

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/**
 * Create Supabase client for server-side operations
 * - Uses service role key for admin operations (bypasses RLS)
 * - Use this for: API routes, Server Actions, background jobs
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
    process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1cGFiYXNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE2MjQzMjE4NzcsImV4cCI6MTkyOTY4MTg3N30.K9Z-_', // Server-only!
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Called from Server Component - cookies are read-only
          }
        },
      },
    }
  )
}

/**
 * Create Supabase client for authenticated user operations
 * - Uses anon key but respects user's session
 * - Use this for: authenticated API routes, user-specific data
 */
export async function createSupabaseAuthClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1cGFiYXNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE2MjQzMjE4NzcsImV4cCI6MTkyOTY4MTg3N30.K9Z-_',
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Called from Server Component - cookies are read-only
          }
        },
      },
    }
  )
}
