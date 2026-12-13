// Data & Settings: cloud status, sign out, locations, payment modes, company defaults, backup / restore.
import { useRef, useState } from 'react';
import { DB, APP_ID, num, today, locs, locIcon, locRecords } from '../lib/core.js';
import { commit, replaceAll, status, MODE, syncNow, signOut, useStore } from '../lib/store.js';
import { downloadFile } from '../lib/exports.js';
import { Icon, toast, useUI } from '../ui.jsx';
import { locationModal } from './Locations.jsx';

export function backup() { downloadFile(`FAMII-Inventory-Backup-${today()}.json`, JSON.stringify(DB, null, 1), 'application/json'); toast('Backup downloaded'); }

export function StorageCard() {
  useStore();
  const tm = status.lastSync ? status.lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  let head;
  if (MODE === 'local') head = <div className="sc warn"><Icon n="cloud" s={26} /><div><b>Demo mode — saved in this browser only</b><small>Not connected to the cloud database yet: the Supabase publishable key is missing (src/config.js or the Vercel setting VITE_SUPABASE_PUBLISHABLE_KEY). Entries made now stay in this browser only.</small></div></div>;
  else {
    const st = status.sync === 'syncing' || status.pending ? 'Saving…' : status.sync === 'offline' ? 'Offline — will sync automatically' : status.sync === 'error' ? 'Problem reaching the cloud — retrying' : 'Synced' + (tm ? ' at ' + tm : '');
    head = <div className={'sc ' + (status.sync === 'error' || status.sync === 'offline' ? 'err' : 'ok')}><Icon n="cloud" s={26} /><div><b>Cloud database · every device</b><small>{status.user ? status.user.email : ''} · {st}</small></div></div>;
  }
  return <>
    <h3>Data storage</h3>{head}
    <div className="row wrap">{MODE === 'cloud' && <button className="btn primary sm" onClick={() => syncNow()}>Sync now</button>}<button className="btn ghost sm" onClick={backup}><Icon n="download" s={15} /> Download backup</button>{MODE === 'cloud' && <button className="btn ghost sm" onClick={() => signOut()}>Sign out</button>}</div>
    <div className="kv"><span>Products</span><b>{DB.products.length}</b><span>Van customers</span><b>{DB.customers.length}</b><span>Records (purchases · van · kiosk)</span><b>{DB.purchases.length} · {DB.vanSales.length + DB.vanDays.length} · {DB.kiosk.length}</b></div>
  </>;
}

export default function Settings() {
  useUI();
  const fileRef = useRef(null);
  const [f, setF] = useState({ company: DB.settings.company, subtitle: DB.settings.subtitle, currency: DB.settings.currency, vanProfit: String(num(DB.settings.vanProfit)) });
  const set = p => setF(o => ({ ...o, ...p }));
  const bytes = new Blob([JSON.stringify(DB)]).size;
  const saveSettings = () => { commit(d => { Object.assign(d.settings, { company: f.company.trim() || 'FAMII FOOD COMPANY', subtitle: f.subtitle.trim(), currency: f.currency.trim(), vanProfit: num(f.vanProfit), updatedAt: Date.now() }); }); toast('Settings saved'); };
  const modeAdd = () => { const nm = (prompt('Name of the new payment mode (e.g. Apple Pay, Online link):') || '').trim(); if (!nm) return; if ((DB.settings.payModes || []).some(m => m.toLowerCase() === nm.toLowerCase())) return toast('That payment mode already exists', 'err'); commit(d => { d.settings.payModes = [...(d.settings.payModes || []), nm]; d.settings.updatedAt = Date.now(); }); toast(nm + ' added'); };
  const modeDel = i => { const m = DB.settings.payModes[i]; if (DB.settings.payModes.length <= 1) return toast('Keep at least one payment mode', 'err'); if (!confirm('Remove “' + m + '” from the list? Past entries keep it.')) return; commit(d => { d.settings.payModes = d.settings.payModes.filter((_, j) => j !== i); d.settings.updatedAt = Date.now(); }); };
  const restore = async file => {
    try {
      const d = JSON.parse(await file.text());
      if (!d || d.app !== APP_ID) return toast('That file is not a FAMII Inventory backup.', 'err');
      if (!confirm('Replace ALL current data with this backup?\n\nBackup last changed: ' + (d.updatedAt ? new Date(d.updatedAt).toLocaleString('en-GB') : 'unknown'))) return;
      replaceAll(d); toast('Backup restored');
    } catch (e) { toast('Could not read that file.', 'err'); }
  };
  return <>
    <div className="grid2">
      <div className="card" id="storage-card"><StorageCard /></div>
      <div className="card"><h3>Using it on your phone and other computers</h3>
        <ol className="steps">
          <li>Open <b>{location.origin}</b> on the phone or computer.</li>
          <li>Sign in with the same email and password.</li>
          <li><b>iPhone:</b> in Safari tap Share → <b>Add to Home Screen</b>. <b>Android:</b> in Chrome tap ⋮ → <b>Add to Home screen</b>.</li>
          <li>Every device sees the same data. If two devices change things at the same time, both changes are kept.</li>
        </ol>
        <p className="hint">Your data is stored in your private Supabase database. Only your login can read or change it.</p>
      </div>
    </div>
    <div className="card"><div className="card-head"><h3>Locations</h3><div className="row wrap"><button className="btn ghost sm" onClick={() => locationModal(null, 'kiosk')}><Icon n="plus" s={14} /> Add kiosk</button><button className="btn ghost sm" onClick={() => locationModal(null, 'van')}><Icon n="plus" s={14} /> Add van warehouse</button></div></div>
      <div className="table-wrap"><table className="tbl"><thead><tr><th>Name</th><th>Type</th><th className="r">Sales days</th><th className="r">Purchases</th><th className="r">Stock counts</th><th /></tr></thead><tbody>
        {locs().map(l => { const R = locRecords(l.id); return <tr key={l.id}><td><b>{locIcon(l)} {l.name}</b></td><td>{l.type === 'van' ? 'Van warehouse' : 'Kiosk'}</td><td className="r">{l.type === 'kiosk' ? R.days : <span className="zero">–</span>}</td><td className="r">{R.purch}</td><td className="r">{R.counts}</td><td className="r"><button className="btn ghost sm" onClick={() => locationModal(l.id)}><Icon n="edit" s={14} /> Edit</button></td></tr>; })}
      </tbody></table></div>
      <p className="hint">Rename a location any time — past entries follow the new name. Van sales always belong to the van.</p>
    </div>
    <div className="grid-eq">
      <div className="card"><h3>Company &amp; defaults</h3>
        <div className="sub-head">Van payment modes (for Bank Transfer / POS / Cheque lines)</div>
        <div className="mode-chips">{(DB.settings.payModes || []).map((m, i) => <span key={m}>{m}<button type="button" title="Remove" onClick={() => modeDel(i)}>×</button></span>)}<button className="btn ghost sm" onClick={modeAdd}><Icon n="plus" s={14} /> Add mode</button></div>
        <div className="form-grid">
          <label>Company name<input id="s-company" value={f.company} onChange={e => set({ company: e.target.value })} /></label>
          <label>Subtitle<input id="s-sub" value={f.subtitle} onChange={e => set({ subtitle: e.target.value })} /></label>
          <label>Currency<input id="s-cur" value={f.currency} onChange={e => set({ currency: e.target.value })} placeholder="AED" /></label>
          <label>Default van profit %<input id="s-pct" type="number" step="0.01" min="0" value={f.vanProfit} onChange={e => set({ vanProfit: e.target.value })} /></label>
        </div>
        <button className="btn primary" onClick={saveSettings}><Icon n="check" s={16} /> Save settings</button>
      </div>
      <div className="card"><h3>Backup &amp; restore</h3>
        <p className="muted" style={{ marginTop: 0 }}>Download a full copy of all data any time. <b>Restore</b> replaces everything with the backup — use it once to bring your data over from the old Google Drive version.</p>
        <div className="row wrap"><button className="btn mint" onClick={backup}><Icon n="download" s={16} /> Download backup</button><button className="btn ghost" data-act="restore" onClick={() => fileRef.current.click()}><Icon n="upload" s={16} /> Restore from backup</button>
          <input type="file" id="restore-file" ref={fileRef} accept=".json,application/json" hidden onChange={e => { const file = e.target.files[0]; e.target.value = ''; if (file) restore(file); }} /></div>
        <div className="kv"><span>Data size</span><b>{(bytes / 1024).toFixed(1)} KB</b><span>Last change</span><b>{DB.updatedAt ? new Date(DB.updatedAt).toLocaleString('en-GB') : '—'}</b></div>
      </div>
    </div>
  </>;
}
