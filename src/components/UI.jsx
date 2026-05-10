import React from 'react'
import { STATUS_LABELS, timeAgo } from '../lib/constants.js'

export function StatusBadge({ status }) {
  const s = status || 'pending'
  return <span className={`badge status-${s}`}>{STATUS_LABELS[s] || s}</span>
}

const DEPT_COLORS = { roads: 'badge-warning', water: 'badge-primary', drainage: 'badge-primary', sanitation: 'badge-success', electricity: 'badge-warning' }
export function DeptTag({ dept }) {
  if (!dept) return null
  return <span className={`badge ${DEPT_COLORS[dept] || 'badge-neutral'}`}>{dept}</span>
}

export function CatTag({ category }) {
  return <span className="badge badge-neutral">{category}</span>
}

export function Spinner() {
  return <div className="spinner-wrap"><div className="spinner" /></div>
}

export function EmptyState({ icon = '📋', title = 'Nothing here yet', sub, children }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div className="empty-text">{title}</div>
      {sub && <p style={{ fontSize: '0.8125rem', color: 'var(--text-3)', marginBottom: 16 }}>{sub}</p>}
      {children}
    </div>
  )
}

const ALERT_ICONS = { success: '✓', error: '✕', info: 'ℹ', warning: '!' }
export function Alert({ type = 'info', children, onClose }) {
  return (
    <div className={`alert alert-${type}`}>
      <span className="alert-icon">{ALERT_ICONS[type]}</span>
      <span style={{ flex: 1 }}>{children}</span>
      {onClose && (
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', flexShrink: 0, opacity: 0.7, fontSize: '1.1rem', lineHeight: 1 }}>×</button>
      )}
    </div>
  )
}

export function StatCard({ value, label }) {
  return (
    <div className="stat-card">
      <div className="stat-value">{value ?? '—'}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

export function TimeAgo({ ts }) {
  if (!ts) return null
  return <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>{timeAgo(ts)}</span>
}

export function LiveBadge() {
  return <span className="live-indicator"><span className="live-dot" />Live</span>
}

export function PtsBadge({ points }) {
  return <span className="pts-badge">⭐ {points || 0} pts</span>
}

export function ProgressBar({ percent }) {
  return (
    <div className="progress-track">
      <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, percent || 0))}%` }} />
    </div>
  )
}

export function Divider() { return <div className="divider" /> }

export function Avatar({ name, email, size = 36 }) {
  const letter = (name || email || '?')[0].toUpperCase()
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0, background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: size * 0.38 }}>
      {letter}
    </div>
  )
}
