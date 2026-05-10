import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase.js'
import { StatusBadge, DeptTag, ProgressBar, TimeAgo } from './UI.jsx'
import { timeAgo } from '../lib/constants.js'

const STATUS_PCT = { pending: 8, assigned: 25, in_progress: 55, resolved: 100, closed: 100 }

export default function ComplaintModal({ complaint: c, onClose, auth }) {
  const { user } = auth
  const [updates,  setUpdates]  = useState([])
  const [userVote, setUserVote] = useState(null)
  const [likes,    setLikes]    = useState(Number(c.likes)    || 0)
  const [dislikes, setDislikes] = useState(Number(c.dislikes) || 0)
  const [voteLoading, setVL]    = useState(false)

  useEffect(() => {
    supabase.from('updates').select('*').eq('complaint_id', c.id).order('created_at', { ascending: true })
      .then(({ data }) => setUpdates(data || []))
    if (user) {
      supabase.from('complaint_votes').select('vote_type').eq('complaint_id', c.id).eq('user_id', user.id).maybeSingle()
        .then(({ data }) => setUserVote(data?.vote_type || null))
    }
  }, [c.id, user])

  function handleBackdropClick(e) { if (e.target === e.currentTarget) onClose() }

  async function vote(type) {
    if (!user || voteLoading) return
    setVL(true)
    try {
      const isSame = userVote === type
      let newLk = likes, newDk = dislikes
      if (isSame) { type === 'like' ? newLk-- : newDk-- }
      else {
        if (userVote === 'like') newLk--
        if (userVote === 'dislike') newDk--
        type === 'like' ? newLk++ : newDk++
      }
      newLk = Math.max(0, newLk); newDk = Math.max(0, newDk)

      if (isSame) {
        await supabase.from('complaint_votes').delete().eq('complaint_id', c.id).eq('user_id', user.id)
        setUserVote(null)
      } else {
        await supabase.from('complaint_votes').upsert({ complaint_id: c.id, user_id: user.id, vote_type: type }, { onConflict: 'complaint_id,user_id' })
        setUserVote(type)
      }
      await supabase.from('complaints').update({ likes: newLk, dislikes: newDk }).eq('id', c.id)
      setLikes(newLk); setDislikes(newDk)
    } catch (err) { console.error('vote error:', err) }
    finally { setVL(false) }
  }

  const ep  = c.email_proof_json
  const pct = STATUS_PCT[c.status] || 8

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div className="modal-box slide-up">
        <div className="modal-header">
          <h2 className="modal-title">{c.title}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{ fontSize: '1.25rem', lineHeight: 1 }}>×</button>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          <span className="badge badge-neutral">{c.category}</span>
          <StatusBadge status={c.status} />
          <DeptTag dept={c.department} />
        </div>

        <div style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-3)', marginBottom: 5 }}>
            <span>Resolution progress</span><span>{pct}%</span>
          </div>
          <ProgressBar percent={pct} />
        </div>

        {c.image_url && (
          <img src={c.image_url} alt="Complaint" style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 'var(--r-md)', marginBottom: 14, border: '1px solid var(--border)' }}
            onError={e => { e.target.style.display = 'none' }} />
        )}

        <p style={{ fontSize: '0.875rem', color: 'var(--text-2)', lineHeight: 1.65, marginBottom: 14 }}>
          {c.description || 'No description provided.'}
        </p>

        {c.latitude && (
          <div style={{ marginBottom: 14 }}>
            <a href={`https://maps.google.com/?q=${c.latitude},${c.longitude}`} target="_blank" rel="noreferrer" style={{ fontSize: '0.8125rem', color: 'var(--primary)' }}>
              📍 {Number(c.latitude).toFixed(4)}, {Number(c.longitude).toFixed(4)} — Open in Maps →
            </a>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
          <button className={`vote-btn${userVote === 'like' ? ' liked' : ''}`} onClick={() => vote('like')} disabled={!user || voteLoading}>👍 {likes}</button>
          <button className={`vote-btn${userVote === 'dislike' ? ' disliked' : ''}`} onClick={() => vote('dislike')} disabled={!user || voteLoading}>👎 {dislikes}</button>
          {!user && <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Sign in to vote</span>}
        </div>

        {(ep || c.email_sent) && (
          <div className="proof-box">
            <div className="proof-label">📧 Email Escalation Proof</div>
            <div className="proof-row"><span className="proof-key">Sent to:</span><span style={{ color: 'var(--primary)', fontSize: '0.8125rem' }}>{ep?.recipient || c.email_recipient}</span></div>
            <div className="proof-row"><span className="proof-key">Time:</span><span>{ep?.timestamp ? new Date(ep.timestamp).toLocaleString('en-IN') : new Date(c.created_at).toLocaleString('en-IN')}</span></div>
            <div className="proof-row"><span className="proof-key">Ref ID:</span><span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{ep?.message_id || c.email_message_id}</span></div>
            <div className="proof-row"><span className="proof-key">Status:</span><span style={{ color: 'var(--success)' }}>✓ Delivered</span></div>
            {ep?.map_link && <div className="proof-row"><span className="proof-key">Map:</span><a href={ep.map_link} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontSize: '0.8125rem' }}>View Location →</a></div>}
          </div>
        )}

        {updates.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text-2)', marginBottom: 10 }}>Status Timeline</div>
            {updates.map(u => (
              <div key={u.id} className="timeline-item">
                <div className="timeline-dot" />
                <div>
                  <div className="timeline-note"><StatusBadge status={u.status} /> &nbsp;{u.note}</div>
                  <div className="timeline-meta">{timeAgo(u.created_at)} · {u.updated_by || 'system'}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', marginTop: 14 }}>
          Filed: {new Date(c.created_at).toLocaleString('en-IN')}
        </div>
      </div>
    </div>
  )
}
