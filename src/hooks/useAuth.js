import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase.js'

// ── Friendly error mapper ──────────────────────────────────────────────────
function mapAuthError(err) {
  const msg = (err?.message || err || '').toLowerCase()
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('network connection failed'))
    return 'No internet connection. Please check your network.'
  if (msg.includes('database error querying schema') || msg.includes('database error'))
    return 'Server error. Please try again in a moment.'
  if (msg.includes('invalid login credentials'))
    return 'Incorrect email or password.'
  if (msg.includes('email not confirmed') || msg.includes('not confirmed'))
    return 'Please confirm your email first, then sign in.'
  if (msg.includes('user already registered'))
    return 'This email is already registered. Please sign in.'
  if (msg.includes('password should be at least 6') || msg.includes('password must be at least 6'))
    return 'Password must be at least 6 characters.'
  // Fallback — return raw message
  return err?.message || String(err) || 'An unexpected error occurred.'
}

export function useAuth() {
  const [user,    setUser]    = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // ── Load profile from DB ───────────────────────────────────
  const loadProfile = useCallback(async (u) => {
    if (!u) { setProfile(null); return }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', u.id)
        .single()

      if (error) {
        // PGRST116 = row not found — create the profile
        if (error.code === 'PGRST116') {
          const fallback = {
            id:        u.id,
            email:     u.email,
            full_name: u.user_metadata?.full_name || u.email.split('@')[0],
            role:      'citizen',
            points:    0,
            badge:     'Newcomer',
          }
          const { data: created, error: upsertErr } = await supabase
            .from('profiles')
            .upsert(fallback, { onConflict: 'id' })
            .select()
            .single()
          if (upsertErr) console.error('[useAuth] profile upsert error:', upsertErr.message)
          if (created) setProfile(created)
        } else {
          // Real error — log but don't crash
          console.error('[useAuth] loadProfile error:', error.message)
        }
        return
      }

      setProfile(data)
    } catch (err) {
      console.error('[useAuth] loadProfile unexpected:', err)
    }
  }, [])

  // ── Bootstrap session on mount ─────────────────────────────
  useEffect(() => {
    // Clear any stale Web Locks from previous sessions that may cause deadlocks
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('lock:sb-')) localStorage.removeItem(k)
      })
    } catch (_) {}

    // Safety timeout — if Supabase never responds, stop the spinner after 10s
    const timeout = setTimeout(() => {
      console.warn('[useAuth] getSession timed out — proceeding as logged out')
      setLoading(false)
    }, 10000)

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      clearTimeout(timeout)
      if (error) console.error('[useAuth] getSession error:', error.message)
      const u = session?.user || null
      setUser(u)
      loadProfile(u).finally(() => setLoading(false))
    }).catch((err) => {
      clearTimeout(timeout)
      console.error('[useAuth] getSession threw:', err.message)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        const u = session?.user || null
        setUser(u)

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          await loadProfile(u)
        }
        if (event === 'SIGNED_OUT') {
          setProfile(null)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [loadProfile])

  // ── LOGIN ──────────────────────────────────────────────────
  async function login(email, password) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email:    email.trim().toLowerCase(),
        password,
      })
      if (error) {
        throw new Error(mapAuthError(error))
      }
      return data
    } catch (err) {
      // Re-throw already-mapped errors; map anything new that bubbled up
      if (err.message && !err._mapped) {
        const friendly = mapAuthError(err)
        const out = new Error(friendly)
        out._mapped = true
        throw out
      }
      throw err
    }
  }

  // ── SIGNUP ─────────────────────────────────────────────────
  async function signup(email, password, fullName) {
    try {
      // Step 1: Create the auth user
      const { data, error } = await supabase.auth.signUp({
        email:    email.trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: undefined,
        },
      })

      if (error) {
        throw new Error(mapAuthError(error))
      }

      // Step 2: If we got a session immediately, we're done (auto-confirm worked)
      if (data.session) {
        return data
      }

      // Step 3: No session means email confirmation is required.
      // Try silent auto-login — it works if the Supabase project has confirmations DISABLED.
      if (data.user && !data.session) {
        await new Promise(r => setTimeout(r, 800))
        const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
          email:    email.trim().toLowerCase(),
          password,
        })

        if (loginErr) {
          const errMsg = (loginErr.message || '').toLowerCase()
          // Email confirmation is ON — guide the user gracefully (ROOT CAUSE 1 fix)
          if (errMsg.includes('not confirmed') || errMsg.includes('email not confirmed')) {
            const confirmErr = new Error(
              'Account created! Please check your email to confirm your account, then sign in.'
            )
            confirmErr._isConfirmation = true
            throw confirmErr
          }
          // Some other auto-login failure — still created, ask them to sign in manually
          throw new Error(
            'Account created! Auto-login failed. Please sign in with your email and password.'
          )
        }

        return loginData
      }

      return data
    } catch (err) {
      // Pass through errors that are already user-friendly
      if (err._isConfirmation || err._mapped) throw err
      const friendly = mapAuthError(err)
      const out = new Error(friendly)
      out._mapped = true
      throw out
    }
  }

  // ── LOGOUT ────────────────────────────────────────────────
  async function logout() {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) console.error('[useAuth] logout error:', error.message)
    } catch (err) {
      console.error('[useAuth] logout unexpected:', err)
    }
    setUser(null)
    setProfile(null)
  }

  // ── REFRESH PROFILE ───────────────────────────────────────
  async function refreshProfile() {
    if (user) await loadProfile(user)
  }

  return { user, profile, loading, login, signup, logout, refreshProfile }
}
