# FAMII FOOD COMPANY · Inventory — cloud setup (GitHub + Vercel + Supabase)

The app is a React (Vite) web app. Your data lives in **Supabase** (database + your login),
the code lives in **GitHub**, and **Vercel** publishes it at a web address you can open on any
laptop or phone. You do steps 1–4 once.

Your Supabase project: `sivsmzlaxzmviaoeuhro`.

---

## 1 · Supabase — create the database table and your login

1. Open <https://supabase.com/dashboard/project/sivsmzlaxzmviaoeuhro>.
2. **SQL Editor → New query**. Paste everything from `supabase/migrations/0001_famii_init.sql`
   and click **Run**. You should see "Success. No rows returned".
3. **Authentication → Users → Add user → Create new user**. Type your email and a strong password,
   tick **Auto Confirm User**, then click **Create user**. This is the login for the app.
4. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up",
   then click **Save**. Now nobody else can create an account.
5. **Project Settings → API Keys**: copy the **Publishable key** (it starts with `sb_publishable_`).
   The project URL is `https://sivsmzlaxzmviaoeuhro.supabase.co`.
   Never use the *secret* key in the app.

## 2 · GitHub — put the code in a private repository

1. On <https://github.com/new>, create a **Private** repository named `famii-inventory`.
   Leave it empty (no README).
2. Upload the code in one of two ways:
   - Click **uploading an existing file** and drag in everything inside this folder
     (not `node_modules`), then click **Commit changes**.
   - Or connect GitHub to Claude (claude.ai → Settings → Connectors → GitHub) and ask Claude to push it.

## 3 · Vercel — publish it

1. On <https://vercel.com/new>, click **Import** next to `famii-inventory`. If it isn't listed,
   click "Adjust GitHub App Permissions" and allow that repository.
2. Leave the framework as **Vite**. Open **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = `https://sivsmzlaxzmviaoeuhro.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your publishable key from step 1.5
3. Click **Deploy**. After about a minute you get your address, e.g. `https://famii-inventory.vercel.app`.
4. Back in Supabase, go to **Authentication → URL Configuration**:
   - Set **Site URL** to your Vercel address.
   - Add it under **Redirect URLs** too.

   "Forgot password" emails need this to open the app.

From now on, every change pushed to GitHub goes live by itself within about a minute.

## 4 · Move your data across (one time)

1. Open your Vercel address and sign in with the email and password from step 1.3.
2. Go to **Data & Settings → Restore from backup** and choose the backup file on your Desktop:
   `FAMII Inventory/Backups/FAMII-Inventory-Data_2026-12-13_1553.json`.

   If you entered more data in the old Google version after 13 Dec, first download a fresh
   backup there (Data & Settings → Download backup) and restore that one instead.
3. Check the Home page figures. From now on, use only the new app.

## Phone

Open the Vercel address on the phone and sign in once.
- **iPhone (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** ⋮ → **Add to Home screen**.

---

## How it is built (for a developer)

- `src/lib/core.js` — all calculations (cash chains, P&L, stock, reports). They come unchanged from the
  previous tested app.
- `src/lib/store.js` — data store and Supabase sync:
  - Each entry is one row in `public.records`.
  - The device keeps a full copy in IndexedDB, so the app works offline.
  - Changes are pushed about 0.6 s after saving. Other devices' changes are pulled every 30 s and when
    the app comes back to the screen.
  - Edits made on two devices at the same time are combined with a 3-way merge.
- `supabase/migrations/0001_famii_init.sql`:
  - The table, with row-level security (only the owner's rows), explicit grants and server-set times.
  - A `records_history` table that keeps every earlier version of every entry, so mistakes can be recovered.
- Run it on your own computer: `npm install`, then copy `.env.example` to `.env` and fill it in, then `npm run dev`.
- Without a `.env`, the app runs in **demo mode** (data stays in that browser only).
