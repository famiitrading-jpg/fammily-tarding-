// Product picker with pictures + item lines (qty, rate, optional discount).
import { useRef, useState } from 'react';
import { DB, num, r2, fmtN, byName, sum } from './lib/core.js';
import { Icon, Thumb, money } from './ui.jsx';

export const PF = { vanCost: 'vanCost', kioskCost: 'kioskCost', van: 'vanPrice', kiosk: 'kioskPrice' };
const RATE_LABEL = { vanCost: 'Van cost price', kioskCost: 'Kiosk cost price', van: 'Van price', kiosk: 'Kiosk price' };
const prod = id => DB.products.find(p => p.id === id);

// One line: gross = qty × rate, discount (% or amount), net amount.
export function lineCalc(it) {
  const gross = r2(num(it.qty) * num(it.rate));
  let d = it.discType === 'amt' ? num(it.disc) : gross * num(it.disc) / 100;
  d = r2(Math.min(Math.max(d, 0), gross));
  return { gross, discount: d, amount: r2(gross - d) };
}
export const prepLines = initial => (initial || []).map(i => ({ ...i, disc: num(i.disc) ? i.disc : '', manual: i.manual !== undefined ? i.manual : true }));
export const initialDiscMode = initial => ((initial || []).find(i => num(i.disc) > 0) || {}).discType || 'pct';
export function linesTotals(lines, discMode) {
  let g = 0, d = 0, n = 0; lines.forEach(it => { const c = lineCalc({ ...it, discType: discMode }); g += c.gross; d += c.discount; n += c.amount; });
  return { gross: r2(g), discount: r2(d), net: r2(n) };
}
export function linesOut(lines, withDisc, discMode) {
  return lines.filter(i => num(i.qty) > 0).map(i => {
    const o = { productId: i.productId, name: i.name, code: i.code || '', qty: num(i.qty), rate: num(i.rate) };
    if (withDisc) { const c = lineCalc({ ...i, discType: discMode }); Object.assign(o, { gross: c.gross, disc: num(i.disc), discType: discMode, discount: c.discount, amount: c.amount, manual: !!i.manual }); }
    else o.amount = r2(o.qty * o.rate);
    return o;
  });
}
// Switch which price fills the rates (e.g. van cost ↔ kiosk cost). Rates typed by hand are kept.
export function reprice(lines, kind) {
  const field = PF[kind]; let changed = 0;
  const out = lines.map(it => { const p = prod(it.productId); if (p && !it.manual) { changed++; return { ...it, rate: num(p[field]) }; } return it; });
  return [out, changed];
}

export default function LineEditor({ lines, setLines, kind, filter, discount, editHint, discMode, setDiscMode }) {
  const [q, setQ] = useState('');
  const tbRef = useRef(null);
  const field = PF[kind], withDisc = !!discount, cols = withDisc ? 4 : 3;
  const qq = q.trim().toLowerCase();
  const ps = DB.products.slice().sort(byName).filter(p => (!filter || filter(p)) && (!qq || p.name.toLowerCase().includes(qq) || String(p.code || '').toLowerCase().includes(qq)));
  const add = p => {
    let idx = lines.findIndex(i => i.productId === p.id); let next;
    if (idx >= 0) next = lines.map((x, i) => i === idx ? { ...x, qty: r2(num(x.qty) + 1) } : x);
    else { next = [...lines, { productId: p.id, name: p.name, code: p.code || '', qty: 1, rate: num(p[field]), disc: '', manual: false }]; idx = next.length - 1; }
    setLines(next);
    setTimeout(() => { const el = tbRef.current && tbRef.current.querySelector(`tr[data-i="${idx}"] .qty`); if (el) { el.focus(); el.select(); } }, 0);
  };
  const upd = (i, patch) => setLines(lines.map((x, j) => j === i ? { ...x, ...patch } : x));
  const t = linesTotals(lines, discMode);
  return <div className="line-editor">
    <div className="picker">
      <div className="picker-head"><span className="ph-label">Tap a product to add it (uses {RATE_LABEL[kind].toLowerCase()}{editHint ? ' — you can change any rate' : ''})</span><input className="ps" placeholder="Search name or code…" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="picker-grid">{ps.length ? ps.map(p => <button type="button" key={p.id} className="pick" data-pid={p.id} onClick={() => add(p)}><Thumb p={p} size={40} /><span><b>{p.name}</b><small>{p.code || ''}{p.code ? ' · ' : ''}{fmtN(p[field])}</small></span></button>)
        : <div className="muted small" style={{ padding: 8 }}>{!DB.products.length ? 'No products yet — add them in the Products page first.' : qq ? 'No match.' : 'No products are set for this location. Edit a product and tick this location under “Sold at”.'}</div>}</div>
    </div>
    {withDisc && <div className="disc-bar">Discount in <span className="dmode">{[['pct', '%'], ['amt', DB.settings.currency || 'Amount']].map(([m, l]) => <button key={m} type="button" data-m={m} className={discMode === m ? 'on' : ''} onClick={() => setDiscMode(m)}>{l}</button>)}</span><span className="hint">Enter a discount on any line — the amount updates automatically.</span></div>}
    <div className="table-wrap"><table className={'tbl lines ' + (withDisc ? 'wd' : '')}><thead><tr><th>Product</th><th className="r">Qty</th><th className="r rate-h">{editHint ? 'Rate ✎' : RATE_LABEL[kind]}</th>{withDisc && <th className="r disc-h">Discount {discMode === 'pct' ? '%' : (DB.settings.currency || '')}</th>}<th className="r">Amount</th><th /></tr></thead>
      <tbody ref={tbRef}>{lines.length ? lines.map((it, i) => {
        const p = prod(it.productId) || it, c = lineCalc({ ...it, discType: discMode });
        const edited = it.manual && prod(it.productId) && num(it.rate) !== num(prod(it.productId)[field]);
        return <tr key={i} data-i={i}><td><div className="pcell"><Thumb p={p} size={34} /><div><b>{it.name}</b><small>{it.code || ''}</small></div></div></td>
          <td className="r" data-l="Qty"><input type="number" className="qty" min="0" step="any" value={it.qty} onChange={e => upd(i, { qty: e.target.value })} /></td>
          <td className="r" data-l="Rate ✎"><input type="number" className={'rate ' + (edited ? 'edited' : '')} min="0" step="0.01" value={it.rate} title="Type a different rate if needed" onChange={e => upd(i, { rate: e.target.value, manual: true })} /></td>
          {withDisc && <td className="r" data-l={'Disc ' + (discMode === 'pct' ? '%' : (DB.settings.currency || ''))}><input type="number" className="disc" min="0" step="0.01" value={it.disc ?? ''} placeholder="0" onChange={e => upd(i, { disc: e.target.value })} /></td>}
          <td className="r b amt" data-l="Amount">{fmtN(c.amount)}{c.discount > 0 && <small className="muted" style={{ display: 'block', fontWeight: 600 }}>of {fmtN(c.gross)}</small>}</td>
          <td className="r"><button type="button" className="icon-btn red del" title="Remove" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Icon n="x" s={15} /></button></td></tr>;
      }) : <tr><td colSpan={cols + 2} className="empty-row">No items yet — tap products above to add them.</td></tr>}</tbody>
      <tfoot>{withDisc && t.discount > 0
        ? <><tr><td colSpan={cols} className="r">Gross</td><td className="r">{fmtN(t.gross)}</td><td /></tr><tr><td colSpan={cols} className="r">Discount</td><td className="r neg">− {fmtN(t.discount)}</td><td /></tr><tr><td colSpan={cols} className="r">Net total</td><td className="r">{money(t.net)}</td><td /></tr></>
        : <tr><td colSpan={cols} className="r">Total</td><td className="r">{money(t.net)}</td><td /></tr>}</tfoot></table></div>
  </div>;
}

export function ItemsTable({ items }) {
  items = items || [];
  const hasDisc = items.some(it => num(it.discount) > 0);
  const gross = sum(items, it => it.gross != null ? it.gross : it.amount), disc = sum(items, 'discount');
  return <div className="table-wrap"><table className="tbl"><thead><tr><th>Product</th><th className="r">Qty</th><th className="r">Rate</th>{hasDisc && <th className="r">Discount</th>}<th className="r">Amount</th></tr></thead><tbody>
    {items.map((it, i) => <tr key={i}><td><div className="pcell"><Thumb p={prod(it.productId) || it} size={32} /><div><b>{it.name}</b><small>{it.code || ''}</small></div></div></td><td className="r">{+num(it.qty).toFixed(2)}</td><td className="r">{fmtN(it.rate)}</td>{hasDisc && <td className="r">{num(it.discount) > 0 ? (it.discType === 'pct' ? +num(it.disc).toFixed(2) + '% · ' : '') + fmtN(it.discount) : <span className="zero">–</span>}</td>}<td className="r b">{fmtN(it.amount)}</td></tr>)}
  </tbody><tfoot>{hasDisc && <><tr><td colSpan={4} className="r">Gross</td><td className="r">{fmtN(gross)}</td></tr><tr><td colSpan={4} className="r">Discount</td><td className="r neg">− {fmtN(disc)}</td></tr></>}<tr><td colSpan={hasDisc ? 4 : 3} className="r">{hasDisc ? 'Net total' : 'Total'}</td><td className="r">{money(sum(items, 'amount'))}</td></tr></tfoot></table></div>;
}
