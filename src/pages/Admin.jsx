import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { STATUSES, CERT_TYPES, timeAgo } from '../lib/constants.js'
import {
  StatCard, StatusBadge, DeptTag, CatTag, TimeAgo,
  Spinner, EmptyState, Alert, Avatar, PtsBadge,
} from '../components/UI.jsx'

export default function Admin({ auth }) {
  const { profile } = auth
  const [tab,        setTab]        = useState('overview')
  const [complaints, setComplaints] = useState([])
  const [users,      setUsers]      = useState([])
  const [loading,    setLoading]    = useState(true)
  const [msg,        setMsg]        = useState(null)
  const [search,     setSearch]     = useState('')
  const [statusF,    setStatusF]    = useState('')
  const [certModal,  setCertModal]  = useState(null)
  const [certType,   setCertType]   = useState('')

  useEffect(() => {
    if (profile?.role !== 'admin') return
    setLoading(true)
    Promise.all([
      supabase.from('complaints').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    ]).then(([{ data: c, error: ce }, { data: u }]) => {
      if (ce) console.error('admin fetch:', ce.message)
      setComplaints(c || [])
      setUsers(u || [])
      setLoading(false)
    })
  }, [profile])

  if (profile?.role !== 'admin') return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 40 }}>
      <div style={{ textAlign: 'center', padding: '60px 0' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔐</div>
        <h2 style={{ fontWeight: 700, fontSize: '1.25rem', marginBottom: 8 }}>Admin Access Only</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '0.875rem' }}>Login with admin@civicseva.com / admin@79</p>
      </div>
    </div>
  )

  async function deleteComplaint(id) {
    if (!confirm('Delete this complaint? This cannot be undone.')) return
    const { error } = await supabase.from('complaints').delete().eq('id', id)
    if (error) { setMsg({ type: 'error', text: error.message }); return }
    setComplaints(prev => prev.filter(c => c.id !== id))
    setMsg({ type: 'success', text: 'Complaint deleted.' })
  }

  async function assignDept(id, dept) {
    const { error } = await supabase.from('complaints').update({ department: dept, status: 'assigned' }).eq('id', id)
    if (error) { setMsg({ type: 'error', text: error.message }); return }
    setComplaints(prev => prev.map(c => c.id === id ? { ...c, department: dept, status: 'assigned' } : c))
    setMsg({ type: 'success', text: `Assigned to ${dept}.` })
  }

  async function issueCert() {
    if (!certModal || !certType) return
    const comp = complaints.find(c => c.id === certModal)
    if (!comp) return
    const { error: cErr } = await supabase.from('certifications').insert({
      user_id: comp.user_id, complaint_id: comp.id,
      certificate_type: certType, issued_by: 'Admin — GHMC', department: comp.department,
    })
    if (cErr) { setMsg({ type: 'error', text: cErr.message }); return }
    const { data: pr } = await supabase.from('profiles').select('points').eq('id', comp.user_id).single()
    if (pr) await supabase.from('profiles').update({ points: (pr.points || 0) + 50, badge: certType }).eq('id', comp.user_id)
    setCertModal(null); setCertType('')
    setMsg({ type: 'success', text: `Certificate "${certType}" issued with +50 bonus points.` })
  }

  async function awardPoints(uid, pts) {
    const { data: pr } = await supabase.from('profiles').select('points').eq('id', uid).single()
    if (!pr) return
    const { error } = await supabase.from('profiles').update({ points: (pr.points || 0) + pts }).eq('id', uid)
    if (error) { setMsg({ type: 'error', text: error.message }); return }
    setUsers(prev => prev.map(u => u.id === uid ? { ...u, points: (u.points || 0) + pts } : u))
    setMsg({ type: 'success', text: `${pts} points awarded!` })
  }

  const shown = complaints.filter(c =>
    (!search  || c.title?.toLowerCase().includes(search.toLowerCase()) || c.category?.toLowerCase().includes(search.toLowerCase())) &&
    (!statusF || c.status === statusF)
  )

  const stats = {
    total: complaints.length,
    pend:  complaints.filter(c => c.status === 'pending').length,
    res:   complaints.filter(c => c.status === 'resolved').length,
    users: users.length,
  }

  return (
    <div className="page fade-in">
      {certModal && (
        <div className="modal-backdrop" onClick={() => setCertModal(null)}>
          <div className="modal-box" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Issue Certificate</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setCertModal(null)}>×</button>
            </div>
            <div className="form-group">
              <label className="form-label">Certificate Type</label>
              <select className="form-input" value={certType} onChange={e => setCertType(e.target.value)}>
                <option value="">Select type…</option>
                {CERT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <Alert type="info">Issuing a certificate awards the citizen +50 bonus points.</Alert>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-outline btn-sm" onClick={() => setCertModal(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={issueCert} disabled={!certType}>Issue 🎖</button>
            </div>
          </div>
        </div>
      )}

      <div className="page-header">
        <h1 className="page-title">Admin Control Center</h1>
        <p className="page-sub">Full system management — GHMC Civic Seva</p>
      </div>

      {msg && <Alert type={msg.type} onClose={() => setMsg(null)}>{msg.text}</Alert>}

      <div className="stat-grid" style={{ marginBottom: 24 }}>
        <StatCard value={stats.total} label="Total Reports" />
        <StatCard value={stats.pend}  label="Pending" />
        <StatCard value={stats.res}   label="Resolved" />
        <StatCard value={stats.users} label="Users" />
      </div>

      <div className="tabs">
        {['overview', 'complaints', 'users'].map(t => (
          <button key={t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>Department Summary</h2>
          <div className="grid-3" style={{ marginBottom: 28 }}>
            {['roads','water','sanitation','drainage','electricity'].map(d => {
              const dItems = complaints.filter(c => c.department === d)
              const pct    = dItems.length ? Math.round(dItems.filter(c => c.status === 'resolved').length / dItems.length * 100) : 0
              return (
                <div key={d} className="card card-p-sm">
                  <DeptTag dept={d} />
                  <div style={{ fontWeight: 700, fontSize: '1.75rem', margin: '8px 0 2px', color: 'var(--primary)' }}>{dItems.length}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginBottom: 8 }}>{pct}% resolved</div>
                  <div className="progress-track"><div className="progress-fill" style={{ width: pct + '%' }} /></div>
                </div>
              )
            })}
          </div>
          <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 12 }}>Recent Activity</h2>
          {complaints.slice(0, 8).map(c => (
            <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <StatusBadge status={c.status} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.875rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>{timeAgo(c.created_at)}</div>
              </div>
              <DeptTag dept={c.department} />
            </div>
          ))}
        </>
      )}

      {tab === 'complaints' && (
        <>
          <div className="search-wrap">
            <input className="search-input" placeholder="Search complaints…" value={search} onChange={e => setSearch(e.target.value)} />
            <select className="filter-select" value={statusF} onChange={e => setStatusF(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>
          </div>
          {loading ? <Spinner /> : shown.length === 0 ? <EmptyState icon="📋" title="No complaints match this filter." /> : (
            shown.map(c => (
              <div key={c.id} className="admin-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9375rem', marginBottom: 6 }}>{c.title}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <CatTag category={c.category} />
                    <StatusBadge status={c.status} />
                    <DeptTag dept={c.department} />
                    <TimeAgo ts={c.created_at} />
                    {c.likes > 0 && <span style={{ fontSize: '0.75rem', color: 'var(--success)' }}>👍 {c.likes}</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
                  <select className="filter-select" style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                    value={c.department || ''} onChange={e => e.target.value && assignDept(c.id, e.target.value)}>
                    <option value="">Assign…</option>
                    {['roads','water','sanitation','drainage','electricity'].map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <button className="btn btn-success btn-xs" onClick={() => { setCertModal(c.id); setCertType('') }} title="Issue certificate">🎖</button>
                  <button className="btn btn-danger btn-xs" onClick={() => deleteComplaint(c.id)} title="Delete">🗑</button>
                </div>
              </div>
            ))
          )}
        </>
      )}

      {tab === 'users' && (
        loading ? <Spinner /> : (
          <div className="grid-2">
            {users.map(u => (
              <div key={u.id} className="card card-p-sm">
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <Avatar name={u.full_name} email={u.email} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.full_name || u.email}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</div>
                    <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={`badge role-${u.role === 'government' ? 'govt' : u.role}`}>{u.role}</span>
                      <PtsBadge points={u.points} />
                      {u.department && <DeptTag dept={u.department} />}
                    </div>
                  </div>
                  <button className="btn btn-success btn-xs" onClick={() => awardPoints(u.id, 20)} title="Award 20 points" style={{ flexShrink: 0 }}>
                    +20 pts
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  )
}
