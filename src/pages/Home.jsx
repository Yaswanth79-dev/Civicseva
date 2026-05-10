import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { StatCard, CatTag, StatusBadge, TimeAgo, LiveBadge, Spinner } from '../components/UI.jsx'
import ComplaintModal from '../components/ComplaintModal.jsx'

export default function Home({ auth, setPage }) {
  const [items,   setItems]   = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSel]    = useState(null)

  useEffect(() => {
    supabase.from('complaints').select('*').order('created_at', { ascending: false }).limit(6)
      .then(({ data, error }) => {
        if (error) console.error('home fetch:', error.message)
        setItems(data || [])
        setLoading(false)
      })
      .catch(err => {
        console.error('home fetch error:', err.message)
        setLoading(false)
      })
    const ch = supabase.channel('home-rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'complaints' }, p => {
        setItems(prev => [p.new, ...prev].slice(0, 6))
      }).subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  const resolved = items.filter(c => c.status === 'resolved').length
  const active   = items.filter(c => ['pending','assigned','in_progress'].includes(c.status)).length

  return (
    <>
      {selected && <ComplaintModal complaint={selected} onClose={() => setSel(null)} auth={auth} />}

      <div className="hero">
        <h1 className="hero-title">Report Civic Issues,<br /><em>Track Resolution.</em></h1>
        <p className="hero-sub">Civic Seva connects citizens to government departments. Report problems with GPS + photo, get AI validation, and watch them get fixed.</p>
        <div className="hero-actions">
          <button className="btn btn-primary btn-lg" onClick={() => setPage('report')}>📸 Report an Issue</button>
          <button className="btn btn-outline btn-lg" onClick={() => setPage('map')}>🗺 View Map</button>
        </div>
      </div>

      <div className="page" style={{ paddingTop: 0 }}>
        <div className="stat-grid" style={{ marginBottom: 32 }}>
          <StatCard value={items.length} label="Reports Filed" />
          <StatCard value={resolved}     label="Resolved" />
          <StatCard value={active}       label="Active" />
          <StatCard value="5"            label="Departments" />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 700 }}>Recent Issues</h2>
          <LiveBadge />
        </div>

        {loading ? <Spinner /> : items.length === 0 ? (
          <div className="card card-p" style={{ textAlign: 'center', color: 'var(--text-2)', padding: 48 }}>No issues reported yet. Be the first!</div>
        ) : (
          <div className="grid-3">
            {items.map(c => (
              <div key={c.id} className="complaint-card" onClick={() => setSel(c)}>
                {c.image_url && <img src={c.image_url} alt="" className="complaint-card-img" onError={e => { e.target.style.display = 'none' }} />}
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

        <div className="divider" style={{ margin: '36px 0' }} />

        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: 20 }}>How it Works</h2>
        <div className="grid-3">
          {[
            { icon: '📸', title: 'Snap & Report',   desc: 'Take a photo of any civic issue — road damage, water leak, garbage, drainage, or street light.' },
            { icon: '🤖', title: 'AI Validates',    desc: 'Claude AI checks image relevance, authenticity, and quality to prevent spam and fake reports.' },
            { icon: '📧', title: 'Auto-Escalated',  desc: 'Email automatically sent to the responsible government department with location and evidence.' },
            { icon: '📍', title: 'GPS Location',    desc: 'Your device captures precise coordinates so departments can locate the issue instantly.' },
            { icon: '⭐', title: 'Earn Points',     desc: 'Earn points for each valid report filed and resolved. Get certified as a civic contributor.' },
            { icon: '📊', title: 'Track Live',      desc: 'Real-time status updates as the department acknowledges, processes, and resolves the issue.' },
          ].map(f => (
            <div key={f.title} className="card card-p" style={{ transition: 'transform 0.18s ease, box-shadow 0.18s ease' }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)' }}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '' }}>
              <div style={{ fontSize: '1.75rem', marginBottom: 10 }}>{f.icon}</div>
              <div style={{ fontWeight: 700, fontSize: '0.9375rem', marginBottom: 6 }}>{f.title}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-2)', lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
