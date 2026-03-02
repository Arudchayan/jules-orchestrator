/**
 * Test Supabase Connection
 * Run with: npx tsx scripts/test-supabase.ts
 */

import { createClient } from '@supabase/supabase-js'

async function testConnection() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  console.log('Testing Supabase connection...')
  console.log('URL:', supabaseUrl)

  const supabase = createClient(supabaseUrl, supabaseKey)

  // Test connection by checking auth
  const { data, error } = await supabase.auth.getSession()

  if (error) {
    console.error('❌ Error connecting to Supabase:', error.message)
    process.exit(1)
  }

  console.log('✅ Successfully connected to Supabase!')
  console.log('Session check:', data.session ? 'Active session' : 'No active session')

  console.log('\n✅ Supabase connection test complete!')
}

testConnection()
