// Purchases: any date range, history grouped by day, view / edit / copy / delete, downloads.
import { useEffect, useState } from 'react';
import { DB, S, uid, today, nice, sum, fmtN, rangeOf, locs, locById, locName, locIcon, kioskLocs, prodAt, purList, purchReport } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { runExport } from '../lib/exports.js';
import { Icon, Stat, Empty, money, ItemsSummary, ActBtns, RangeBar, LocTabs, ExportBtns, Modal, openModal, closeModal, toast, setUI, useUI, DateInput } from '../ui.jsx';
import LineEditor, { prepLines, initialDiscMode, linesOut, linesTotals, reprice, ItemsTable } from '../LineEditor.jsx';

let flashId = null;
export default function Purchases() {
  useUI();
  const [q, setQ] = useState('');
  useEffect(() => { if (flashId) { const tr = document.querySelector(`.pur-tbl tr[data-id="${flashId}"]`); if (tr) { tr.classList.add('flash'); tr.scrollIntoView({ block: 'center' }); } flashId = null; } });
  if (S.purchFilter !== 'all' && !locById(S.purchFilter)) S.purchFilter = 'all';
  const f = S.purFrom, t = S.purTo;
  const inR = DB.purchases.filter(p => p.date >= f && p.date <= t);
  const V = inR.filter(p => p.channel === 'van'), K = inR.filter(p => p.channel === 'kiosk');
  const list = purList();
  const kSplit = kioskLocs().map(l => l.name + ' ' + fmtN(sum(K.filter(p => p.locationId === l.id), 'total'))).join(' · ');
  const rangeTxt = f === t ? nice(f) : nice(f) + ' – ' + nice(t);
  const qq = q.trim().toLowerCase();
  const sOf = p => [p.supplier, p.invoice, locName(p.locationId), ...(p.items || []).map(i => i.name + ' ' + (i.code || ''))].join(' ').toLowerCase();
  const shown = qq ? list.filter(p => sOf(p).includes(qq)) : list;
  const sup = new Map(); list.forEach(p => { const k = p.supplier || '(no supplier)'; const o = sup.get(k) || { n: 0, v: 0 }; o.n++; o.v += Number(p.total) || 0; sup.set(k, o); });
  const supRows = [...sup.entries()].sort((a, b) => b[1].v - a[1].v);
  const days = []; shown.forEach(p => { const d = days[days.length - 1]; if (d && d.date === p.date) d.list.push(p); else days.push({ date: p.date, list: [p] }); });
  const ent = n => n + ' entr' + (n === 1 ? 'y' : 'ies');
  return <>
    <RangeBar fromKey="purFrom" toKey="purTo" rangeOf={rangeOf} right={<button className="btn primary" data-act="purch-new" onClick={() => purchaseModal()}><Icon n="plus" s={16} /> New Purchase</button>} />
    <LocTabs value={S.purchFilter} onChange={v => setUI({ purchFilter: v })} />
    <div className="stats">
      <Stat label="Van purchases" value={money(sum(V, 'total'))} sub={ent(V.length)} c="#4f7cff" />
      <Stat label="Kiosk purchases" value={money(sum(K, 'total'))} sub={kSplit} c="#22c3a6" />
      <Stat label="Total purchases" value={money(sum(inR, 'total'))} sub={rangeTxt} c="#ff9a3c" />
      <Stat label="Discounts received" value={money(sum(inR, 'discount'))} sub={ent(inR.length) + ' in total'} c="#10b981" />
    </div>
    <div className="card"><div className="card-head"><h3>Purchase history · {S.purchFilter === 'all' ? 'all locations' : locName(S.purchFilter)} · {rangeTxt}</h3><ExportBtns onExport={fmt => runExport(purchReport(), fmt, toast)} /></div>
      {list.length ? <>
        <div className="row wrap" style={{ marginBottom: 12 }}><input id="pur-q" placeholder="Search supplier, invoice or product…" style={{ maxWidth: 320 }} value={q} onChange={e => setQ(e.target.value)} /><span className="hint" id="pur-count">{ent(shown.length)} · {money(sum(shown, 'total'))}{qq ? ' (search)' : ''}</span></div>
        <div className="table-wrap"><table className="tbl pur-tbl"><thead><tr><th>For</th><th>Supplier</th><th>Invoice / Ref</th><th>Items</th><th className="r">Discount</th><th className="r">Net total</th><th className="r">View · Edit · Delete · Copy</th></tr></thead>
          <tbody>{days.map(d => [
            <tr key={'h' + d.date} className="dayhead" data-day={d.date}><td colSpan={7}><b>{nice(d.date)}</b><span className="muted small"> · {ent(d.list.length)}</span><span style={{ float: 'right' }}>{money(sum(d.list, 'total'))}</span></td></tr>,
            ...d.list.map(p => <tr key={p.id} data-id={p.id} data-day={p.date}>
              <td><span className={'badge ' + p.channel}>{locIcon({ type: p.channel })} {locName(p.locationId)}</span></td><td><b>{p.supplier || '—'}</b></td><td>{p.invoice || '—'}</td><td><ItemsSummary items={p.items} /></td>
              <td className="r">{Number(p.discount) > 0 ? <span className="neg">− {fmtN(p.discount)}</span> : <span className="zero">–</span>}</td><td className="r b">{money(p.total)}</td>
              <td className="r nowrap"><ActBtns onView={() => purchaseView(p.id)} onEdit={() => purchaseModal(p.id)} onDel={() => delPurchase(p.id)}> <button className="icon-btn" title="Copy as a new purchase" data-act="purch-copy" onClick={() => purchaseModal(null, p.id)}><Icon n="copy" s={16} /></button></ActBtns></td></tr>)
          ])}</tbody>
          <tfoot><tr><td colSpan={4} className="r">Total</td><td className="r neg">{sum(shown, 'discount') > 0 ? '− ' + fmtN(sum(shown, 'discount')) : ''}</td><td className="r">{money(sum(shown, 'total'))}</td><td /></tr></tfoot></table></div>
      </> : <Empty t="No purchases in these dates" s="Choose other dates above, or click “New Purchase” to enter stock bought for the van or a kiosk." />}
    </div>
    {supRows.length > 0 && <div className="card"><h3>By supplier · {rangeTxt}</h3><div className="table-wrap"><table className="tbl"><thead><tr><th>Supplier</th><th className="r">Entries</th><th className="r">Total</th></tr></thead><tbody>
      {supRows.map(([k, o]) => <tr key={k}><td><b>{k}</b></td><td className="r">{o.n}</td><td className="r b">{money(o.v)}</td></tr>)}</tbody></table></div></div>}
  </>;
}

function delPurchase(id) {
  const p0 = DB.purchases.find(x => x.id === id); if (!p0) return;
  if (!confirm('Delete this purchase?\n\n' + nice(p0.date) + ' · ' + locName(p0.locationId) + ' · ' + (p0.supplier || 'no supplier') + (p0.invoice ? ' · Inv ' + p0.invoice : '') + '\nTotal ' + money(p0.total) + '\n\nThis cannot be undone.')) return;
  commit(d => { d.purchases = d.purchases.filter(x => x.id !== id); }); closeModal(); toast('Purchase deleted');
}
function purchaseView(id) {
  const p = DB.purchases.find(x => x.id === id);
  openModal(<Modal title={'Purchase · ' + nice(p.date)} wide hideSave cancelText="Close">
    <div className="row wrap" style={{ marginBottom: 14 }}><span className={'badge ' + p.channel}>{locIcon({ type: p.channel })} {locName(p.locationId)}</span><b>{p.supplier || 'No supplier'}</b><span className="muted">{p.invoice ? 'Invoice ' + p.invoice : ''}</span></div>
    <ItemsTable items={p.items} />{p.notes && <p className="muted"><b>Notes:</b> {p.notes}</p>}
    <div className="actions" style={{ marginTop: 14 }}><button className="btn primary" data-act="purch-edit" onClick={() => purchaseModal(p.id)}><Icon n="edit" s={16} /> Edit</button><button className="btn ghost" data-act="purch-copy" onClick={() => purchaseModal(null, p.id)}><Icon n="copy" s={16} /> Copy as new</button><button className="btn danger" data-act="purch-del" onClick={() => delPurchase(p.id)}><Icon n="trash" s={16} /> Delete</button></div>
  </Modal>);
}
export function purchaseModal(id, copyId) {
  const startLoc = locById(S.purchFilter) || locs().find(l => l.type === 'van') || locs()[0];
  const src = copyId && DB.purchases.find(x => x.id === copyId);
  const p = id ? DB.purchases.find(x => x.id === id) : src ? { ...JSON.parse(JSON.stringify(src)), date: today(), invoice: '' } : { date: S.purFrom === S.purTo ? S.purTo : today(), channel: startLoc.type, locationId: startLoc.id, supplier: '', invoice: '', notes: '', items: [] };
  openModal(<PurchaseForm key={Math.random()} id={id} src={src} p={p} startLoc={startLoc} />);
}
const costKind = ch => ch === 'van' ? 'vanCost' : 'kioskCost';
function PurchaseForm({ id, src, p, startLoc }) {
  const [date, setDate] = useState(p.date), [locId, setLocId] = useState(locById(p.locationId) ? p.locationId : startLoc.id);
  const [supplier, setSupplier] = useState(p.supplier || ''), [invoice, setInvoice] = useState(p.invoice || ''), [notes, setNotes] = useState(p.notes || '');
  const [lines, setLines] = useState(() => prepLines(p.items)), [discMode, setDiscMode] = useState(() => initialDiscMode(p.items));
  const channel = locById(locId).type;
  const suppliers = [...new Set(DB.purchases.map(x => x.supplier).filter(Boolean))];
  const pickLoc = v => {
    if (v === locId) return;
    const ty = locById(v).type; setLocId(v);
    if (ty !== channel) { const [nl, n] = reprice(lines, costKind(ty)); setLines(nl); if (n) toast(`Rates updated to ${ty === 'van' ? 'Van' : 'Kiosk'} cost price`); }
  };
  const save = () => {
    const items = linesOut(lines, true, discMode); if (!items.length) return toast('Add at least one product with a quantity.', 'err');
    const rec = { id: id || uid(), date: date || today(), channel, locationId: locId, supplier: supplier.trim(), invoice: invoice.trim(), notes: notes.trim(), items, gross: sum(items, 'gross'), discount: sum(items, 'discount'), total: sum(items, 'amount'), updatedAt: Date.now() };
    commit(d => { if (id) d.purchases[d.purchases.findIndex(x => x.id === id)] = rec; else d.purchases.push(rec); });
    closeModal();
    const outside = rec.date < S.purFrom || rec.date > S.purTo, patch = {};
    if (rec.date < S.purFrom) patch.purFrom = rec.date; if (rec.date > S.purTo) patch.purTo = rec.date;
    if (S.purchFilter !== 'all' && S.purchFilter !== rec.locationId) patch.purchFilter = 'all';
    flashId = rec.id; setUI(patch);
    toast((id ? 'Purchase updated' : 'Purchase saved') + ' · ' + nice(rec.date) + ' · ' + money(rec.total) + (outside ? ' — dates widened to show it' : ''));
  };
  return <Modal title={id ? 'Edit Purchase · ' + nice(p.date) : src ? 'Copy of purchase from ' + nice(src.date) : 'New Purchase'} wide onSave={save}>
    <div className="form-grid">
      <label>Date<DateInput id="p-date" value={date} onChange={setDate} /></label>
      <div className="fld" style={{ gridColumn: '1/-1' }}>Purchase for<div className="loc-tabs" id="p-ch" style={{ margin: 0 }}>{locs().map(l => <button type="button" key={l.id} className={'loc ' + (l.id === locId ? 'on' : '')} data-v={l.id} onClick={() => pickLoc(l.id)}>{locIcon(l)} {l.name}</button>)}</div></div>
      <label>Supplier<input id="p-sup" list="sup-list" value={supplier} onChange={e => setSupplier(e.target.value)} placeholder="Supplier name" /></label>
      <label>Invoice / Ref No.<input id="p-inv" value={invoice} onChange={e => setInvoice(e.target.value)} placeholder="Optional" /></label>
    </div>
    <datalist id="sup-list">{suppliers.map(s => <option key={s} value={s} />)}</datalist>
    <LineEditor lines={lines} setLines={setLines} kind={costKind(channel)} filter={x => prodAt(x, locId)} discount editHint discMode={discMode} setDiscMode={setDiscMode} />
    <label style={{ marginTop: 14 }}>Notes<textarea id="p-notes" rows="2" placeholder="Optional" value={notes} onChange={e => setNotes(e.target.value)} /></label>
  </Modal>;
}
