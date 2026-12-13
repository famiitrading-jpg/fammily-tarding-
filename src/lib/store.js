// Data store + Supabase sync.
// Every entry (product, purchase, van sheet, kiosk day, stock count, …) is one row in public.records.
// The device keeps a full copy (IndexedDB) so the app opens instantly and works offline; changes are
// pushed to Supabase within a second and other devices' changes are pulled every 30 s and on focus.
// Two devices editing at the same time are combined with a 3-way merge (same rules as before):
// new entries are always kept, a delete only wins if the other side did not change that entry,
// and when both changed the same entry the newer edit wins.
import { useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';
import { DB, setDB, normalize, recalcChains, fp, fingerprints, COLLS, num } from './core.js';

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config.js';
const E = import.meta.env;
const URL_ = (E.VITE_SUPABASE_URL || E.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL || '').trim();
const KEY_ = (E.VITE_SUPABASE_PUBLISHABLE_KEY || E.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || E.VITE_SUPABASE_ANON_KEY || E.NEXT_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_PUBLISHABLE_KEY || '').trim();
const testClient = typeof window !== 'undefined' ? window.__famiiTestClient : null;
export const sb = testClient || (URL_ && KEY_ ? createClient(URL_, KEY_, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null);
export const MODE = sb ? 'cloud' : 'local';

/* ---------- tiny observable ---------- */
export const status = { mode: MODE, auth: MODE === 'cloud' ? 'loading' : 'signed-in', user: null, ready: false, sync: 'idle', lastSync: null, pending: false, error: '' };
let ver = 0; const subs = new Set();
export function emit() { ver++; subs.forEach(f => f()); }
export function useStore() { return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => ver); }
let toastFn = () => { };
export function onToast(fn) { toastFn = fn; }

/* ---------- IndexedDB key/value ---------- */
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open('famii-react', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function kv(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('kv', mode); const q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); });
}
const kvGet = k => kv('readonly', s => s.get(k)).catch(() => null);
const kvSet = (k, v) => kv('readwrite', s => s.put(v, k)).catch(e => console.error(e));
const kvDel = k => kv('readwrite', s => s.delete(k)).catch(() => { });

/* ---------- local state ---------- */
const uidKey = () => (status.user ? status.user.id : 'local');
let server = null;      // what Supabase holds (raw, as last seen)
let base = null;        // fingerprints of the last state both sides agreed on
let lastPull = '';      // newest updated_at seen on the server
let saveT = null, syncT = null, pollT = null, syncing = false, again = false;
const clone = o => JSON.parse(JSON.stringify(o));
const emptyRaw = () => { const r = { settings: {} }; COLLS.forEach(k => r[k] = []); return r; };

function persistLocal() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { kvSet('db:' + uidKey(), DB); }, 150);
}
function persistSync() { kvSet('sync:' + uidKey(), { server, base, lastPull }); }

/* ---------- changing data ---------- */
// mutate(DB) changes the data; returns how many later days were updated by the cash chains.
export function commit(mutate) {
  if (mutate) mutate(DB);
  const changed = recalcChains(DB, true);
  DB.updatedAt = Math.max(Date.now(), num(DB.updatedAt) + 1);
  persistLocal(); emit();
  if (MODE === 'cloud') { status.pending = true; clearTimeout(syncT); syncT = setTimeout(syncNow, 600); }
  return changed;
}
export function replaceAll(data) { setDB(normalize(clone(data))); return commit(); }

/* ---------- boot ---------- */
export async function boot() {
  if (MODE === 'local') {
    setDB(normalize((await kvGet('db:local')) || {}));
    status.ready = true; emit(); return;
  }
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') { status.auth = 'recovery'; emit(); return; }
    if (ev === 'SIGNED_OUT') { status.auth = 'signed-out'; status.user = null; status.ready = false; emit(); return; }
    if (session && session.user && (!status.user || status.user.id !== session.user.id) && status.auth !== 'recovery') setTimeout(() => afterSignIn(session.user), 0);
  });
  const { data } = await sb.auth.getSession();
  if (data && data.session) await afterSignIn(data.session.user);
  else if (status.auth === 'loading') { status.auth = 'signed-out'; emit(); }
}
let signingIn = null;
async function afterSignIn(user) {
  if (signingIn) return signingIn;
  signingIn = (async () => {
    status.user = { id: user.id, email: user.email }; status.auth = 'signed-in';
    const local = await kvGet('db:' + user.id), st = await kvGet('sync:' + user.id);
    if (st) { server = st.server; base = st.base; lastPull = st.lastPull || ''; }
    if (local && st) { setDB(normalize(local)); status.ready = true; emit(); syncNow(); }
    else {
      status.ready = false; status.sync = 'syncing'; emit();
      try {
        server = emptyRaw(); lastPull = '';
        applyRows(await pullRows(''));
        base = fingerprints(server);
        setDB(normalize(clone(server)));
        status.ready = true; persistLocal(); persistSync(); emit();
        await syncNow();                                    // pushes one-time tidy-ups (e.g. default locations)
      } catch (e) { failed(e); status.ready = !!DB; if (!DB) setDB(normalize({})); status.ready = true; emit(); }
    }
    startPolling();
  })();
  try { await signingIn; } finally { signingIn = null; }
}
function startPolling() {
  clearInterval(pollT);
  pollT = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 30000);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (MODE === 'cloud' && status.user && document.visibilityState === 'visible') syncNow(); });
if (typeof window !== 'undefined') window.addEventListener('online', () => { if (MODE === 'cloud' && status.user) syncNow(); });

/* ---------- auth ---------- */
export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function sendReset(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  if (error) throw error;
}
export async function setNewPassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw error;
  status.auth = 'signed-in'; emit();
  const { data } = await sb.auth.getSession(); if (data && data.session) await afterSignIn(data.session.user);
}
export async function signOut() {
  if (status.pending || syncing) await syncNow();
  if (status.pending && !confirm('Some changes have not reached the cloud yet (no internet?). Sign out anyway and lose them on this device?')) return;
  const id = uidKey(); clearInterval(pollT);
  await kvDel('db:' + id); await kvDel('sync:' + id);
  await sb.auth.signOut();
  window.location.reload();
}

/* ---------- Supabase rows ---------- */
const PAGE = 1000;
async function pullRows(since) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    let q = sb.from('records').select('coll,id,data,deleted,updated_at').eq('user_id', status.user.id);
    if (since) q = q.gte('updated_at', since);
    const { data, error } = await q.order('updated_at', { ascending: true }).order('coll', { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < PAGE) break;
  }
  return out;
}
// Apply pulled rows to the server copy. Returns how many entries really changed.
function applyRows(rows) {
  let changed = 0;
  const maps = {}; COLLS.forEach(k => { maps[k] = new Map((server[k] || []).map(x => [x.id, x])); });
  rows.forEach(r => {
    if (r.updated_at && r.updated_at > lastPull) lastPull = r.updated_at;
    if (r.coll === 'settings') { if (!r.deleted && fp(r.data || {}) !== fp(server.settings || {})) { server.settings = r.data || {}; changed++; } return; }
    const m = maps[r.coll]; if (!m) return;
    const cur = m.get(r.id);
    if (r.deleted) { if (cur) { m.delete(r.id); changed++; } }
    else if (!cur || fp(cur) !== fp(r.data)) { m.set(r.id, r.data); changed++; }
  });
  COLLS.forEach(k => { server[k] = [...maps[k].values()]; });
  return changed;
}
function rowsToPush(M, R) {
  const rows = [], uid = status.user.id, rf = fingerprints(R);
  if (fp(M.settings || {}) !== rf.settings) rows.push({ user_id: uid, coll: 'settings', id: 'main', data: M.settings, deleted: false });
  COLLS.forEach(k => {
    const ids = new Set();
    (M[k] || []).forEach(x => { ids.add(x.id); if (rf[k][x.id] !== fp(x)) rows.push({ user_id: uid, coll: k, id: x.id, data: x, deleted: false }); });
    Object.keys(rf[k]).forEach(id => { if (!ids.has(id)) rows.push({ user_id: uid, coll: k, id, data: null, deleted: true }); });
  });
  return rows;
}
async function pushRows(rows) {
  let chunk = [], size = 0;
  const flush = async () => {
    if (!chunk.length) return;
    const { error } = await sb.from('records').upsert(chunk, { onConflict: 'user_id,coll,id' });
    if (error) throw error;
    chunk = []; size = 0;
  };
  for (const r of rows) { const n = JSON.stringify(r.data || '').length; if (chunk.length && (size + n > 900000 || chunk.length >= 500)) await flush(); chunk.push(r); size += n; }
  await flush();
}

// 3-way merge of this device (L) with the server (R), compared with the last agreed state (B).
export function mergeData(L, R, B) {
  L = normalize(clone(L)); R = normalize(clone(R)); B = B || {};
  const out = normalize(clone(R));
  const pick = (a, c, bh) => { const ha = fp(a), hc = fp(c); if (ha === hc) return c; const ach = ha !== bh, cch = hc !== bh; return ach && !cch ? a : cch && !ach ? c : (num(a.updatedAt) > num(c.updatedAt) ? a : c); };
  out.settings = pick(L.settings, R.settings, B.settings);
  for (const k of COLLS) {
    const lm = new Map((L[k] || []).map(x => [x.id, x])), rm = new Map((R[k] || []).map(x => [x.id, x])), bm = (B[k]) || {};
    let res = [];
    for (const id of new Set([...lm.keys(), ...rm.keys()])) {
      const a = lm.get(id), c = rm.get(id), bh = bm[id];
      if (a && c) res.push(pick(a, c, bh));
      else if (a) { if (bh === undefined || fp(a) !== bh) res.push(a); }
      else if (bh === undefined || fp(c) !== bh) res.push(c);
    }
    if (k === 'vanDays' || k === 'kiosk' || k === 'stockCounts') {
      const byDate = new Map(); res.forEach(x => { const key = x.date + '|' + (x.locationId || '') + '|' + (x.kind || ''); const o = byDate.get(key); if (!o || num(x.updatedAt) > num(o.updatedAt)) byDate.set(key, x); });
      res = [...byDate.values()];
    }
    out[k] = res;
  }
  out.updatedAt = Math.max(Date.now(), num(R.updatedAt) + 1, num(L.updatedAt) + 1);
  recalcChains(out, true);
  return out;
}
const dataFP = d => { const f = fingerprints(d); return fp(f); };

let retryT = null;
function failed(e) {
  console.error(e);
  status.sync = navigator.onLine === false ? 'offline' : 'error';
  status.error = (e && (e.message || e.error_description)) || String(e);
  emit(); clearTimeout(retryT); retryT = setTimeout(syncNow, 20000);
}
export async function syncNow() {
  if (MODE !== 'cloud' || !status.user || !server) return;
  if (syncing) { again = true; return; }
  syncing = true; clearTimeout(syncT); status.sync = 'syncing'; emit();
  try {
    const since = lastPull ? new Date(Date.parse(lastPull) - 120000).toISOString() : '';
    const remote = applyRows(await pullRows(since));
    const u0 = DB.updatedAt, before = dataFP(DB);
    const M = mergeData(DB, server, base);
    const rows = rowsToPush(M, server);
    if (rows.length) await pushRows(rows);
    const oldBase = base;
    server = clone(M); base = fingerprints(M);
    if (DB.updatedAt !== u0) { setDB(mergeData(DB, M, oldBase)); again = true; }      // edited while syncing
    else if (dataFP(M) !== before) setDB(normalize(clone(M)));
    status.pending = again; status.sync = 'ok'; status.lastSync = new Date(); status.error = '';
    persistLocal(); persistSync(); emit();
    if (remote > 0 && dataFP(DB) !== before) toastFn('Updated with changes from your other device');
  } catch (e) { failed(e); }
  syncing = false;
  if (again) { again = false; syncNow(); }
}
