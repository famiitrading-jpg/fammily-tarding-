// Kiosk sales: one day sheet per kiosk (cash, card, expenses, deposit, counted cash) + all-kiosks view.
import { useState } from 'react';
import { DB, S, uid, nice, short, sum, r2, num, fmtN, hasVal, kioskLocs, locById, locName, kioskFinal, kioskClosing, prodAt } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Stat, Empty, Cell, money, DateNav, toast, setUI, useUI, MoneyField, countState } from '../ui.jsx';
import LineEditor, { prepLines, linesOut, linesTotals } from '../LineEditor.jsx';
import { MonthGroups } from './Van.jsx';
import { locationModal } from './Locations.jsx';

const cascade = n => n ? ` · ${n} later day${n === 1 ? '' : 's'} updated` : '';
function KioskTabs({ cur }) {
  const K = kioskLocs();
  return <div className="loc-tabs">{K.map(l => <button key={l.id} className={'loc ' + (cur === l.id ? 'on' : '')} data-id={l.id} onClick={() => setUI({ kioskLoc: l.id })}>🏪 {l.name}</button>)}
    {K.length > 1 && <button className={'loc ' + (cur === 'all' ? 'on' : '')} data-id="all" onClick={() => setUI({ kioskLoc: 'all' })}>📊 All kiosks</button>}
    <button className="loc add" data-act="loc-new" onClick={() => locationModal(null, 'kiosk')}><Icon n="plus" s={14} /> Add kiosk</button></div>;
}
export default function Kiosk() {
  useUI();
  const K = kioskLocs();
  if (!K.length) return <><div className="toolbar"><DateNav k="kioskDate" /></div><KioskTabs cur="" /><div className="card"><Empty t="No kiosks yet" s="Click “Add kiosk” to create your first kiosk." e="🏪" /></div></>;
  if (!S.kioskLoc || (S.kioskLoc !== 'all' && !K.some(l => l.id === S.kioskLoc))) S.kioskLoc = K[0].id;
  if (S.kioskLoc === 'all' && K.length < 2) S.kioskLoc = K[0].id;
  if (S.kioskLoc === 'all') return <KioskAll />;
  const loc = locById(S.kioskLoc), d = S.kioskDate, k = DB.kiosk.find(x => x.date === d && x.locationId === loc.id);
  const recent = DB.kiosk.filter(x => x.locationId === loc.id).sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <div className="toolbar"><DateNav k="kioskDate" /><span className={'badge ' + (k ? 'ok' : 'pending')}>{k ? 'Saved' : 'Not entered yet'}</span></div>
    <KioskTabs cur={loc.id} />
    <div className="grid2">
      <KioskSheet key={loc.id + '|' + d + '|' + (k ? k.id : 'new')} loc={loc} d={d} k={k} />
      <div className="card recent"><h3>All days · {loc.name} <span className="muted small">({recent.length})</span></h3>
        {recent.length ? <MonthGroups list={recent} row={x => { const fin = kioskFinal(x), cd = hasVal(x.counted) ? num(x.counted) - fin : 0; return <a key={x.date} data-date={x.date} className={x.date === d ? 'on' : ''} onClick={() => setUI({ kioskDate: x.date })}><span><b>{nice(x.date)}</b><small>Cash {fmtN(x.cash)} · Card {fmtN(x.card)}{Math.abs(cd) >= 0.005 && <> · <b style={{ color: '#dc2626' }}>⚠ {cd < 0 ? 'Short ' : 'Excess '}{fmtN(Math.abs(cd))}</b></>}</small></span><b>{fmtN(fin)}</b></a>; }} />
          : <Empty t="No days saved yet" s="Saved days will appear here." e="🏪" />}
      </div>
    </div>
  </>;
}
function KioskSheet({ loc, d, k }) {
  const mine = DB.kiosk.filter(x => x.locationId === loc.id);
  const prev = mine.filter(x => x.date < d).sort((a, b) => b.date.localeCompare(a.date))[0];
  const carried = prev ? r2(kioskClosing(prev)) : null, later = mine.filter(x => x.date > d).length;
  const s0 = v => v === '' || v == null ? '' : String(v);
  const [f, setF] = useState(() => ({ opening: s0(k && k.opening), cash: s0(k && k.cash), card: s0(k && k.card), expenses: s0(k && k.expenses), deposit: s0(k && k.deposit), counted: s0(k && k.counted), notes: (k && k.notes) || '', autoCount: !(k && hasVal(k.counted)) }));
  const [lines, setLines] = useState(() => prepLines(k && k.items));
  const set = p => setF(o => ({ ...o, ...p }));
  const KV = { opening: carried != null ? carried : num(f.opening), cash: num(f.cash), card: num(f.card), expenses: num(f.expenses), deposit: num(f.deposit) };
  const fin = kioskFinal(KV), tot = r2(KV.cash + KV.card), cs = countState(f.autoCount, f.counted, fin);
  const itemsTotal = linesTotals(lines, 'pct').net;
  const save = () => {
    const old = DB.kiosk.find(x => x.date === d && x.locationId === loc.id);
    const rec = { id: old ? old.id : uid(), date: d, locationId: loc.id, ...KV, counted: f.autoCount || f.counted === '' ? '' : num(f.counted), items: linesOut(lines, false), notes: f.notes.trim(), updatedAt: Date.now() };
    rec.final = kioskFinal(rec);
    const n = commit(d0 => { const o = d0.kiosk.find(x => x.date === d && x.locationId === loc.id); if (o) d0.kiosk[d0.kiosk.indexOf(o)] = rec; else d0.kiosk.push(rec); });
    const cd = hasVal(rec.counted) ? r2(num(rec.counted) - rec.final) : 0;
    toast((Math.abs(cd) >= 0.005 ? '⚠ Cash ' + (cd < 0 ? 'short ' : 'excess ') + fmtN(Math.abs(cd)) + ' · ' : '') + loc.name + ' saved · Final balance ' + money(rec.final) + cascade(n), Math.abs(cd) >= 0.005 ? 'err' : 'ok');
  };
  const del = () => { if (!confirm('Delete the ' + loc.name + ' entry for ' + nice(d) + '?')) return; const n = commit(d0 => { d0.kiosk = d0.kiosk.filter(x => !(x.date === d && x.locationId === loc.id)); }); toast('Kiosk day deleted' + cascade(n)); };
  return <div className="card">
    <div className="card-head"><h3>🏪 {loc.name} · day sheet</h3><div className="row"><span className="muted small">{nice(d)}</span><button className="icon-btn" title="Rename or delete this kiosk" data-act="loc-edit" onClick={() => locationModal(loc.id)}><Icon n="edit" s={15} /></button></div></div>
    <div className="sec-title">Sales</div>
    <div className="sheet-grid">
      <MoneyField id="k-cash" label="Daily cash sales" value={f.cash} onChange={v => set({ cash: v })} />
      <MoneyField id="k-card" label="Card sales" value={f.card} onChange={v => set({ card: v })} />
    </div>
    <div className="sec-title">Cash</div>
    <div className="sheet-grid">
      <label>Cash in hand (opening)<input type="number" inputMode="decimal" step="0.01" min="0" id="k-opening" value={carried != null ? String(carried) : f.opening} placeholder="0.00" readOnly={carried != null} className={carried != null ? 'locked' : ''} onChange={e => set({ opening: e.target.value })} />
        <span className="hint" id="k-openhint">{carried == null ? 'Cash at the start of the day (first saved day — type it here)' : `🔗 Carried from ${short(prev.date)} (${hasVal(prev.counted) ? 'actual cash counted' : 'final balance'}). Updates automatically when earlier days change. To change it, edit ${short(prev.date)}.`}</span></label>
      <MoneyField id="k-exp" label="Expenses paid from cash" value={f.expenses} onChange={v => set({ expenses: v })} hint="Optional" />
      <MoneyField id="k-dep" label="Cash deposited to bank / handed over" value={f.deposit} onChange={v => set({ deposit: v })} hint="Optional" />
      <MoneyField id="k-count" label="Actual cash counted" value={f.autoCount ? String(r2(fin)) : f.counted} onChange={v => set({ counted: v, autoCount: v === '' })}
        hint={<span id="k-count-hint">{f.autoCount ? '⚡ Auto: the cash you should have. Count the cash and type the real amount if it is different.' : <>✎ Counted by you · <a href="#" className="lnk autolink" data-act="count-auto" onClick={e => { e.preventDefault(); set({ autoCount: true }); }}>Use expected amount ({fmtN(fin)})</a></>}</span>} />
    </div>
    <div className="calc-row">
      <div className="calc"><small>Total sales (Cash + Card)</small><b id="k-total">{money(tot)}</b><em>&nbsp;</em></div>
      <div className="calc violet"><small>Final balance (cash in hand)</small><b id="k-final">{money(fin)}</b><em>Opening + Cash sales − Expenses − Deposit</em></div>
      <div className={'calc ' + cs.cls} id="k-diffbox"><small>Counted vs balance</small><b id="k-diff">{cs.val}</b><em id="k-diffnote">{cs.note}</em></div>
    </div>
    {later > 0 && <div className="note" style={{ marginBottom: 12 }}>{later} later day{later === 1 ? '' : 's'} saved for this kiosk. Saving here updates their cash in hand automatically.</div>}
    <details className="items-sec" open={lines.length > 0 || undefined}><summary>Product-wise items sold (optional)</summary>
      <LineEditor lines={lines} setLines={setLines} kind="kiosk" filter={x => prodAt(x, loc.id)} discMode="pct" />
      <div id="k-check">{itemsTotal > 0 && (Math.abs(itemsTotal - tot) < 0.005 ? <div className="okline">Items total matches cash + card ✓</div> : <div className="warnline">Items total {fmtN(itemsTotal)} vs cash + card {fmtN(tot)} → difference {fmtN(tot - itemsTotal)}</div>)}</div>
    </details>
    <label>Notes<textarea id="k-notes" rows="2" placeholder="Optional" value={f.notes} onChange={e => set({ notes: e.target.value })} /></label>
    <div className="actions" style={{ marginTop: 14 }}><button className="btn primary" data-act="kiosk-save" onClick={save}><Icon n="check" s={16} /> Save day</button>{k && <button className="btn danger" data-act="kiosk-del" onClick={del}><Icon n="trash" s={16} /> Delete day</button>}</div>
  </div>;
}
function KioskAll() {
  const d = S.kioskDate, K = kioskLocs();
  const rows = K.map(l => ({ l, k: DB.kiosk.find(x => x.date === d && x.locationId === l.id) }));
  const got = rows.filter(r => r.k).map(r => r.k);
  const T = { cash: sum(got, 'cash'), card: sum(got, 'card'), exp: sum(got, 'expenses'), dep: sum(got, 'deposit'), open: sum(got, 'opening'), fin: sum(got, k => kioskFinal(k)) };
  return <>
    <div className="toolbar"><DateNav k="kioskDate" /><span className={'badge ' + (got.length === K.length ? 'ok' : 'pending')}>{got.length} of {K.length} kiosks entered</span></div>
    <KioskTabs cur="all" />
    <div className="stats">
      <Stat label="Total sales · all kiosks" value={money(T.cash + T.card)} sub={nice(d)} c="#22c3a6" />
      <Stat label="Cash sales" value={money(T.cash)} sub={'Card ' + fmtN(T.card)} c="#4f7cff" />
      <Stat label="Expenses" value={money(T.exp)} sub={'Deposited ' + fmtN(T.dep)} c="#f59e0b" />
      <Stat label="Final balance · all kiosks" value={money(T.fin)} sub="Cash in hand at day end" c="#8b5cf6" />
    </div>
    <div className="card"><h3>Kiosks on {nice(d)}</h3><div className="table-wrap"><table className="tbl rep"><thead><tr><th>Kiosk</th><th className="r">Cash in hand</th><th className="r">Cash sales</th><th className="r">Card sales</th><th className="r">Total sales</th><th className="r">Expenses</th><th className="r">Deposited</th><th className="r">Final balance</th><th /></tr></thead><tbody>
      {rows.map(({ l, k }) => <tr key={l.id}><td><b>🏪 {l.name}</b></td>{k ? <><td className="r"><Cell v={k.opening} /></td><td className="r"><Cell v={k.cash} /></td><td className="r"><Cell v={k.card} /></td><td className="r b"><Cell v={num(k.cash) + num(k.card)} /></td><td className="r"><Cell v={k.expenses} /></td><td className="r"><Cell v={k.deposit} /></td><td className="r b">{fmtN(kioskFinal(k))}</td></> : <td colSpan={7} className="muted">Not entered yet</td>}<td className="r"><button className="btn ghost sm" onClick={() => setUI({ kioskLoc: l.id })}>{k ? 'Open' : 'Enter'}</button></td></tr>)}
    </tbody><tfoot><tr><td>Total</td><td className="r">{fmtN(T.open)}</td><td className="r">{fmtN(T.cash)}</td><td className="r">{fmtN(T.card)}</td><td className="r">{fmtN(T.cash + T.card)}</td><td className="r">{fmtN(T.exp)}</td><td className="r">{fmtN(T.dep)}</td><td className="r">{fmtN(T.fin)}</td><td /></tr></tfoot></table></div></div>
  </>;
}
