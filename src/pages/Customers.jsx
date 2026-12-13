// Van customers with a special profit %.
import { useState } from 'react';
import { DB, uid, num, fmtN, sum, byName, hasVal, blankable } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Empty, Thumb, Modal, openModal, closeModal, toast, useUI } from '../ui.jsx';

export default function Customers() {
  useUI();
  const list = DB.customers.slice().sort(byName);
  const stats = id => { const B = DB.vanSales.filter(v => v.customerId === id); return { s: sum(B, 'total'), p: sum(B, 'profit'), n: B.length }; };
  const del = c => { if (!confirm('Delete customer “' + c.name + '”?\n\nPast bills keep the customer name.')) return; commit(d => { d.customers = d.customers.filter(x => x.id !== c.id); }); toast('Customer deleted'); };
  return <>
    <div className="toolbar"><div className="muted">Default van profit is <b>{DB.settings.vanProfit}%</b> of the sale. Give a customer a special % here — it is used automatically in their bills.</div><div className="spacer" />
      <button className="btn primary" data-act="cust-new" onClick={() => customerModal()}><Icon n="plus" s={16} /> Add Customer</button></div>
    <div className="card">{list.length ? <div className="table-wrap"><table className="tbl"><thead><tr><th>Customer</th><th>Phone</th><th>Area</th><th className="r">Profit %</th><th className="r">Bills</th><th className="r">Total sales</th><th className="r">Total profit</th><th className="r">Actions</th></tr></thead><tbody>
      {list.map(c => { const s = stats(c.id); return <tr key={c.id}><td><div className="pcell"><Thumb p={c} size={34} /><b>{c.name}</b></div></td><td>{c.phone || '—'}</td><td>{c.area || '—'}</td>
        <td className="r">{hasVal(c.profitPct) ? <span className="badge pct">{c.profitPct}% special</span> : <span className="muted">{DB.settings.vanProfit}% default</span>}</td>
        <td className="r">{s.n}</td><td className="r">{fmtN(s.s)}</td><td className="r b pos">{fmtN(s.p)}</td>
        <td className="r nowrap"><button className="icon-btn" title="Edit" onClick={() => customerModal(c.id)}><Icon n="edit" s={16} /></button> <button className="icon-btn red" title="Delete" onClick={() => del(c)}><Icon n="trash" s={16} /></button></td></tr>; })}
    </tbody></table></div> : <Empty t="No van customers yet" s="Add shops / customers here, or directly while entering a van bill." e="👥" />}</div>
  </>;
}
export function customerModal(id) { openModal(<CustomerForm key={Math.random()} id={id} />); }
function CustomerForm({ id }) {
  const c = id ? DB.customers.find(x => x.id === id) : { name: '', phone: '', area: '', profitPct: '' };
  const [f, setF] = useState({ name: c.name || '', phone: c.phone || '', area: c.area || '', pct: String(blankable(c.profitPct)) });
  const set = p => setF(o => ({ ...o, ...p }));
  const save = () => {
    const name = f.name.trim(); if (!name) return toast('Please enter a name', 'err');
    const rec = { id: id || uid(), name, phone: f.phone.trim(), area: f.area.trim(), profitPct: f.pct === '' ? '' : num(f.pct), updatedAt: Date.now() };
    commit(d => {
      if (id) { d.customers[d.customers.findIndex(x => x.id === id)] = rec; d.vanSales.forEach(v => { if (v.customerId === id && v.customerName !== name) { v.customerName = name; v.updatedAt = Date.now(); } }); }
      else d.customers.push(rec);
    });
    closeModal(); toast('Customer saved');
  };
  return <Modal title={id ? 'Edit Customer' : 'Add Customer'} onSave={save}>
    <div className="form-grid">
      <label>Customer / shop name *<input id="c-name" value={f.name} onChange={e => set({ name: e.target.value })} /></label>
      <label>Phone<input id="c-phone" value={f.phone} onChange={e => set({ phone: e.target.value })} /></label>
      <label>Area / route<input id="c-area" value={f.area} onChange={e => set({ area: e.target.value })} /></label>
      <label>Special profit %<input id="c-pct" type="number" step="0.01" min="0" value={f.pct} onChange={e => set({ pct: e.target.value })} placeholder={`Blank = default ${DB.settings.vanProfit}%`} /><span className="hint">Leave blank to use the default {DB.settings.vanProfit}%</span></label>
    </div>
  </Modal>;
}
