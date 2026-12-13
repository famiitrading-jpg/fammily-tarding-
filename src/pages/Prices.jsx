// Price list: edit Van / Kiosk cost and sale prices for all products at once.
import { useState } from 'react';
import { DB, num, fmtN, byName } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Empty, Thumb, toast, useUI } from '../ui.jsx';

const F = ['vanCost', 'vanPrice', 'kioskCost', 'kioskPrice'];
export default function Prices() {
  useUI();
  const list = DB.products.slice().sort((a, b) => String(a.code || '~').localeCompare(String(b.code || '~')) || byName(a, b));
  const [edits, setEdits] = useState({}), [q, setQ] = useState('');
  const val = (p, k) => edits[p.id] && edits[p.id][k] !== undefined ? edits[p.id][k] : String(num(p[k]));
  const n = Object.keys(edits).length;
  const save = () => {
    commit(d => { Object.entries(edits).forEach(([id, e]) => { const p = d.products.find(x => x.id === id); if (!p) return; Object.entries(e).forEach(([k, v]) => { p[k] = num(v); }); p.updatedAt = Date.now(); }); });
    toast(n + ' price' + (n === 1 ? '' : 's') + ' updated'); setEdits({});
  };
  const qq = q.trim().toLowerCase();
  return <>
    <div className="toolbar"><input id="price-q" placeholder="Search product…" style={{ maxWidth: 300 }} value={q} onChange={e => setQ(e.target.value)} /><span className="muted small">Changing a price does not change past entries.</span><div className="spacer" />
      <button className="btn primary" id="prices-save" disabled={!n} onClick={save}><Icon n="check" s={16} /> Save prices</button></div>
    <div className="card">{list.length ? <div className="table-wrap"><table className="tbl price-tbl"><thead><tr className="grp"><th colSpan={2} /><th colSpan={3}>🚚 Van</th><th colSpan={3}>🏪 Kiosk</th></tr><tr><th>Product</th><th>Code</th><th className="r">Cost price</th><th className="r">Sale price</th><th className="r">Margin</th><th className="r">Cost price</th><th className="r">Sale price</th><th className="r">Margin</th></tr></thead><tbody>
      {list.map(p => { const hide = qq && !(p.name + ' ' + (p.code || '')).toLowerCase().includes(qq); const inp = k => <td className="r"><input type="number" step="0.01" min="0" data-f={k} value={val(p, k)} onChange={e => setEdits(o => ({ ...o, [p.id]: { ...(o[p.id] || {}), [k]: e.target.value } }))} /></td>;
        return <tr key={p.id} data-id={p.id} className={edits[p.id] ? 'dirty' : ''} style={hide ? { display: 'none' } : undefined}><td><div className="pcell"><Thumb p={p} size={36} /><b>{p.name}</b></div></td><td><span className="code">{p.code || '—'}</span></td>
          {inp('vanCost')}{inp('vanPrice')}<td className="r b vm">{fmtN(num(val(p, 'vanPrice')) - num(val(p, 'vanCost')))}</td>
          {inp('kioskCost')}{inp('kioskPrice')}<td className="r b km">{fmtN(num(val(p, 'kioskPrice')) - num(val(p, 'kioskCost')))}</td></tr>; })}
    </tbody></table></div> : <Empty t="No products yet" s="Add products first, then set their Van and Kiosk prices here." />}</div>
  </>;
}
