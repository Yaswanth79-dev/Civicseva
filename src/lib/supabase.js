import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Missing Supabase env vars. Check your .env file.')
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    // Use 'implicit' to avoid the Web Locks API deadlock that caused
    // "lock was not released within 5000ms" → request timeout errors.
    flowType: 'implicit',
    // Custom lock that resolves immediately — eliminates lock contention
    lock: (_name, _acquireTimeout, fn) => Promise.resolve(fn()),
  },
  db: {
    schema: 'public',
  },
  global: {
    fetch: (...args) => {
      return fetch(...args).catch(err => {
        console.error('[Supabase] Network error:', err.message)
        throw new Error('Network connection failed. Check your internet connection.')
      })
    }
  }
})
