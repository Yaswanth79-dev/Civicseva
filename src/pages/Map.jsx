import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { CATEGORIES } from '../lib/constants.js'
import { StatCard, StatusBadge, DeptTag, CatTag, TimeAgo, Spinner, EmptyState, LiveBadge } from '../components/UI.jsx'
import ComplaintModal from '../components/ComplaintModal.jsx'

export default function MapPage({ auth }) {
  const [items,    setItems]   = useState([])
  const [catF,     setCatF]    = useState('')
  const [selected, setSel]     = useState(null)
  const [loading,  setLoading] = useState(true)

  useEffect(() => {
    supabase.from('complaints').select('*').order('likes', { ascending: false }).limit(80)
      .then(({ data, error }) => {
        if (error) console.error('map fetch:', error.message)
        setItems(data || [])
        setLoading(false)
      })
      .catch(err => {
        console.error('map fetch error:', err.message)
        setLoading(false)
      })
  }, [])

  const shown = catF ? items.filter(c => c.category === catF) : items
  const byDept = {}
  shown.forEach(c => { byDept[c.department || 'other'] = (byDept[c.department || 'other'] || 0) + 1 })

  return (
    <div className="page fade-in">
      {selected && <ComplaintModal complaint={selected} onClose={() => setSel(null)} auth={auth} />}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 className="page-title">Issue Map</h1>
          <p className="page-sub">All reported civic issues across Secunderabad &amp; GHMC limits</p>
        </div>
        <LiveBadge />
      </div>

      <div className="search-wrap">
        <select className="filter-select" value={catF} onChange={e => setCatF(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8125rem', color: 'var(--text-2)' }}>
          {shown.length} issue{shown.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Map placeholder */}
      <div style={{
        background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)',
        height: 340, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 10, textAlign: 'center', padding: 24, marginBottom: 24, boxShadow: 'var(--shadow-xs)',
      }}>
        <div style={{ fontSize: '2.5rem' }}>🗺</div>
        <div style={{ fontWeight: 700, fontSize: '1.125rem' }}>Interactive Map</div>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-2)', maxWidth: 400, lineHeight: 1.6 }}>
          Full interactive map requires a Mapbox or Google Maps API key.
          All {shown.length} issues are listed below with GPS coordinates.
        </p>
        <a href="https://maps.google.com/maps?q=Secunderabad,Hyderabad" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
          Open Hyderabad on Google Maps →
        </a>
      </div>

      {Object.keys(byDept).length > 0 && (
        <>
          <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>By Department</h2>
          <div className="stat-grid" style={{ marginBottom: 24 }}>
            {Object.entries(byDept).map(([d, n]) => <StatCard key={d} value={n} label={d} />)}
          </div>
        </>
      )}

      <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>
        All Issues {catF ? `— ${catF}` : ''}
      </h2>

      {loading ? <Spinner /> : shown.length === 0 ? (
        <EmptyState icon="📍" title="No issues found" />
      ) : (
        <div className="grid-3">
          {shown.map(c => (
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
                  <DeptTag dept={c.department} />
                </div>
                {c.latitude && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--primary)', marginTop: 7 }}>
                    📍 {Number(c.latitude).toFixed(4)}, {Number(c.longitude).toFixed(4)}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 10, marginTop: 7, fontSize: '0.75rem', color: 'var(--text-3)' }}>
                  <span>👍 {c.likes || 0}</span>
                  <span>👎 {c.dislikes || 0}</span>
                  <TimeAgo ts={c.created_at} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
