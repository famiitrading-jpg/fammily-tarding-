// App frame: login gate, sidebar menu, top bar with sync status, pages, pop-ups and messages.
import { useEffect, useState } from 'react';
import { DB, S, nice, today, hexA } from './lib/core.js';
import { status, MODE, useStore, syncNow, signIn, sendReset, setNewPassword, onToast } from './lib/store.js';
import { Icon, ModalHost, Toasts, toast, setUI, closeModal } from './ui.jsx';
import { NAV, TITLES } from './nav.js';
import Home from './pages/Home.jsx';
import Purchases from './pages/Purchases.jsx';
import Van from './pages/Van.jsx';
import Kiosk from './pages/Kiosk.jsx';
import Stock from './pages/Stock.jsx';
import Reports from './pages/Reports.jsx';
import Products from './pages/Products.jsx';
import Prices from './pages/Prices.jsx';
import Customers from './pages/Customers.jsx';
import Settings from './pages/Settings.jsx';

const PAGES = { home: Home, purchases: Purchases, van: Van, kiosk: Kiosk, stock: Stock, reports: Reports, products: Products, prices: Prices, customers: Customers, settings: Settings };
onToast(m => toast(m));

// Pages with unsaved typing can block leaving (e.g. stock counts).
let leaveGuard = null;
export function setLeaveGuard(fn) { leaveGuard = fn; }
export function okToLeave() { return !leaveGuard || leaveGuard(); }
export function nav(p) {
  if (!PAGES[p] || !okToLeave()) return;
  leaveGuard = null; closeModal(); setUI({ page: p }); window.scrollTo(0, 0);
  try { history.replaceState(null, '', '#' + p); } catch (e) { }
}

const BrandMark = () => <div className="brand-mark"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M7 11.5l5 10.5 5-10.5z" fill="#ffe7c2" /><path d="M8.6 13.5l5.6 4.2M10.2 12.2l5.2 3.9M15.4 13.5l-5.6 4.2M13.8 12.2l-5.2 3.9" stroke="#e7a95a" strokeWidth=".8" /><circle cx="8.6" cy="10" r="3.4" fill="#d6fff3" /><circle cx="15.4" cy="10" r="3.4" fill="#fff3d6" /><circle cx="12" cy="7.2" r="4.3" fill="#fff" /><circle cx="12.4" cy="2.9" r="1.5" fill="#ffd1e0" /></svg></div>;

export function syncText() {
  const tm = status.lastSync ? ' ' + status.lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  if (MODE === 'local') return ['warn', 'Demo mode · this browser only'];
  if (status.sync === 'offline') return ['err', 'Offline · will sync later'];
  if (status.sync === 'error') return ['err', 'Cloud sync problem · retrying'];
  if (status.sync === 'syncing' || status.pending) return ['warn', 'Saving to cloud…'];
  return ['ok', 'Cloud · synced' + tm];
}

export default function App() {
  useStore();
  useEffect(() => {
    const h = location.hash.slice(1); if (PAGES[h]) setUI({ page: h });
    const warn = e => { if (status.pending) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  if (MODE === 'cloud' && status.auth !== 'signed-in') return <><Login /><Toasts /></>;
  if (!status.ready || !DB) return <div className="boot"><BrandMark /><p>Loading your data…</p></div>;
  const Page = PAGES[S.page] || Home;
  const [t, sub] = TITLES[S.page] || TITLES.home;
  const [cls, txt] = syncText();
  document.title = DB.settings.company + ' · ' + t;
  return <>
    <div className="app">
      <aside className="side">
        <div className="brand"><BrandMark /><div><b id="brand-name">{DB.settings.company}</b><small id="brand-sub">{DB.settings.subtitle}</small></div></div>
        <nav className="nav" id="nav">{NAV.map(n => <a key={n.id} href={'#' + n.id} data-page={n.id} className={S.page === n.id ? 'active' : ''} style={S.page === n.id ? { boxShadow: `inset 3px 0 0 ${n.c}` } : undefined}
          onClick={e => { e.preventDefault(); nav(n.id); }}><span className="ni" style={{ background: hexA(n.c, S.page === n.id ? .28 : .16), color: n.c }}><Icon n={n.icon} s={18} /></span>{n.label}</a>)}</nav>
        <div className="side-foot" id="side-foot"><b>{nice(today())}</b><br />{MODE === 'cloud' ? '☁️ ' + (status.user ? status.user.email : '') : '💻 Demo · this browser only'}</div>
      </aside>
      <main>
        <header className="topbar">
          <div><h2 id="page-title">{t}</h2><div className="crumb" id="page-sub">{sub}</div></div>
          <div className="spacer" />
          <button className={'pill ' + cls} id="status" title={status.error || 'Data storage status'} onClick={() => MODE === 'cloud' ? syncNow() : nav('settings')}><span className="dot" />{txt}</button>
        </header>
        <div id="banner">{MODE === 'cloud' && (status.sync === 'error' || status.sync === 'offline') &&
          <div className="banner err"><Icon n="cloud" s={20} /><span>{status.sync === 'offline' ? 'No internet right now. Your entries are kept on this device and will be saved to the cloud automatically.' : 'Could not reach the cloud database: ' + status.error + '. Your entries are kept on this device; retrying automatically.'}</span><div className="bb"><button className="btn primary sm" onClick={syncNow}>Try now</button></div></div>}</div>
        <section id="view"><Page key={S.page} /></section>
      </main>
    </div>
    <ModalHost /><Toasts />
  </>;
}

function Login() {
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [mode, setMode] = useState('in'), [msg, setMsg] = useState('');
  useStore();
  const recovery = status.auth === 'recovery';
  if (status.auth === 'loading') return <div className="boot"><BrandMark /><p>Opening…</p></div>;
  const go = async e => {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    try {
      if (recovery) { if (pw.length < 8) throw new Error('Use at least 8 characters'); await setNewPassword(pw); toast('Password changed'); }
      else if (mode === 'reset') { await sendReset(email.trim()); setMsg('If that email has an account, a reset link is on its way. Open it on this device.'); }
      else await signIn(email.trim(), pw);
    } catch (e2) { setErr(e2.message === 'Invalid login credentials' ? 'Wrong email or password' : (e2.message || String(e2))); }
    setBusy(false);
  };
  return <div className="login-wrap">
    <form className="login-card" onSubmit={go}>
      <div className="login-brand"><BrandMark /><div><b>FAMII FOOD COMPANY</b><small>Inventory</small></div></div>
      <h2>{recovery ? 'Choose a new password' : mode === 'reset' ? 'Reset your password' : 'Sign in'}</h2>
      {!recovery && <label>Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></label>}
      {mode !== 'reset' && <label>{recovery ? 'New password' : 'Password'}<input type="password" autoComplete={recovery ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} required /></label>}
      {err && <div className="login-err">{err}</div>}
      {msg && <div className="note">{msg}</div>}
      <button className="btn primary full" disabled={busy}>{busy ? 'Please wait…' : recovery ? 'Save new password' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
      {!recovery && <a href="#" className="lnk small" onClick={e => { e.preventDefault(); setMode(mode === 'reset' ? 'in' : 'reset'); setErr(''); setMsg(''); }}>{mode === 'reset' ? '← Back to sign in' : 'Forgot password?'}</a>}
      <p className="muted small">Private company system · your data is stored securely in the cloud.</p>
    </form>
  </div>;
}
