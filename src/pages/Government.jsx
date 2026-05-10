import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { STATUSES } from '../lib/constants.js'
import {
  StatCard, StatusBadge, DeptTag, CatTag, TimeAgo,
  Spinner, EmptyState, Alert, LiveBadge,
} from '../components/UI.jsx'

export default function Government({ auth }) {
  const { profile } = auth
  const [complaints, setComplaints] = useState([])
  const [selected,   setSel]        = useState(null)
  const [tab,        setTab]        = useState('pending')
  const [note,       setNote]       = useState('')
  const [newStatus,  setNewStatus]  = useState('')
  const [busy,       setBusy]       = useState(false)
  const [msg,        setMsg]        = useState(null)
  const [loading,    setLoading]    = useState(true)
  const dept = profile?.department

  useEffect(() => {
    if (!profile) return
    setLoading(true)
    let q = supabase.from('complaints').select('*').order('created_at', { ascending: false })
    if (profile.role === 'government' && dept) q = q.eq('department', dept)
    q.then(({ data, error }) => {
      if (error) console.error('gov fetch:', error.message)
      setComplaints(data || [])
      setLoading(false)
    }).catch(err => {
      console.error('gov fetch error:', err.message)
      setLoading(false)
    })

    const ch = supabase.channel('gov-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, p => {
        if (p.eventType === 'INSERT') setComplaints(prev => [p.new, ...prev])
        if (p.eventType === 'UPDATE') setComplaints(prev => prev.map(c => c.id === p.new.id ? { ...c, ...p.new } : c))
      }).subscribe()
    return () => supabase.removeChannel(ch)
  }, [profile, dept])

  if (profile?.role !== 'government' && profile?.role !== 'admin') return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 40 }}>
      <Alert type="error">Government department access only.</Alert>
    </div>
  )

  const filtered = complaints.filter(c => {
    if (tab === 'all')         return true
    if (tab === 'pending')     return ['pending', 'assigned'].includes(c.status)
    if (tab === 'in_progress') return c.status === 'in_progress'
    if (tab === 'resolved')    return c.status === 'resolved'
    return true
  })

  async function updateStatus() {
    if (!selected || !newStatus) { setMsg({ type: 'error', text: 'Please select a new status.' }); return }
    setBusy(true); setMsg(null)
    try {
      const update = { status: newStatus }
      if (newStatus === 'resolved') update.resolved_at = new Date().toISOString()
      const { error: upErr } = await supabase.from('complaints').update(update).eq('id', selected.id)
      if (upErr) throw new Error(upErr.message)

      await supabase.from('updates').insert({
        complaint_id: selected.id,
        status:       newStatus,
        note:         note.trim() || `Status updated to: ${newStatus}`,
        updated_by:   profile?.email || 'officer',
      })

      if (newStatus === 'resolved' && selected.user_id) {
        const { data: pr } = await supabase.from('profiles').select('points').eq('id', selected.user_id).single()
        if (pr) await supabase.from('profiles').update({ points: (pr.points || 0) + 30 }).eq('id', selected.user_id)
      }

      setComplaints(prev => prev.map(c => c.id === selected.id ? { ...c, status: newStatus } : c))
      setSel(s => s ? { ...s, status: newStatus } : null)
      setMsg({ type: 'success', text: `Status updated to "${newStatus}".` })
      setNote(''); setNewStatus('')
    } catch (err) {
      setMsg({ type: 'error', text: err.message })
    } finally { setBusy(false) }
  }

  const stats = {
    total: complaints.length,
    pend:  complaints.filter(c => ['pending','assigned'].includes(c.status)).length,
    ip:    complaints.filter(c => c.status === 'in_progress').length,
    res:   complaints.filter(c => c.status === 'resolved').length,
  }

  const deptLabel = dept ? dept.charAt(0).toUpperCase() + dept.slice(1) : 'All Departments'

  return (
    <div className="page fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Government Panel</h1>
          <p className="page-sub">{deptLabel} — {profile?.full_name || profile?.email}</p>
        </div>
        <LiveBadge />
      </div>

      <div className="stat-grid" style={{ marginBottom: 22 }}>
        <StatCard value={stats.total} label="Total" />
        <StatCard value={stats.pend}  label="Pending" />
        <StatCard value={stats.ip}    label="In Progress" />
        <StatCard value={stats.res}   label="Resolved" />
      </div>

      <div className="tabs">
        {['all', 'pending', 'in_progress', 'resolved'].map(t => (
          <button key={t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {t.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="gov-split">
        <div className="gov-list">
          {loading ? <Spinner /> : filtered.length === 0 ? (
            <EmptyState icon="📭" title="No issues in this category" />
          ) : (
            filtered.map(c => (
              <div key={c.id} className="admin-row" style={{
                cursor: 'pointer',
                borderColor: selected?.id === c.id ? 'var(--primary)' : 'var(--border)',
                background: selected?.id === c.id ? 'var(--primary-light)' : 'var(--bg-card)',
              }}
                onClick={() => { setSel(c); setNewStatus(''); setNote(''); setMsg(null) }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginBottom: 6, color: 'var(--text)' }}>{c.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <CatTag category={c.category} />
                    <StatusBadge status={c.status} />
                    <TimeAgo ts={c.created_at} />
                    {c.likes > 0 && <span style={{ fontSize: '0.75rem', color: 'var(--success)' }}>👍 {c.likes}</span>}
                  </div>
                  {(c.address || c.latitude) && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: 5 }}>
                      📍 {c.address || `${Number(c.latitude).toFixed(3)}, ${Number(c.longitude).toFixed(3)}`}
                    </div>
                  )}
                </div>
                {c.image_url && (
                  <img src={c.image_url} alt="" style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8, flexShrink: 0, border: '1px solid var(--border)' }}
                    onError={e => { e.target.style.display = 'none' }} />
                )}
              </div>
            ))
          )}
        </div>

        {selected && (
          <div className="gov-detail">
            <div className="card card-p">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <h3 style={{ fontWeight: 700, fontSize: '0.9375rem', flex: 1, paddingRight: 8 }}>{selected.title}</h3>
                <button className="btn btn-ghost btn-icon" onClick={() => setSel(null)} style={{ fontSize: '1.2rem', lineHeight: 1 }}>×</button>
              </div>
              {selected.image_url && (
                <img src={selected.image_url} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 'var(--r-md)', marginBottom: 12, border: '1px solid var(--border)' }}
                  onError={e => { e.target.style.display = 'none' }} />
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                <StatusBadge status={selected.status} />
                <DeptTag dept={selected.department} />
              </div>
              {selected.latitude && (
                <a href={`https://maps.google.com/?q=${selected.latitude},${selected.longitude}`}
                  target="_blank" rel="noreferrer"
                  style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--primary)', marginBottom: 10 }}>
                  📍 Open Location in Maps →
                </a>
              )}
              {selected.description && (
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-2)', lineHeight: 1.6, marginBottom: 12 }}>{selected.description}</p>
              )}
              {msg && <Alert type={msg.type}>{msg.text}</Alert>}
              <div className="form-group">
                <label className="form-label">Update Status</label>
                <select className="form-input" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                  <option value="">Select new status…</option>
                  {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Note (optional)</label>
                <textarea className="form-input" value={note} onChange={e => setNote(e.target.value)}
                  placeholder="Add an update for the citizen…" style={{ minHeight: 60 }} />
              </div>
              <button className="btn btn-primary btn-full" onClick={updateStatus} disabled={busy || !newStatus}>
                {busy ? 'Updating…' : 'Update Status'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
