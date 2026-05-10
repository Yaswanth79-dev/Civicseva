import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { getBadge } from '../lib/constants.js'
import {
  StatCard, StatusBadge, CatTag, TimeAgo,
  Spinner, EmptyState, PtsBadge, ProgressBar,
} from '../components/UI.jsx'
import ComplaintModal from '../components/ComplaintModal.jsx'

export default function Dashboard({ auth, setPage }) {
  const { user, profile } = auth
  const [complaints, setComplaints] = useState([])
  const [certs,      setCerts]      = useState([])
  const [selected,   setSel]        = useState(null)
  const [tab,        setTab]        = useState('complaints')
  const [loading,    setLoading]    = useState(true)

  useEffect(() => {
    if (!user) return
    setLoading(true)
    Promise.all([
      supabase.from('complaints').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('certifications').select('*').eq('user_id', user.id).order('issued_at', { ascending: false }),
    ]).then(([{ data: c, error: ce }, { data: cr }]) => {
      if (ce) console.error('complaints fetch:', ce.message)
      setComplaints(c || [])
      setCerts(cr || [])
      setLoading(false)
    }).catch(err => {
      console.error('dashboard fetch error:', err.message)
      setLoading(false)
    })

    const ch = supabase.channel('dash-rt')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'complaints', filter: `user_id=eq.${user.id}` },
        p => setComplaints(prev => prev.map(c => c.id === p.new.id ? { ...c, ...p.new } : c))
      ).subscribe()
    return () => supabase.removeChannel(ch)
  }, [user])

  if (!user) return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 60 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔒</div>
        <h2 style={{ fontWeight: 700, fontSize: '1.25rem', marginBottom: 12 }}>Sign in required</h2>
        <button className="btn btn-primary btn-lg" onClick={() => setPage('login')}>Sign In</button>
      </div>
    </div>
  )

  const pts   = profile?.points || 0
  const badge = getBadge(pts)

  const nextLevels = [[50, 'Civic Champion'], [100, 'Issue Resolver'], [200, 'Community Hero']]
  const nextLevel  = nextLevels.find(([min]) => pts < min)
  const prevMin    = (() => { const idx = nextLevels.findIndex(([min]) => pts < min); return idx > 0 ? nextLevels[idx - 1][0] : 0 })()
  const pct        = nextLevel ? Math.round(((pts - prevMin) / (nextLevel[0] - prevMin)) * 100) : 100

  const resolved = complaints.filter(c => c.status === 'resolved').length
  const active   = complaints.filter(c => ['pending','assigned','in_progress'].includes(c.status)).length

  return (
    <div className="page fade-in">
      {selected && <ComplaintModal complaint={selected} onClose={() => setSel(null)} auth={auth} />}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <div>
          <h1 className="page-title">My Dashboard</h1>
          <p className="page-sub">{profile?.full_name || profile?.email}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <PtsBadge points={pts} />
          <span className="badge badge-primary">{badge}</span>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <StatCard value={complaints.length} label="Filed" />
        <StatCard value={resolved}          label="Resolved" />
        <StatCard value={active}            label="Active" />
        <StatCard value={certs.length}      label="Certificates" />
      </div>

      <div className="card card-p-sm" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', marginBottom: 7 }}>
          <span style={{ fontWeight: 600 }}>Level: {badge}</span>
          <span style={{ color: 'var(--text-3)' }}>
            {nextLevel ? `${nextLevel[0] - pts} pts to ${nextLevel[1]}` : '🏆 Max level reached!'}
          </span>
        </div>
        <ProgressBar percent={pct} />
        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: 5 }}>
          {pts} / {nextLevel ? nextLevel[0] : pts} pts
        </div>
      </div>

      <div className="tabs">
        <button className={`tab${tab === 'complaints' ? ' active' : ''}`} onClick={() => setTab('complaints')}>
          Complaints ({complaints.length})
        </button>
        <button className={`tab${tab === 'certs' ? ' active' : ''}`} onClick={() => setTab('certs')}>
          Certificates ({certs.length})
        </button>
      </div>

      {tab === 'complaints' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <button className="btn btn-primary btn-sm" onClick={() => setPage('report')}>+ New Report</button>
          </div>
          {loading ? <Spinner /> : complaints.length === 0 ? (
            <EmptyState icon="📋" title="No complaints yet">
              <button className="btn btn-primary" onClick={() => setPage('report')}>Report an Issue</button>
            </EmptyState>
          ) : (
            <div className="grid-2">
              {complaints.map(c => (
                <div key={c.id} className="complaint-card" onClick={() => setSel(c)}>
                  {c.image_url && (
                    <img src={c.image_url} alt="" className="complaint-card-img"
                      onError={e => { e.target.style.display = 'none' }} />
                  )}
                  <div className="complaint-card-body">
                    <div className="complaint-card-title">{c.title}</div>
                    <div className="complaint-card-desc">{c.description}</div>
                    <div className="complaint-card-meta">
                      <CatTag category={c.category} />
                      <StatusBadge status={c.status} />
                      {c.email_sent && <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>📧</span>}
                    </div>
                    <div style={{ marginTop: 8 }}><TimeAgo ts={c.created_at} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'certs' && (
        certs.length === 0 ? (
          <EmptyState icon="🎖" title="No certificates yet" sub="Keep reporting issues to earn recognition!" />
        ) : (
          <div className="grid-2">
            {certs.map(cert => (
              <div key={cert.id} className="cert-card">
                <div className="cert-title">{cert.certificate_type}</div>
                <div className="cert-body">
                  Issued by: {cert.issued_by || 'GHMC Admin'}<br />
                  {cert.department && <>Department: {cert.department}<br /></>}
                  Date: {new Date(cert.issued_at).toLocaleDateString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  )
}
