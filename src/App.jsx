import React, { useState, useEffect } from 'react'
import { supabase } from './lib/supabase.js'
import { useAuth } from './hooks/useAuth.js'
import Navbar     from './components/Navbar.jsx'
import Home       from './pages/Home.jsx'
import Login      from './pages/Login.jsx'
import Report     from './pages/Report.jsx'
import Dashboard  from './pages/Dashboard.jsx'
import Government from './pages/Government.jsx'
import Admin      from './pages/Admin.jsx'
import MapPage    from './pages/Map.jsx'

const VALID_PAGES = ['home', 'login', 'report', 'dashboard', 'government', 'admin', 'map']

export default function App() {
  // Theme — default light, persisted in localStorage
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('civicseva-theme') || 'light' } catch { return 'light' }
  })
  const [page,  setPage]  = useState('home')
  const [toast, setToast] = useState(null)
  const auth = useAuth()

  // Apply theme to <html data-theme>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('civicseva-theme', theme) } catch {}
  }, [theme])

  // Realtime toast notification for new complaints
  useEffect(() => {
    const ch = supabase.channel('app-toast')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'complaints' }, p => {
        showToast(`New report: ${p.new.title}`)
      }).subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  function navigate(p) {
    if (!VALID_PAGES.includes(p)) return
    setPage(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Loading splash screen
  if (auth.loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 14,
        background: 'var(--bg)',
      }}>
        <div style={{ fontSize: '2.5rem' }}>⚡</div>
        <div style={{ fontWeight: 700, fontSize: '1.125rem', color: 'var(--text)' }}>Civic Seva</div>
        <div className="spinner" />
      </div>
    )
  }

  const pageProps = { auth, setPage: navigate }

  const pageMap = {
    home:       <Home       {...pageProps} />,
    login:      <Login      {...pageProps} />,
    report:     <Report     {...pageProps} />,
    dashboard:  <Dashboard  {...pageProps} />,
    government: <Government {...pageProps} />,
    admin:      <Admin      {...pageProps} />,
    map:        <MapPage    {...pageProps} />,
  }

  return (
    <div className="app">
      {toast && <div className="toast" role="status">🔔 {toast}</div>}

      <Navbar
        auth={auth}
        page={page}
        setPage={navigate}
        theme={theme}
        setTheme={setTheme}
      />

      <div key={page} className="fade-in" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {pageMap[page] ?? pageMap.home}
      </div>
    </div>
  )
}
