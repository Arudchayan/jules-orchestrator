import { env } from "@/env";
/**
 * Supabase Client - Browser-side
 * 
 * Use this for client-side operations (React components, hooks)
 * Uses the anon key which is safe to expose in the browser
 */

import { createBrowserClient } from '@supabase/ssr'
import { env } from '@/env'

export function createSupabaseClient() {
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Export singleton instance
export const supabase = createSupabaseClient()
