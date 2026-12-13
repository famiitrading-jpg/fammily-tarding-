// Opening & closing stock, month by month, per location + all locations + history.
import { useEffect, useState } from 'react';
import { DB, S, uid, num, fmtN, sum, ymd, parseD, addDays, qtyFmt, locs, locById, locIcon, rateF, countTotals, stockRows, stockAllData, stockHistoryData, stockReport,
  isOpen, isHist, ckey, kindWord, firstOfMonth, monthEnd, prevMonthEnd, monLabel, monShort, countLabel, closingIn, overridden, countOn, effCount, openingAt } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { runExport } from '../lib/exports.js';
import { Icon, Stat, Empty, Cell, Thumb, money, ExportBtns, toast, setUI, useUI } from '../ui.jsx';
import { okToLeave, setLeaveGuard } from '../App.jsx';
import { locationModal } from './Locations.jsx';

let draftForExport = null;
const leave = patch => { if (!okToLeave()) return; setLeaveGuard(null); setUI(patch); };

export default function Stock() {
  useUI();
  if (!S.stockLoc || (S.stockLoc !== 'all' && !locById(S.stockLoc))) S.stockLoc = (locs()[0] || {}).id || 'all';
  S.stockDate = isOpen() ? firstOfMonth(S.stockDate) : monthEnd(S.stockDate);
  useEffect(() => () => setLeaveGuard(null), []);
  const K = [['opening', '📥 Opening stock', '1st of month'], ['closing', '📤 Closing stock', 'end of month'], ['history', '📚 History', 'all months']];
  const kinds = <div className="seg kind-seg">{K.map(([k, l, sub]) => <button key={k} className={S.stockKind === k ? 'on' : ''} data-v={k} onClick={() => { leave({ stockKind: k }); window.scrollTo(0, 0); }}>{l} <small>{sub}</small></button>)}</div>;
  const exp = fmt => runExport(stockReport(S.stockLoc === 'all' || isHist() ? null : draftForExport), fmt, toast);
  if (isHist()) return <><div className="toolbar">{kinds}<div className="spacer" /><ExportBtns onExport={exp} /></div><StockHistory /></>;
  const mon = n => { const dd = parseD(S.stockDate); leave({ stockDate: ymd(new Date(dd.getFullYear(), dd.getMonth() + n, 1)) }); };
  return <>
    <div className="toolbar">{kinds}</div>
    <div className="toolbar">
      <div className="datenav no-print"><button className="icon-btn" data-n="-1" title="Previous month" onClick={() => mon(-1)}><Icon n="left" /></button>
        <input type="month" id="stock-month" value={S.stockDate.slice(0, 7)} onChange={e => { const v = e.target.value, y = +v.slice(0, 4); if (v && y >= 2000 && y <= 2100) leave({ stockDate: v + '-01' }); }} />
        <button className="icon-btn" data-n="1" title="Next month" onClick={() => mon(1)}><Icon n="right" /></button></div>
      <div className="dlabel">{(isOpen() ? 'Opening stock · ' : 'Closing stock · ') + monLabel(S.stockDate)}</div>
      <div className="spacer" /><ExportBtns onExport={exp} />
    </div>
    <div className="loc-tabs">{locs().map(l => <button key={l.id} className={'loc ' + (S.stockLoc === l.id ? 'on' : '')} data-id={l.id} onClick={() => leave({ stockLoc: l.id })}>{locIcon(l)} {l.name}</button>)}
      <button className={'loc ' + (S.stockLoc === 'all' ? 'on' : '')} data-id="all" onClick={() => leave({ stockLoc: 'all' })}>📊 All locations</button>
      <button className="loc add" onClick={() => locationModal(null, 'kiosk')}><Icon n="plus" s={14} /> Add kiosk</button></div>
    {S.stockLoc === 'all' ? <StockAll /> : <StockLoc key={S.stockLoc + '|' + S.stockKind + '|' + S.stockDate} loc={locById(S.stockLoc)} />}
  </>;
}

function StockLoc({ loc }) {
  const op = isOpen(), d = S.stockDate, M = monLabel(d), cnt = countOn(loc.id, d);
  const prevClose = op ? closingIn(loc.id, prevMonthEnd(d)) : null, locked = !!prevClose;
  const carried = op && !locked && !cnt ? effCount(loc.id, prevMonthEnd(d) + '|1') : null;
  const source = locked ? prevClose : (cnt || carried);
  const copyFrom = !op && !cnt ? openingAt(loc.id, firstOfMonth(d)) : null;
  const [rows, setRows] = useState(() => stockRows(loc, source).map(r => ({ ...r, qty: r.qty === '' || r.qty == null ? '' : String(r.qty) })));
  const [notes, setNotes] = useState((cnt && cnt.notes) || ''), [dirty, setDirty] = useState(false), [q, setQ] = useState(''), [moveTo, setMoveTo] = useState(d.slice(0, 7));
  // Keep the shown figures in step when the source count changes (other device, or last month's closing edited).
  const srcSig = source ? source.id + ':' + (source.updatedAt || 0) : '';
  useEffect(() => { if (!dirty) setRows(stockRows(loc, source).map(r => ({ ...r, qty: r.qty === '' || r.qty == null ? '' : String(r.qty) }))); }, [srcSig]);
  useEffect(() => { setLeaveGuard(dirty ? () => confirm('You have stock changes that are not saved.\n\nLeave without saving?') : null); }, [dirty]);
  draftForExport = { loc, rows: rows.map(r => ({ ...r, qty: num(r.qty) })), count: op ? (locked ? prevClose : cnt) : cnt, carried, locked, dirty };
  const word = op ? 'opening stock' : 'closing stock', PM = monLabel(prevMonthEnd(d)), NM = monLabel(addDays(monthEnd(d), 1));
  const priceNote = loc.type === 'van' ? 'Van cost & Van sale prices' : 'Kiosk cost & Kiosk sale prices';
  let tq = 0, tc = 0, ts = 0, n = 0; rows.forEach(r => { const x = num(r.qty); tq += x; tc += x * r.costRate; ts += x * r.saleRate; if (x > 0) n++; });
  const setQty = (i, v) => { setRows(rows.map((r, j) => j === i ? { ...r, qty: v } : r)); setDirty(true); };
  const save = () => {
    if (op && locked) return;
    const date = op ? firstOfMonth(d) : monthEnd(d), kind = op ? 'opening' : 'closing';
    const items = rows.filter(r => num(r.qty) > 0).map(r => ({ productId: r.productId, name: r.name, code: r.code, qty: num(r.qty), costRate: r.costRate, saleRate: r.saleRate }));
    const rec = { id: cnt ? cnt.id : uid(), date, kind, locationId: loc.id, items, notes: notes.trim(), updatedAt: Date.now() };
    setDirty(false); setLeaveGuard(null);
    commit(d0 => { const c0 = d0.stockCounts.find(x => x.id === rec.id); if (c0) d0.stockCounts[d0.stockCounts.indexOf(c0)] = rec; else d0.stockCounts.push(rec); });
    toast(`${loc.name} · ${kind} stock ${monLabel(date)} saved · worth ${money(countTotals(rec).cost)} at cost` + (op ? '' : ` · also the opening stock of ${monLabel(addDays(date, 1))}`));
  };
  const del = () => {
    const c = cnt; if (!c || !confirm('Delete the ' + kindWord(c) + ' stock of ' + monLabel(c.date) + ' for ' + loc.name + '?' + (c.kind === 'opening' ? '' : '\n\nThe next month\'s opening stock is taken from this, so it will change too.'))) return;
    setDirty(false); setLeaveGuard(null); commit(d0 => { d0.stockCounts = d0.stockCounts.filter(x => x.id !== c.id); });
    toast((c.kind === 'opening' ? 'Opening' : 'Closing') + ' stock of ' + monLabel(c.date) + ' deleted');
  };
  const copy = () => { const m = new Map(copyFrom.items.map(i => [i.productId, i.qty])); setRows(rows.map(r => ({ ...r, qty: m.has(r.productId) ? String(m.get(r.productId)) : '' }))); setDirty(true); toast('Quantities copied from ' + countLabel(copyFrom) + ' — change what is different, then save'); };
  const refresh = () => { const f = rateF(loc.type); let k = 0; setRows(rows.map(r => { if (!r.p) return r; const c = num(r.p[f.c]), s2 = num(r.p[f.s]); if (c !== r.costRate || s2 !== r.saleRate) k++; return { ...r, costRate: c, saleRate: s2 }; })); setDirty(true); toast(k ? k + ' price' + (k === 1 ? '' : 's') + ' updated — click Save to keep them' : 'Prices are already up to date'); };
  const move = () => {
    const c = countOn(loc.id, d, 'closing'); if (!c || !moveTo) return; const nd = monthEnd(moveTo + '-01');
    if (nd === c.date) return toast('It is already saved under ' + monLabel(nd));
    const ex = closingIn(c.locationId, nd);
    if (ex && ex.id !== c.id && !confirm(monLabel(nd) + ' already has a closing stock (' + money(countTotals(ex).cost) + '). Replace it with this one?')) return;
    setDirty(false); setLeaveGuard(null);
    commit(d0 => { if (ex && ex.id !== c.id) d0.stockCounts = d0.stockCounts.filter(x => x.id !== ex.id); const c0 = d0.stockCounts.find(x => x.id === c.id); c0.date = nd; c0.updatedAt = Date.now(); });
    setUI({ stockDate: nd }); toast('Closing stock moved to ' + monLabel(nd));
  };
  const badge = locked ? <span className="badge ok">= {PM} closing</span> : cnt ? <span className="badge ok">Saved</span> : carried ? <span className="badge pct">Auto · from {countLabel(carried)}</span> : <span className="badge pending">Not saved yet</span>;
  const open = (c) => leave({ stockLoc: loc.id, stockDate: c.date, stockKind: kindWord(c) });
  const hist = DB.stockCounts.filter(c => c.locationId === loc.id).sort((a, b) => ckey(b).localeCompare(ckey(a)));
  const qq = q.trim().toLowerCase();
  return <>
    <div className="calc-row" style={{ marginTop: 0 }}>
      <div className="calc blue"><small>Total quantity · {op ? 'opening' : 'closing'} {monShort(d)}</small><b id="sc-qty">{qtyFmt(tq)}</b><em id="sc-items">{n} product{n === 1 ? '' : 's'} in stock</em></div>
      <div className="calc"><small>Worth at cost price</small><b id="sc-cost">{money(tc)}</b><em>What the stock cost you</em></div>
      <div className="calc violet"><small>Worth at selling price</small><b id="sc-sale">{money(ts)}</b><em>If all of it is sold</em></div>
      <div className="calc amber"><small>Profit inside the stock</small><b id="sc-margin">{money(ts - tc)}</b><em>Selling − cost</em></div>
    </div>
    <div className="card">
      <div className="card-head"><h3>{locIcon(loc)} {loc.name} · {word} · {M}</h3><div className="row">{badge}<button className="icon-btn" title="Rename or delete this location" onClick={() => locationModal(loc.id)}><Icon n="edit" s={15} /></button></div></div>
      {op && locked && <><div className="note" style={{ margin: '-4px 0 14px' }}>🔗 The opening stock for <b>{M}</b> is the <b>closing stock of {PM}</b>. To change it, change {PM}'s closing stock. <a href="#" className="lnk" data-kind="closing" onClick={e => { e.preventDefault(); open(prevClose); }}>Open {PM} closing →</a></div>
        {cnt && <div className="warnline" style={{ margin: '-4px 0 14px' }}>An opening stock typed earlier for {M} is not used, because {PM} now has a closing stock. <a href="#" className="lnk" onClick={e => { e.preventDefault(); del(); }}>Delete it</a></div>}</>}
      {op && !locked && !cnt && (carried ? <div className="note" style={{ margin: '-4px 0 14px' }}>{PM} has no closing stock, so this is taken from the <b>{countLabel(carried)}</b>. Change any quantity and click <b>Save opening stock</b> to fix your own figures.</div>
        : <div className="note warn" style={{ margin: '-4px 0 14px' }}>No earlier stock count for {loc.name}. Enter the stock you had at the start of {M} and click <b>Save opening stock</b>.</div>)}
      {!op && <div className="note" style={{ margin: '-4px 0 14px' }}>📤 Stock left at the <b>end of {M}</b>. It becomes the <b>opening stock of {NM}</b> automatically.{cnt && cnt.date !== monthEnd(d) && <span className="muted"> (Counted on {cnt.date}.)</span>}</div>}
      {rows.length ? <>
        <div className="row wrap" style={{ marginBottom: 12 }}><input id="stock-q" placeholder="Search product…" style={{ maxWidth: 240 }} value={q} onChange={e => setQ(e.target.value)} />
          {copyFrom && <button className="btn ghost sm" data-act="stock-copy" onClick={copy}>Copy quantities from {countLabel(copyFrom)}</button>}
          {cnt && !(op && locked) && <button className="btn ghost sm" data-act="stock-refresh" title="Replace the saved prices with today's Price List" onClick={refresh}>Use current prices</button>}
          <span className="hint">Valued at {priceNote}</span></div>
        <div className="table-wrap"><table className="tbl stock-tbl"><thead><tr><th>Product</th><th className="r">Qty</th><th className="r hide-m">Cost price</th><th className="r">Value at cost</th><th className="r hide-m">Sale price</th><th className="r">Value at sale</th></tr></thead><tbody>
          {rows.map((r, i) => { const x = num(r.qty), hide = qq && !(r.name + ' ' + r.code).toLowerCase().includes(qq); return <tr key={r.productId + i} data-i={i} className={x > 0 ? 'has' : ''} style={hide ? { display: 'none' } : undefined}>
            <td><div className="pcell"><Thumb p={r.p || r} size={32} /><div><b>{r.name}</b><small>{r.code}{r.p ? '' : ' · deleted product'}</small></div></div></td>
            <td className="r"><input type="number" className="sq" min="0" step="any" inputMode="decimal" value={r.qty} placeholder="0" disabled={op && locked} onChange={e => setQty(i, e.target.value)} /></td>
            <td className="r hide-m cr">{fmtN(r.costRate)}</td><td className="r b cv">{fmtN(x * r.costRate)}</td><td className="r hide-m sr">{fmtN(r.saleRate)}</td><td className="r b sv">{fmtN(x * r.saleRate)}</td></tr>; })}
        </tbody><tfoot><tr><td>Total</td><td className="r" id="st-qty">{qtyFmt(tq)}</td><td className="hide-m" /><td className="r" id="st-cost">{fmtN(tc)}</td><td className="hide-m" /><td className="r" id="st-sale">{fmtN(ts)}</td></tr></tfoot></table></div>
        {!(op && locked) && <>
          <label style={{ marginTop: 14 }}>Notes<textarea id="stock-notes" rows="2" placeholder="Optional" value={notes} onChange={e => { setNotes(e.target.value); setDirty(true); }} /></label>
          <div className="actions" style={{ marginTop: 14 }}><button className="btn primary" data-act="stock-save" onClick={save}><Icon n="check" s={16} /> Save {word} · {monShort(d)}</button>{cnt && <button className="btn danger" data-act="stock-del" onClick={del}><Icon n="trash" s={16} /> {op ? 'Delete' : 'Delete this count'}</button>}
            {!op && cnt && <span className="row" style={{ gap: 6, marginLeft: 'auto' }}><span className="muted small">Saved under the wrong month?</span><input type="month" id="stock-move" value={moveTo} onChange={e => setMoveTo(e.target.value)} style={{ width: 'auto' }} /><button className="btn ghost sm" data-act="stock-move" onClick={move}>Move</button></span>}</div>
        </>}
      </> : <Empty t="No products yet" s="Add products first — they will all appear here for counting." />}
    </div>
    <div className="card recent"><h3>Saved counts · {loc.name} <span className="muted small">({hist.length})</span></h3>
      {hist.length ? <div className="hist">{hist.map(c => { const t = countTotals(c), on = (c.kind === 'opening') === op && c.date.slice(0, 7) === d.slice(0, 7); return <a key={c.id} data-date={c.date} data-kind={kindWord(c)} className={on ? 'on' : ''} onClick={() => open(c)}><span><b>{c.kind === 'opening' ? '📥 Opening' : '📤 Closing'} · {monLabel(c.date)}</b><small>{c.kind !== 'opening' && c.date !== monthEnd(c.date) ? 'Counted ' + c.date.slice(8) + ' · ' : ''}{overridden(c) ? 'Not used (previous closing wins) · ' : ''}Qty {qtyFmt(t.qty)} · at sale {fmtN(t.sale)}</small></span><b>{fmtN(t.cost)}</b></a>; })}</div>
        : <Empty t="No counts yet" s="Pick a month, enter quantities and save." e="📦" />}
      <button className="btn ghost full" style={{ marginTop: 10 }} onClick={() => leave({ stockKind: 'history' })}>📚 See all months · all locations</button>
    </div>
  </>;
}

function StockAll() {
  const A = stockAllData();
  return <>
    <div className="stats">{A.used.map(({ l, c }) => { const t = c ? countTotals(c) : null; return <Stat key={l.id} label={locIcon(l) + ' ' + l.name} value={t ? money(t.cost) : '—'} sub={c ? 'From ' + countLabel(c) + ' · at sale ' + fmtN(t.sale) : 'No count yet'} c={l.type === 'van' ? '#4f7cff' : '#22c3a6'} />; })}</div>
    <div className="calc-row">
      <div className="calc blue"><small>Total quantity · all locations</small><b>{qtyFmt(A.tq)}</b><em>&nbsp;</em></div>
      <div className="calc"><small>Total worth at cost price</small><b>{money(A.cost)}</b><em>&nbsp;</em></div>
      <div className="calc violet"><small>Total worth at selling price</small><b>{money(A.sale)}</b><em>&nbsp;</em></div>
      <div className="calc amber"><small>Profit inside the stock</small><b>{money(A.sale - A.cost)}</b><em>&nbsp;</em></div>
    </div>
    <div className="card"><div className="card-head"><h3>All locations · {isOpen() ? 'opening' : 'closing'} stock · {monLabel(S.stockDate)}</h3><span className="muted small">{isOpen() ? "Opening = previous month's closing stock" : "Each location's closing stock for the month (or its last count before)"}</span></div>
      {A.rows.length ? <div className="table-wrap"><table className="tbl"><thead><tr><th>Product</th>{A.used.map(({ l, c }) => <th key={l.id} className="r">{l.name}<br /><span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}>{c ? countLabel(c) : 'no count'}</span></th>)}<th className="r">Total qty</th><th className="r">Value at cost</th><th className="r">Value at sale</th></tr></thead><tbody>
        {A.rows.map((r, i) => <tr key={i}><td><div className="pcell"><Thumb p={r.p || r} size={30} /><div><b>{r.name}</b><small className="muted">{r.code}</small></div></div></td>{A.used.map(({ l }) => <td key={l.id} className="r">{r.q[l.id] ? qtyFmt(r.q[l.id]) : <span className="zero">–</span>}</td>)}<td className="r b">{qtyFmt(r.tq)}</td><td className="r"><Cell v={r.cost} /></td><td className="r"><Cell v={r.sale} /></td></tr>)}
      </tbody><tfoot><tr><td>Total</td>{A.used.map(({ l }) => <td key={l.id} className="r">{qtyFmt(sum(A.rows, r => r.q[l.id] || 0))}</td>)}<td className="r">{qtyFmt(A.tq)}</td><td className="r">{fmtN(A.cost)}</td><td className="r">{fmtN(A.sale)}</td></tr></tfoot></table></div>
        : <Empty t="No products yet" s="" e="📦" />}
    </div>
  </>;
}

function StockHistory() {
  const H = stockHistoryData();
  if (!H.months.length) return <div className="card"><Empty t="No stock counts yet" s="Save an opening or closing stock and every month will be listed here." e="📚" /></div>;
  const Lnk = ({ l, d, k, v, sub }) => v === null ? <span className="zero">–</span> : <><a href="#" className="lnk" data-loc={l.id} data-date={d} data-kind={k} onClick={e => { e.preventDefault(); setUI({ stockLoc: l.id, stockDate: d, stockKind: k }); }}>{fmtN(v)}</a>{sub && <small className="muted" style={{ display: 'block' }}>{sub}</small>}</>;
  return <div className="card"><div className="card-head"><h3>📚 Stock history · every month, every location</h3><span className="muted small">Tap a figure to open that count</span></div>
    <div className="table-wrap"><table className="tbl hist-tbl"><thead><tr><th>Month</th><th>Location</th><th className="r">Opening stock<br /><span style={{ textTransform: 'none', letterSpacing: 0 }}>at cost</span></th><th className="r">Closing stock<br /><span style={{ textTransform: 'none', letterSpacing: 0 }}>at cost</span></th><th className="r hide-m">Closing<br /><span style={{ textTransform: 'none', letterSpacing: 0 }}>at sale price</span></th><th className="r hide-m">Change</th></tr></thead>
      {H.months.map(M => <tbody key={M.m} className="mgroup">{M.rows.map((r, i) => <tr key={r.l.id}>{i === 0 && <td rowSpan={M.rows.length + 1} className="mcell"><b>{M.label}</b></td>}<td>{locIcon(r.l)} {r.l.name}</td>
        <td className="r"><Lnk l={r.l} d={M.m} k="opening" v={r.open} sub={r.oSrc} /></td><td className="r"><Lnk l={r.l} d={r.cc ? r.cc.date : monthEnd(M.m)} k="closing" v={r.close} sub={r.cc && r.cc.date !== monthEnd(M.m) ? 'counted ' + r.cc.date.slice(8) : ''} /></td>
        <td className="r hide-m">{r.closeSale === null ? <span className="zero">–</span> : fmtN(r.closeSale)}</td><td className="r hide-m">{r.open !== null && r.close !== null ? fmtN(r.close - r.open) : <span className="zero">–</span>}</td></tr>)}
        <tr className="mtot"><td>Total · {monShort(M.m)}</td><td className="r">{M.rows.some(r => r.open !== null) ? fmtN(M.open) : '–'}</td><td className="r">{M.rows.some(r => r.close !== null) ? fmtN(M.close) : '–'}</td><td className="r hide-m">{M.rows.some(r => r.close !== null) ? fmtN(M.closeSale) : '–'}</td><td className="r hide-m">{M.rows.every(r => r.open !== null && r.close !== null) ? fmtN(M.close - M.open) : '–'}</td></tr></tbody>)}
    </table></div></div>;
}
