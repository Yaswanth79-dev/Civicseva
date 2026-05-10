import React from 'react'
import { LiveBadge } from './UI.jsx'

export default function Navbar({ auth, page, setPage, theme, setTheme }) {
  const { user, profile, logout } = auth
  const role = profile?.role

  const links = [
    { id: 'home',   label: 'Home' },
    { id: 'map',    label: 'Map' },
    { id: 'report', label: 'Report Issue' },
    ...(user                  ? [{ id: 'dashboard',  label: 'Dashboard'  }] : []),
    ...(role === 'government' ? [{ id: 'government', label: 'Gov Panel'  }] : []),
    ...(role === 'admin'      ? [{ id: 'admin',      label: 'Admin'      }] : []),
  ]

  return (
    <nav className="navbar">
      <span className="navbar-logo" onClick={() => setPage('home')}>⚡ Civic Seva</span>

      <div className="navbar-links">
        {links.map(lk => (
          <button key={lk.id} className={`nav-link${page === lk.id ? ' active' : ''}`} onClick={() => setPage(lk.id)}>
            {lk.label}
          </button>
        ))}
      </div>

      <div className="navbar-right">
        <LiveBadge />
        <button className="theme-btn" onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')} title="Toggle theme">
          {theme === 'light' ? '🌙' : '☀️'}
        </button>
        {user && profile && (
          <span className={`badge role-${role === 'government' ? 'govt' : role}`}>{role}</span>
        )}
        {user
          ? <button className="btn btn-outline btn-sm" onClick={logout}>Sign Out</button>
          : <button className="btn btn-primary btn-sm" onClick={() => setPage('login')}>Sign In</button>
        }
      </div>
    </nav>
  )
}
