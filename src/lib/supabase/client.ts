/**
 * Supabase Client - Browser-side
 * 
 * Use this for client-side operations (React components, hooks)
 * Uses the anon key which is safe to expose in the browser
 */

import { createBrowserClient } from '@supabase/ssr'

export function createSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1cGFiYXNlIiwicm9sZSI6ImFub24iLCJpYXQiOjE2MjQzMjE4NzcsImV4cCI6MTkyOTY4MTg3N30.K9Z-_'
  )
}

// Export singleton instance
export const supabase = createSupabaseClient()
