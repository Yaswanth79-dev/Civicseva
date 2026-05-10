import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

const missingUrl = !import.meta.env.VITE_SUPABASE_URL
const missingKey = !import.meta.env.VITE_SUPABASE_ANON_KEY

if (missingUrl || missingKey) {
  document.getElementById('root').innerHTML = `
    <div style="padding:40px;font-family:sans-serif;color:red">
      <h2>Configuration Error</h2>
      <p>Missing .env variables. Create a <code>.env</code> file with:<br/>
      <code>VITE_SUPABASE_URL=...</code><br/>
      <code>VITE_SUPABASE_ANON_KEY=...</code></p>
    </div>
  `
} else {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  )
}
