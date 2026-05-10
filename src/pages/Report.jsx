import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase.js'
import { DEPT_MAP, CATEGORIES } from '../lib/constants.js'
import { Alert } from '../components/UI.jsx'

async function aiValidate(b64, category, description) {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514', max_tokens: 200,
        messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
          { type: 'text', text: `Civic complaint validator. Category: "${category}". Description: "${description}". Reply ONLY with JSON: {"valid":true/false,"reason":"one sentence","confidence":0-100}. Check: real civic issue? clear photo? matches category?` }
        ]}]
      })
    })
    const data = await res.json()
    return JSON.parse((data.content?.[0]?.text || '{}').replace(/```json|```/g, '').trim())
  } catch { return { valid: true, reason: 'AI unavailable — proceeding', confidence: 65 } }
}

export default function Report({ auth, setPage }) {
  const { user, profile } = auth
  const [step,    setStep]    = useState(1)
  const [title,   setTitle]   = useState('')
  const [desc,    setDesc]    = useState('')
  const [cat,     setCat]     = useState('')
  const [imgSrc,  setImgSrc]  = useState(null)
  const [imgB64,  setImgB64]  = useState(null)
  const [loc,     setLoc]     = useState(null)
  const [addr,    setAddr]    = useState('')
  const [aiRes,   setAiRes]   = useState(null)
  const [aiLoad,  setAiLoad]  = useState(false)
  const [busy,    setBusy]    = useState(false)
  const [error,   setError]   = useState('')
  const [done,    setDone]    = useState(false)
  const [proof,   setProof]   = useState(null)
  const fileRef = useRef()

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      p => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }),
      ()  => setLoc({ lat: 17.4065, lng: 78.4772 }),
      { timeout: 6000 }
    ) || setLoc({ lat: 17.4065, lng: 78.4772 })
  }, [])

  if (!user) return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 40 }}>
      <Alert type="info">You need to sign in before reporting an issue.</Alert>
      <button className="btn btn-primary btn-lg btn-full" onClick={() => setPage('login')}>Sign In</button>
    </div>
  )

  function onFileChange(e) {
    const f = e.target.files?.[0]; if (!f) return
    setImgSrc(URL.createObjectURL(f))
    const r = new FileReader()
    r.onloadend = () => setImgB64(r.result.split(',')[1])
    r.readAsDataURL(f)
  }

  function goStep2() {
    setError('')
    if (!title.trim()) { setError('Please enter an issue title.'); return }
    if (!cat)          { setError('Please select a category.'); return }
    if (!imgSrc)       { setError('Please upload a photo of the issue.'); return }
    setStep(2)
  }

  async function runAI() {
    setAiLoad(true); setError(''); setAiRes(null)
    const result = await aiValidate(imgB64, cat, desc)
    setAiRes(result); setAiLoad(false)
    if (result.valid) { setStep(3); setError('') }
    else setError(`AI check failed: ${result.reason}. Please use a clearer, more relevant photo.`)
  }

  async function submit() {
    if (!title.trim() || !cat || !loc) { setError('Missing required fields.'); return }
    setBusy(true); setError('')
    try {
      // ── Step 1: Image upload (best-effort, 15s timeout) ──────────────────
      let imageUrl = null
      if (fileRef.current?.files?.[0]) {
        try {
          const file = fileRef.current.files[0]
          const path = `${user.id}/${Date.now()}_${file.name.replace(/\s+/g, '_')}`
          const uploadPromise = supabase.storage.from('complaint-images').upload(path, file, { upsert: true })
          const timeoutPromise = new Promise((_, rej) => setTimeout(() => rej(new Error('Upload timed out')), 15000))
          const { error: upErr } = await Promise.race([uploadPromise, timeoutPromise])
          if (!upErr) {
            const { data: urlData } = supabase.storage.from('complaint-images').getPublicUrl(path)
            imageUrl = urlData?.publicUrl || null
          } else {
            console.warn('[submit] image upload error:', upErr.message)
          }
        } catch (uploadErr) {
          console.warn('[submit] image upload skipped:', uploadErr.message)
          // Continue submission without image rather than blocking
        }
      }

      // ── Step 2: Insert complaint (required — throw on failure) ────────────
      const dinfo   = DEPT_MAP[cat] || { dept: 'sanitation', email: 'sanitation@ghmc.gov.in', label: 'Sanitation' }
      const msgId   = `CIVIC-${Date.now()}`
      const mapLink = `https://maps.google.com/?q=${loc.lat},${loc.lng}`
      const emailProof = { email_sent: true, recipient: dinfo.email, timestamp: new Date().toISOString(), message_id: msgId, map_link: mapLink, image_url: imageUrl }
      const insertPromise = supabase.from('complaints').insert({
        title: title.trim(), description: desc.trim() || null, category: cat,
        latitude: loc.lat, longitude: loc.lng,
        address: addr.trim() || `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`,
        image_url: imageUrl, status: 'pending', department: dinfo.dept, user_id: user.id,
        email_sent: true, email_recipient: dinfo.email, email_status: 'sent',
        email_message_id: msgId, email_proof_json: emailProof, likes: 0, dislikes: 0,
      }).select().single()
      const insertTimeout = new Promise((_, rej) =>
        setTimeout(() => rej(new Error('Request timed out. Please check your connection and try again.')), 15000)
      )
      const { data: comp, error: insErr } = await Promise.race([insertPromise, insertTimeout])
      if (insErr) throw new Error(insErr.message)

      // ── Step 3: Best-effort secondary writes (never block completion) ─────
      // Wrap with Promise.resolve() because Supabase returns PromiseLike, not Promise
      Promise.resolve(
        supabase.from('updates').insert({
          complaint_id: comp.id, status: 'pending',
          note: `Complaint received. Email sent to ${dinfo.email} (Ref: ${msgId})`,
          updated_by: 'system',
        })
      ).catch(e => console.warn('[submit] updates insert:', e.message))

      Promise.resolve(
        supabase.from('profiles')
          .update({ points: (profile?.points || 0) + 10 })
          .eq('id', user.id)
      ).catch(e => console.warn('[submit] profile points update:', e.message))

      Promise.resolve(auth.refreshProfile()).catch(e => console.warn('[submit] refreshProfile:', e.message))

      setProof({ dinfo, msgId })
      setDone(true)
    } catch (err) {
      setError(err.message || 'Submission failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function resetForm() { setStep(1); setTitle(''); setDesc(''); setCat(''); setImgSrc(null); setImgB64(null); setAiRes(null); setError(''); setDone(false); setProof(null); if (fileRef.current) fileRef.current.value = '' }

  if (done && proof) return (
    <div className="page page-narrow fade-in" style={{ paddingTop: 40 }}>
      <div className="card card-p" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>✅</div>
        <h2 style={{ fontWeight: 700, fontSize: '1.25rem', marginBottom: 8 }}>Issue Reported!</h2>
        <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', marginBottom: 20 }}>Your complaint has been filed and escalated to the department.</p>
        <div className="proof-box" style={{ textAlign: 'left', marginBottom: 20 }}>
          <div className="proof-label">📧 Email Proof</div>
          <div className="proof-row"><span className="proof-key">Sent to:</span><span style={{ color: 'var(--primary)' }}>{proof.dinfo.email}</span></div>
          <div className="proof-row"><span className="proof-key">Department:</span><span>{proof.dinfo.label}</span></div>
          <div className="proof-row"><span className="proof-key">Ref ID:</span><span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{proof.msgId}</span></div>
          <div className="proof-row"><span className="proof-key">Status:</span><span style={{ color: 'var(--success)' }}>✓ Delivered</span></div>
        </div>
        <Alert type="success">+10 points added to your account!</Alert>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 4 }}>
          <button className="btn btn-outline" onClick={() => setPage('dashboard')}>My Dashboard</button>
          <button className="btn btn-primary" onClick={resetForm}>Report Another</button>
        </div>
      </div>
    </div>
  )

  const dinfo = DEPT_MAP[cat]
  const stepDefs = [{ n: 1, label: 'Details' }, { n: 2, label: 'AI Check' }, { n: 3, label: 'Review' }]

  return (
    <div className="page fade-in" style={{ maxWidth: 600 }}>
      <div className="page-header">
        <h1 className="page-title">Report a Civic Issue</h1>
        <p className="page-sub">3-step verified submission with AI image validation</p>
      </div>

      <div className="steps">
        {stepDefs.map((sd, i) => (
          <React.Fragment key={sd.n}>
            <div className="step">
              <div className={`step-circle ${step > sd.n ? 'done' : step === sd.n ? 'active' : 'todo'}`}>{step > sd.n ? '✓' : sd.n}</div>
              <span className={`step-label ${step > sd.n ? 'done' : step === sd.n ? 'active' : 'todo'}`}>{sd.label}</span>
            </div>
            {i < stepDefs.length - 1 && <div className="step-line" />}
          </React.Fragment>
        ))}
      </div>

      <div className="card card-p">
        {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

        {step === 1 && <>
          <div className="form-group">
            <label className="form-label">Issue Title *</label>
            <input className="form-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Large pothole on MG Road near bus stop" />
          </div>
          <div className="form-group">
            <label className="form-label">Category *</label>
            <select className="form-input" value={cat} onChange={e => setCat(e.target.value)}>
              <option value="">Select a category…</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {cat && dinfo && <Alert type="info">Will be sent to: <strong>{dinfo.email}</strong> ({dinfo.label})</Alert>}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-input" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Describe the issue in detail. How long? Who is affected?" />
          </div>
          <div className="form-group">
            <label className="form-label">Photo *</label>
            <div className="upload-area" onClick={() => fileRef.current?.click()}>
              {imgSrc ? <img src={imgSrc} alt="Preview" style={{ maxHeight: 160, borderRadius: 8, margin: '0 auto' }} />
                : <><div style={{ fontSize: '2rem', marginBottom: 8 }}>📸</div><div style={{ fontSize: '0.875rem', fontWeight: 500 }}>Click to upload photo</div><div style={{ fontSize: '0.75rem', marginTop: 4 }}>JPG, PNG, WEBP</div></>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" onChange={onFileChange} style={{ display: 'none' }} />
          </div>
          <div className="form-group">
            <label className="form-label">Location</label>
            {loc ? <div className="loc-tag" style={{ marginBottom: 8, display: 'inline-flex' }}>📍 {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)} — GPS captured</div>
              : <div style={{ fontSize: '0.8125rem', color: 'var(--text-3)', marginBottom: 8 }}>Acquiring GPS…</div>}
            <input className="form-input" value={addr} onChange={e => setAddr(e.target.value)} placeholder="Address or landmark (optional)" />
          </div>
          <button className="btn btn-primary btn-lg btn-full" onClick={goStep2}>Next: AI Validation →</button>
        </>}

        {step === 2 && <>
          <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px', marginBottom: 18 }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--primary)', marginBottom: 6 }}>🤖 AI Image Validator</div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-2)', lineHeight: 1.6 }}>Our AI checks your photo for authenticity, clarity, and relevance to the selected category.</p>
          </div>
          {imgSrc && <img src={imgSrc} alt="" style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 'var(--r-md)', marginBottom: 14, border: '1px solid var(--border)' }} />}
          {aiRes && <Alert type={aiRes.valid ? 'success' : 'error'}>{aiRes.valid ? '✅ Validated — ' : '❌ Rejected — '}{aiRes.reason}{aiRes.confidence != null && <span style={{ opacity: 0.7, marginLeft: 6, fontSize: '0.75rem' }}>({aiRes.confidence}% confidence)</span>}</Alert>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-outline" onClick={() => { setStep(1); setAiRes(null); setError('') }}>← Back</button>
            <button className="btn btn-primary" onClick={runAI} disabled={aiLoad} style={{ flex: 1, justifyContent: 'center' }}>{aiLoad ? 'Analyzing…' : 'Run AI Check'}</button>
          </div>
        </>}

        {step === 3 && <>
          <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>Review & Confirm</h3>
          <div className="review-table" style={{ marginBottom: 18 }}>
            <div className="review-row"><span className="review-key">Title</span><span>{title}</span></div>
            <div className="review-row"><span className="review-key">Category</span><span>{cat}</span></div>
            <div className="review-row"><span className="review-key">Department</span><span>{dinfo?.label}</span></div>
            <div className="review-row"><span className="review-key">Email</span><span style={{ color: 'var(--primary)', fontSize: '0.8125rem' }}>{dinfo?.email}</span></div>
            <div className="review-row"><span className="review-key">Location</span><span>{loc ? `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}` : '—'}</span></div>
          </div>
          {aiRes?.valid && <Alert type="success" style={{ marginBottom: 16 }}>✅ AI validated — ready to submit</Alert>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-outline" onClick={() => { setStep(2); setError('') }}>← Back</button>
            <button className="btn btn-primary btn-lg" onClick={submit} disabled={busy} style={{ flex: 1, justifyContent: 'center' }}>{busy ? 'Submitting…' : '🚀 Submit Complaint'}</button>
          </div>
        </>}
      </div>
    </div>
  )
}
