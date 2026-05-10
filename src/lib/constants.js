export const DEPT_MAP = {
  'Road damage':  { dept: 'roads',       email: 'roads@ghmc.gov.in',       label: 'Roads — GHMC' },
  'Water leak':   { dept: 'water',       email: 'water@hmwsb.gov.in',      label: 'Water — HMWSSB' },
  'Garbage':      { dept: 'sanitation',  email: 'sanitation@ghmc.gov.in',  label: 'Sanitation — GHMC' },
  'Drainage':     { dept: 'drainage',    email: 'drainage@ghmc.gov.in',    label: 'Drainage — GHMC' },
  'Street light': { dept: 'electricity', email: 'electricity@ghmc.gov.in', label: 'Electricity — GHMC' },
}

export const CATEGORIES = Object.keys(DEPT_MAP)

export const STATUSES = ['pending', 'assigned', 'in_progress', 'resolved', 'closed']

export const STATUS_LABELS = {
  pending:     'Pending',
  assigned:    'Assigned',
  in_progress: 'In Progress',
  resolved:    'Resolved',
  closed:      'Closed',
}

export const CERT_TYPES = ['Citizen Contributor', 'Issue Resolver', 'Community Helper']

export const DEMO_CREDS = [
  { label: 'Admin',            email: 'admin@civicseva.com',              password: 'admin@79'  },
  { label: 'Roads Dept',       email: 'roads.officer@civicseva.com',      password: 'govt@123' },
  { label: 'Water Dept',       email: 'water.officer@civicseva.com',      password: 'govt@123' },
  { label: 'Sanitation Dept',  email: 'sanitation.officer@civicseva.com', password: 'govt@123' },
  { label: 'Electricity Dept', email: 'electricity.officer@civicseva.com',password: 'govt@123' },
  { label: 'Drainage Dept',    email: 'drainage.officer@civicseva.com',   password: 'govt@123' },
]

export function getBadge(pts = 0) {
  if (pts >= 200) return 'Community Hero'
  if (pts >= 100) return 'Issue Resolver'
  if (pts >= 50)  return 'Civic Champion'
  return 'Newcomer'
}

export function timeAgo(ts) {
  if (!ts) return ''
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000)
  if (diff < 60)    return `${diff}s ago`
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export function fmtDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
