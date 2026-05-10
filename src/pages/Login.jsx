import React, { useState } from 'react'
import { Alert } from '../components/UI.jsx'
import { DEMO_CREDS } from '../lib/constants.js'

export default function Login({ auth, setPage }) {
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [mode,     setMode]     = useState('login')
  const [busy,     setBusy]     = useState(false)
  const [error,    setError]    = useState('')
  const [success,  setSuccess]  = useState('')

  function reset() { setError(''); setSuccess('') }

  async function handleSubmit(e) {
    e.preventDefault()
    reset(); setBusy(true)

    try {
      if (mode === 'login') {
        if (!email.trim() || !password) { setError('Please enter your email and password.'); return }
        await auth.login(email, password)
        setPage('dashboard')
      } else {
        if (!fullName.trim())         { setError('Please enter your full name.'); return }
        if (!email.trim())            { setError('Please enter your email address.'); return }
        if (password.length < 6)      { setError('Password must be at least 6 characters.'); return }
        const savedEmail = email.trim().toLowerCase()
        try {
          await auth.signup(email, password, fullName)
          setSuccess('Account created! Redirecting…')
          setTimeout(() => setPage('dashboard'), 800)
        } catch (err) {
          if (err._isConfirmation) {
            // Email confirmation required — switch to login mode and pre-fill email
            setSuccess(err.message)
            setMode('login')
            setEmail(savedEmail)
            setPassword('')
          } else {
            throw err
          }
        }
        return
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function fillCred(cred) {
    setEmail(cred.email)
    setPassword(cred.password)
    setMode('login')
    reset()
  }

  return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 48 }}>
      <div className="card card-p">

        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>⚡</div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 4 }}>Civic Seva</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-2)' }}>
            {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
          </p>
        </div>

        <div className="tabs" style={{ marginBottom: 20 }}>
          <button className={`tab${mode === 'login'  ? ' active' : ''}`} onClick={() => { setMode('login');  reset() }}>Sign In</button>
          <button className={`tab${mode === 'signup' ? ' active' : ''}`} onClick={() => { setMode('signup'); reset() }}>Sign Up</button>
        </div>

        {error   && <Alert type="error"   onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert type="success">{success}</Alert>}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'signup' && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" autoComplete="name" disabled={busy} />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" disabled={busy} />
          </div>

          <div className="form-group" style={{ marginBottom: 20 }}>
            <label className="form-label">Password</label>
            <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} disabled={busy} />
            {mode === 'signup' && <span className="form-hint">Minimum 6 characters</span>}
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="divider" />

        <div>
          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Demo Accounts — click to fill
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {DEMO_CREDS.map(c => (
              <button key={c.email} onClick={() => fillCred(c)}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', borderRadius: 'var(--r-sm)', background: 'var(--bg-subtle)', border: '1px solid var(--border)', cursor: 'pointer', fontSize: '0.8125rem', transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--primary-light)'}
                onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-subtle)'}>
                <span style={{ fontWeight: 500, color: 'var(--text)' }}>{c.label}</span>
                <span style={{ color: 'var(--text-3)', fontSize: '0.75rem' }}>{c.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
