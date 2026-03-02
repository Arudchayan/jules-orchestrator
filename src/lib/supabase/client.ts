/**
 * Supabase Client - Browser-side
 * 
 * Use this for client-side operations (React components, hooks)
 * Uses the anon key which is safe to expose in the browser
 */

import { createBrowserClient } from '@supabase/ssr'

export function createSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Export singleton instance
export const supabase = createSupabaseClient()
