# ⚡ Civic Seva — Auth Fixed v2.1

> Report. Track. Resolve. — India's civic issue reporting platform.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start development server  
npm run dev
# Opens at http://localhost:3000
```

> ✅ `.env` is pre-filled and connected to the live Supabase project.  
> ✅ No additional setup needed. Just `npm install && npm run dev`.

---

## 🔐 Demo Login Credentials

| Role              | Email                                   | Password   |
|-------------------|-----------------------------------------|------------|
| **Admin**         | admin@civicseva.com                     | admin@79   |
| Roads Dept        | roads.officer@civicseva.com             | govt@123   |
| Water Dept        | water.officer@civicseva.com             | govt@123   |
| Sanitation Dept   | sanitation.officer@civicseva.com        | govt@123   |
| Electricity Dept  | electricity.officer@civicseva.com       | govt@123   |
| Drainage Dept     | drainage.officer@civicseva.com          | govt@123   |

> New citizens can self-register via **Sign Up** — works immediately, no email confirmation needed.

---

## 🐛 Auth Bug Fixed

### Root Cause: "Database error querying schema"

The `handle_new_user()` trigger function was declared as `SECURITY DEFINER`  
but **had no `SET search_path`**:

```sql
-- BROKEN (before)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
-- ❌ Missing: SET search_path = public
AS $$ ... $$;
```

Supabase's security hardening **rejects SECURITY DEFINER functions without a  
fixed `search_path`**, throwing "Database error querying schema" and rolling  
back the entire `auth.users` INSERT — making signup appear completely broken.

### Fix Applied

```sql
-- FIXED (now)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public   -- ✅ This one line fixes everything
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, points, badge)
  VALUES (NEW.id, NEW.email, ...)
  ON CONFLICT (id) DO UPDATE SET ...;   -- ✅ Safe retries
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE LOG 'handle_new_user error: %', SQLERRM;
  RETURN NEW;   -- ✅ Never breaks signup even if profile fails
END;
$$;
```

### Additional fixes in `src/lib/supabase.js`

```js
export const supabase = createClient(URL, KEY, {
  auth: {
    persistSession:     true,
    autoRefreshToken:   true,
    detectSessionInUrl: false,  // ✅ prevents URL parse errors
    storage:            window.localStorage,
  },
  db: { schema: 'public' },   // ✅ explicit schema declaration
})
```

### Additional fixes in `src/hooks/useAuth.js`

- Friendly error messages for all Supabase auth error codes
- `PGRST116` (profile not found) handled gracefully with auto-create
- Signup auto-retries login after trigger confirmation delay
- Session properly loaded on `SIGNED_IN` and `TOKEN_REFRESHED` events

---

## 📁 Project Structure

```
src/
├── lib/
│   ├── supabase.js       # ✅ Fixed Supabase client config
│   └── constants.js      # DEPT_MAP, categories, helpers
├── hooks/
│   └── useAuth.js        # ✅ Fixed auth: login, signup, logout
├── components/
│   ├── Navbar.jsx
│   ├── ComplaintModal.jsx
│   └── UI.jsx
├── pages/
│   ├── Home.jsx
│   ├── Login.jsx         # ✅ Better error messages + demo fill
│   ├── Report.jsx        # 3-step + AI validation
│   ├── Dashboard.jsx
│   ├── Government.jsx
│   ├── Admin.jsx
│   └── Map.jsx
├── App.jsx               # Root, routing, theme, toast
├── index.css             # Full design system (light + dark)
└── main.jsx
```

---

## 🗄 Supabase Project

- **URL:** https://jghyysuuyvgqkwwrvbux.supabase.co
- **Region:** ap-south-1 (Mumbai)
- **Tables:** profiles, complaints, updates, complaint_votes, certifications, points_log, departments
- **Storage:** complaint-images (public bucket)
- **Realtime:** complaints, updates tables

---

## 🎨 UI

- **Font:** Inter
- **Light theme** (default): white cards, soft borders, blue accent
- **Dark theme**: deep navy bg, elevated cards
- **Toggle:** navbar sun/moon button, persists in `localStorage`

---

## 📦 Build for Production

```bash
npm run build
# Output in dist/ — deploy to Vercel / Netlify / any static host
```

Set these env vars in your host:
```
VITE_SUPABASE_URL=https://jghyysuuyvgqkwwrvbux.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```
