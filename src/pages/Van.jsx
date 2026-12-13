// Van sales: daily cash sheet (total sales split, payment lines, credit collection, cash in hand,
// counted cash check) + customer bills with profit.
import { useState } from 'react';
import { DB, S, uid, today, nice, short, sum, r2, num, fmtN, hasVal, byName, vanNorm, vanFinal, vanClosing, vanUnalloc, vanCollUnalloc, vanModeMap, vanCollModeMap, daySummary, prodAtType, cust, custPct, blankable, parseD } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Stat, Empty, money, ItemsSummary, ActBtns, DateNav, Modal, openModal, closeModal, toast, setUI, useUI, MoneyField, countState, DateInput } from '../ui.jsx';
import LineEditor, { prepLines, linesOut, linesTotals, ItemsTable } from '../LineEditor.jsx';

const cascade = n => n ? ` · ${n} later day${n === 1 ? '' : 's'} updated` : '';
const billsOn = d => sum(DB.vanSales.filter(v => v.date === d), 'total');
// If a day's cash sheet total matched its bills before a bill change, move the cash sales by the same amount.
function followBills(d0, before) {
  let n = 0;
  Object.keys(before).forEach(d => {
    const sh = d0.vanDays.find(x => x.date === d); if (!sh) return; vanNorm(sh);
    const was = before[d], now = sum(d0.vanSales.filter(v => v.date === d), 'total');
    if (Math.abs(sh.total - was) < 0.005 && Math.abs(now - was) >= 0.005) { sh.total = r2(now); sh.salesCash = r2(Math.max(0, num(sh.salesCash) + now - was)); vanNorm(sh); sh.updatedAt = Date.now(); n++; }
  });
  return n ? ' · cash sheet updated to match bills' : '';
}
export function MonthGroups({ list, row }) {
  const out = []; let cur = '';
  list.forEach(x => { const m = x.date.slice(0, 7); if (m !== cur) { cur = m; out.push(<div key={'m' + m} className="mhead">{parseD(x.date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} <span>{list.filter(y => y.date.slice(0, 7) === m).length} days</span></div>); } out.push(row(x)); });
  return <div className="hist">{out}</div>;
}

export default function Van() {
  useUI();
  const d = S.vanDate;
  const bills = DB.vanSales.filter(v => v.date === d);
  const sheet = DB.vanDays.find(v => v.date === d);
  const billsTotal = sum(bills, 'total'), billsProfit = sum(bills, 'profit');
  const ds = daySummary(d);
  const recent = DB.vanDays.slice().sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <div className="toolbar"><DateNav k="vanDate" /><span className={'badge ' + (sheet ? 'ok' : 'pending')}>{sheet ? 'Cash sheet saved' : 'Cash sheet not saved'}</span><div className="spacer" />
      <button className="btn primary" data-act="van-new" onClick={() => vanModal()}><Icon n="plus" s={16} /> New Customer Bill</button></div>
    <div className="stats">
      <Stat label="Total sales" value={money(ds.vanSales)} sub={sheet ? 'Cash ' + fmtN(ds.vanSalesCash) + ' · Credit ' + fmtN(ds.vanCredit) + ' · Other ' + fmtN(ds.vanSalesBank) : bills.length + ' bill' + (bills.length === 1 ? '' : 's')} c="#4f7cff" />
      <Stat label="Profit" value={money(ds.vanProfit)} sub={bills.length ? 'From customer bills' : 'At default ' + DB.settings.vanProfit + '%'} c="#10b981" />
      <Stat label="Credit sales" value={money(ds.vanCredit)} sub={'Credit collected ' + fmtN(ds.vanCollection)} c="#f59e0b" />
      <Stat label="Final balance in hand" value={sheet ? money(ds.vanFinal) : '—'} sub={sheet ? 'Deposited to bank ' + fmtN(ds.vanDeposit) : 'Save the cash sheet'} c="#8b5cf6" />
    </div>
    <div className="grid2">
      <VanSheet key={d + '|' + (sheet ? sheet.id : 'new')} d={d} sheet={sheet} />
      <div className="card recent"><h3>All van cash sheets <span className="muted small">({recent.length})</span></h3>
        {recent.length ? <MonthGroups list={recent} row={v => { const fin = vanFinal(v), cd = hasVal(v.counted) ? num(v.counted) - fin : 0; return <a key={v.date} data-date={v.date} className={v.date === d ? 'on' : ''} onClick={() => setUI({ vanDate: v.date })}><span><b>{nice(v.date)}</b><small>Sales {fmtN(v.total)} · Credit {fmtN(v.credit)} · Deposit {fmtN(v.deposit)}{Math.abs(cd) >= 0.005 && <> · <b style={{ color: '#dc2626' }}>⚠ {cd < 0 ? 'Short ' : 'Excess '}{fmtN(Math.abs(cd))}</b></>}</small></span><b>{fmtN(fin)}</b></a>; }} />
          : <Empty t="No cash sheets yet" s="Saved days will appear here." e="🚚" />}
      </div>
    </div>
    <div className="card">
      <div className="card-head"><h3><Icon n="receipt" s={18} /> Customer bills &amp; profit</h3><span className="muted small">Default profit {DB.settings.vanProfit}% · special % per customer in “Van Customers”</span></div>
      {bills.length ? <div className="table-wrap"><table className="tbl"><thead><tr><th>Customer</th><th>Items</th><th className="r">Sale</th><th className="r">Profit %</th><th className="r">Profit</th><th className="r">Actions</th></tr></thead><tbody>
        {bills.map(v => <tr key={v.id}><td><b>{v.customerName}</b></td><td><ItemsSummary items={v.items} /></td><td className="r b">{fmtN(v.total)}</td><td className="r"><span className="badge pct">{+num(v.profitPct).toFixed(2)}%</span></td><td className="r b pos">{fmtN(v.profit)}</td>
          <td className="r nowrap"><ActBtns onView={() => vanView(v.id)} onEdit={() => vanModal(v.id)} onDel={() => delBill(v.id)} /></td></tr>)}
      </tbody><tfoot><tr><td colSpan={2} className="r">Total</td><td className="r">{money(billsTotal)}</td><td /><td className="r pos">{money(billsProfit)}</td><td /></tr></tfoot></table></div>
        : <Empty t="No customer bills on this date" s="Add bills to record product-wise sales and calculate profit per customer." e="🧾" />}
    </div>
  </>;
}

function delBill(id) {
  const b0 = DB.vanSales.find(x => x.id === id); if (!b0 || !confirm('Delete this van bill?')) return;
  let fb = ''; const n = commit(d => { const before = { [b0.date]: billsOn(b0.date) }; d.vanSales = d.vanSales.filter(x => x.id !== b0.id); fb = followBills(d, before); });
  toast('Bill deleted' + fb + cascade(n));
}

const str = v => v === '' || v == null ? '' : String(v);
function VanSheet({ d, sheet }) {
  const prev = DB.vanDays.filter(x => x.date < d).sort((a, b) => b.date.localeCompare(a.date))[0];
  const bills = DB.vanSales.filter(v => v.date === d), billsTotal = sum(bills, 'total');
  const later = DB.vanDays.filter(x => x.date > d).length;
  const carried = prev ? r2(vanClosing(prev)) : null;
  const [f, setF] = useState(() => {
    const s = sheet ? vanNorm(JSON.parse(JSON.stringify(sheet))) : { opening: '', total: billsTotal || '', salesCash: billsTotal || '', payments: [], credit: '', collTotal: '', collCash: '', collPayments: [], expenses: '', deposit: '', counted: '', notes: '' };
    return {
      opening: str(s.opening), total: str(s.total), salesCash: str(s.salesCash), credit: str(s.credit), collTotal: str(s.collTotal), collCash: str(s.collCash),
      expenses: str(s.expenses), deposit: str(s.deposit), counted: str(s.counted), notes: s.notes || '',
      payments: (s.payments || []).map(x => ({ ...x, amount: str(x.amount) })), collPayments: (s.collPayments || []).map(x => ({ ...x, amount: str(x.amount) })),
      autoCount: !hasVal(s.counted),
      autoCash: !sheet || Math.abs(num(s.salesCash) - Math.max(0, r2(num(s.total) - num(s.credit) - num(s.salesBank)))) < 0.005,
      autoCCash: !sheet || Math.abs(num(s.collCash) - Math.max(0, r2(num(s.collTotal) - num(s.collOther)))) < 0.005
    };
  });
  const set = patch => setF(o => ({ ...o, ...patch }));
  const modes = DB.settings.payModes || [];
  const other = r2(f.payments.reduce((a, x) => a + num(x.amount), 0)), cother = r2(f.collPayments.reduce((a, x) => a + num(x.amount), 0));
  const salesCash = f.autoCash && f.total !== '' ? String(Math.max(0, r2(num(f.total) - num(f.credit) - other))) : f.salesCash;
  const collCash = f.autoCCash && f.collTotal !== '' ? String(Math.max(0, r2(num(f.collTotal) - cother))) : f.collCash;
  const clean = list => list.filter(x => num(x.amount) > 0).map(x => ({ mode: x.mode, amount: r2(num(x.amount)), ref: String(x.ref || '').trim() }));
  const V = vanNorm({ opening: carried != null ? carried : num(f.opening), total: f.total === '' ? '' : num(f.total), salesCash: num(salesCash), credit: num(f.credit), payments: clean(f.payments), collTotal: f.collTotal === '' ? '' : num(f.collTotal), collCash: num(collCash), collPayments: clean(f.collPayments), expenses: num(f.expenses), deposit: num(f.deposit) });
  const fin = vanFinal(V), un = vanUnalloc(V), cun = vanCollUnalloc(V), typed = f.total !== '', ctyped = f.collTotal !== '';
  const cs = countState(f.autoCount, f.counted, fin);
  const countedShown = f.autoCount ? String(r2(fin)) : f.counted;
  const mlist = Object.entries(vanModeMap(V)).map(([m, a]) => m + ' ' + fmtN(a)).join(' · ');
  const cmlist = Object.entries(vanCollModeMap(V)).map(([m, a]) => m + ' ' + fmtN(a)).join(' · ');
  const payKey = w => w === 'c' ? 'collPayments' : 'payments';
  const setPay = (w, i, patch) => set({ [payKey(w)]: f[payKey(w)].map((x, j) => j === i ? { ...x, ...patch } : x) });
  const addPay = w => set({ [payKey(w)]: [...f[payKey(w)], { mode: modes[0] || 'Bank Transfer', amount: '', ref: '' }] });
  const pickMode = (w, i, val) => {
    if (val !== '__new') return setPay(w, i, { mode: val });
    const nm = (prompt('Name of the new payment mode (e.g. Apple Pay, Online link):') || '').trim(); if (!nm) return;
    if (!modes.some(m => m.toLowerCase() === nm.toLowerCase())) commit(d0 => { d0.settings.payModes = [...(d0.settings.payModes || []), nm]; d0.settings.updatedAt = Date.now(); });
    setPay(w, i, { mode: (DB.settings.payModes || []).find(m => m.toLowerCase() === nm.toLowerCase()) || nm });
  };
  const Pays = ({ w }) => { const list = f[payKey(w)]; return <div id={w === 'c' ? 'vs-cpays' : 'vs-pays'} data-w={w}>{list.length ? list.map((p, i) => <div className="pay-line" key={i} data-i={i}>
    <select className="pm" aria-label="Payment mode" value={p.mode} onChange={e => pickMode(w, i, e.target.value)}>{[...new Set([...modes, p.mode].filter(Boolean))].map(m => <option key={m} value={m}>{m}</option>)}<option value="__new">➕ New payment mode…</option></select>
    <input type="number" className="pa" min="0" step="0.01" inputMode="decimal" value={p.amount} placeholder="Amount" onChange={e => setPay(w, i, { amount: e.target.value })} />
    <input className="pr" value={p.ref || ''} placeholder="Customer / ref / cheque no. (optional)" onChange={e => setPay(w, i, { ref: e.target.value })} />
    <button type="button" className="icon-btn red" title="Remove this payment" data-act="pay-del" onClick={() => set({ [payKey(w)]: list.filter((_, j) => j !== i) })}><Icon n="x" s={15} /></button></div>)
    : <div className="hint" style={{ margin: '2px 0 10px' }}>No bank transfer, POS or cheque {w === 'c' ? 'collections' : 'payments'}. Click “Add payment” to add one.</div>}</div>; };
  const save = () => {
    if (Math.abs(un) >= 0.005 && !confirm(`Cash + Credit + other payments (${fmtN(V.total - un)}) do not add up to TOTAL SALES (${fmtN(V.total)}).\n\nSave anyway?`)) return;
    if (Math.abs(cun) >= 0.005 && !confirm(`Cash + other payments (${fmtN(V.collTotal - cun)}) do not add up to TOTAL CREDIT COLLECTION (${fmtN(V.collTotal)}).\n\nSave anyway?`)) return;
    const old = DB.vanDays.find(x => x.date === d);
    const rec = vanNorm({ ...V, id: old ? old.id : uid(), date: d, counted: f.autoCount || f.counted === '' ? '' : num(f.counted), notes: f.notes.trim(), updatedAt: Date.now() });
    if (carried != null) rec.opening = carried;
    rec.final = vanFinal(rec);
    const n = commit(d0 => { const o = d0.vanDays.find(x => x.date === d); if (o) d0.vanDays[d0.vanDays.indexOf(o)] = rec; else d0.vanDays.push(rec); });
    const cd = hasVal(rec.counted) ? r2(num(rec.counted) - rec.final) : 0;
    toast((Math.abs(cd) >= 0.005 ? '⚠ Cash ' + (cd < 0 ? 'short ' : 'excess ') + fmtN(Math.abs(cd)) + ' · ' : '') + 'Van cash sheet saved · Final balance ' + money(rec.final) + cascade(n), Math.abs(cd) >= 0.005 ? 'err' : 'ok');
  };
  const del = () => { if (!confirm('Delete the van cash sheet for ' + nice(d) + '? (Customer bills are kept. Later days will take their cash in hand from the day before.)')) return; const n = commit(d0 => { d0.vanDays = d0.vanDays.filter(x => x.date !== d); }); toast('Cash sheet deleted' + cascade(n)); };
  const useBills = () => { set({ total: String(billsTotal) }); toast('TOTAL SALES set to the bills total — check credit and other payments, then Save'); };
  const autoLink = w => <>✎ Typed by you · <a href="#" className="lnk autolink" data-act="cash-auto" onClick={e => { e.preventDefault(); set(w === 'c' ? { autoCCash: true } : { autoCash: true }); }}>Calculate automatically</a></>;
  return <div className="card">
    <div className="card-head"><h3><Icon n="wallet" s={18} /> Van daily cash sheet</h3><span className="muted small">{nice(d)}</span></div>
    <div className="sec-title">Daily total sales</div>
    <label className="big-total">TOTAL SALES<input type="number" inputMode="decimal" step="0.01" min="0" id="vs-total" value={f.total} placeholder="0.00" onChange={e => set({ total: e.target.value })} />
      <span className="hint">{bills.length ? <>Customer bills total for this day: <b>{fmtN(billsTotal)}</b> · <a href="#" className="lnk" data-act="van-usebills" onClick={e => { e.preventDefault(); useBills(); }}>use this</a></> : 'The whole day’s sales. Leave empty to add up the parts below.'}</span></label>
    <div className="subsales">
      <div className="sub-head">How the total was paid</div>
      <div className="sheet-grid">
        <MoneyField id="vs-scash" label="Cash sales" value={salesCash} onChange={v => set({ salesCash: v, autoCash: false })} hint={<span id="vs-scash-hint">{f.autoCash ? (typed ? '⚡ Auto: Total − Credit − other payments. Type here to change it.' : 'Paid in cash') : autoLink('s')}</span>} />
        <MoneyField id="vs-credit" label="Credit sales" value={f.credit} onChange={v => set({ credit: v })} hint="Not paid yet" />
      </div>
      <div className="sub-head" style={{ marginTop: 14 }}>Bank Transfer / POS / Cheque <span className="hint" style={{ textTransform: 'none', letterSpacing: 0 }}>— one line per payment</span></div>
      {Pays({ w: 's' })}
      <button type="button" className="btn ghost sm" data-act="pay-add" data-w="s" onClick={() => addPay('s')}><Icon n="plus" s={14} /> Add payment</button>
      <div id="vs-alloc">{!typed ? <div className="okline">TOTAL SALES will be {fmtN(V.total)} (Cash + Credit + other payments){mlist ? ' · ' + mlist : ''}</div>
        : Math.abs(un) < 0.005 ? <div className="okline">Cash {fmtN(V.salesCash)} + Credit {fmtN(V.credit)} + Other {fmtN(V.salesBank)} = Total {fmtN(V.total)} ✓{mlist && <><br />{mlist}</>}</div>
          : <div className="warnline">Cash + Credit + other payments = {fmtN(V.total - un)}, but TOTAL SALES is {fmtN(V.total)} — {un > 0 ? 'not allocated' : 'over by'} {fmtN(Math.abs(un))}. <a href="#" className="lnk" data-act="pay-fillcash" onClick={e => { e.preventDefault(); set({ autoCash: true }); }}>{un > 0 ? 'Put the rest in Cash' : 'Adjust Cash to match'}</a>{un < 0 && num(salesCash) + un < 0 ? ' (cash would go below zero — check the other amounts)' : ''}</div>}</div>
    </div>
    <div className="sec-title">Credit collection (old credit received today)</div>
    <label className="big-total">TOTAL CREDIT COLLECTION<input type="number" inputMode="decimal" step="0.01" min="0" id="vs-ctotal" value={f.collTotal} placeholder="0.00" onChange={e => set({ collTotal: e.target.value })} />
      <span className="hint">All old credit received today. Leave empty to add up the parts below.</span></label>
    <div className="subsales">
      <div className="sub-head">How it was received</div>
      <div className="sheet-grid">
        <MoneyField id="vs-ccash" label="Cash collection" value={collCash} onChange={v => set({ collCash: v, autoCCash: false })} hint={<span id="vs-ccash-hint">{f.autoCCash ? (ctyped ? '⚡ Auto: Total collection − other payments. Type here to change it.' : 'Received in cash — goes into cash in hand') : autoLink('c')}</span>} />
      </div>
      <div className="sub-head" style={{ marginTop: 14 }}>Bank Transfer / POS / Cheque <span className="hint" style={{ textTransform: 'none', letterSpacing: 0 }}>— one line per payment</span></div>
      {Pays({ w: 'c' })}
      <button type="button" className="btn ghost sm" data-act="pay-add" data-w="c" onClick={() => addPay('c')}><Icon n="plus" s={14} /> Add payment</button>
      <div id="vs-calloc">{!ctyped ? <div className="okline">TOTAL CREDIT COLLECTION will be {fmtN(V.collTotal)} (Cash + other payments){cmlist ? ' · ' + cmlist : ''}</div>
        : Math.abs(cun) < 0.005 ? <div className="okline">Cash {fmtN(V.collCash)} + Other {fmtN(V.collOther)} = Total {fmtN(V.collTotal)} ✓{cmlist && <><br />{cmlist}</>}</div>
          : <div className="warnline">Cash + other payments = {fmtN(V.collTotal - cun)}, but TOTAL CREDIT COLLECTION is {fmtN(V.collTotal)} — {cun > 0 ? 'not allocated' : 'over by'} {fmtN(Math.abs(cun))}. <a href="#" className="lnk" data-act="pay-fillcash" onClick={e => { e.preventDefault(); set({ autoCCash: true }); }}>{cun > 0 ? 'Put the rest in Cash' : 'Adjust Cash to match'}</a></div>}</div>
    </div>
    <div className="sec-title">Cash in hand</div>
    <div className="sheet-grid">
      <label>Cash in hand (opening)<input type="number" inputMode="decimal" step="0.01" min="0" id="vs-opening" value={carried != null ? String(carried) : f.opening} placeholder="0.00" readOnly={carried != null} className={carried != null ? 'locked' : ''} onChange={e => set({ opening: e.target.value })} />
        <span className="hint" id="vs-openhint">{carried == null ? 'Cash at the start of the day (first saved day — type it here)' : `🔗 Carried from ${short(prev.date)} (${hasVal(prev.counted) ? 'actual cash counted' : 'final balance'}). Updates automatically when earlier days change. To change it, edit ${short(prev.date)}.`}</span></label>
      <MoneyField id="vs-expenses" label="Expenses" value={f.expenses} onChange={v => set({ expenses: v })} hint="Fuel, salary advance, etc." />
      <MoneyField id="vs-deposit" label="Cash deposited to bank" value={f.deposit} onChange={v => set({ deposit: v })} />
      <MoneyField id="vs-counted" label="Actual cash counted" value={countedShown} onChange={v => set({ counted: v, autoCount: v === '' })}
        hint={<span id="vs-counted-hint">{f.autoCount ? '⚡ Auto: the cash you should have. Count the cash and type the real amount if it is different.' : <>✎ Counted by you · <a href="#" className="lnk autolink" data-act="count-auto" onClick={e => { e.preventDefault(); set({ autoCount: true }); }}>Use expected amount ({fmtN(fin)})</a></>}</span>} />
    </div>
    <div className="calc-row">
      <div className="calc blue"><small>Total sales</small><b id="vs-total-out">{money(V.total)}</b><em id="vs-total-split">Cash {fmtN(V.salesCash)} · Credit {fmtN(V.credit)} · Other {fmtN(V.salesBank)}</em></div>
      <div className="calc"><small>Credit collection</small><b id="vs-coll-out">{money(V.collection)}</b><em id="vs-coll-split">Cash {fmtN(V.collCash)} · Other {fmtN(V.collOther)}</em></div>
      <div className="calc violet"><small>Final balance in hand (cash)</small><b id="vs-final">{money(fin)}</b><em>Opening + Cash sales + Cash collection − Expenses − Deposit</em></div>
      <div className={'calc ' + cs.cls} id="vs-diffbox"><small>Counted vs balance</small><b id="vs-diff">{cs.val}</b><em id="vs-diffnote">{cs.note}</em></div>
    </div>
    <div id="vs-warn">{billsTotal > 0 && Math.abs(billsTotal - V.total) > 0.005 && <div className="warnline">TOTAL SALES ({fmtN(V.total)}) is different from the customer bills total ({fmtN(billsTotal)}). <a href="#" className="lnk" data-act="van-usebills" onClick={e => { e.preventDefault(); useBills(); }}>Use bills total</a></div>}</div>
    {later > 0 && <div className="note">{later} later day{later === 1 ? '' : 's'} saved after this date. Saving here updates their cash in hand automatically.</div>}
    <label style={{ marginTop: 12 }}>Notes<textarea id="vs-notes" rows="2" placeholder="Optional" value={f.notes} onChange={e => set({ notes: e.target.value })} /></label>
    <div className="actions" style={{ marginTop: 14 }}><button className="btn primary" data-act="vansheet-save" onClick={save}><Icon n="check" s={16} /> Save cash sheet</button>{sheet && <button className="btn danger" data-act="vansheet-del" onClick={del}><Icon n="trash" s={16} /> Delete sheet</button>}</div>
  </div>;
}

function vanView(id) {
  const v = DB.vanSales.find(x => x.id === id);
  openModal(<Modal title={'Van Bill · ' + nice(v.date)} wide hideSave cancelText="Close">
    <div className="row wrap" style={{ marginBottom: 14 }}><span className="badge van">VAN</span><b>{v.customerName}</b><span className="badge pct">Profit {+num(v.profitPct).toFixed(2)}%</span></div>
    <ItemsTable items={v.items} />
    <div className="sumbox"><div className="g1"><small>Total sale</small><b>{money(v.total)}</b></div><div className="g2"><small>Profit</small><b>{money(v.profit)}</b></div><div className="g3"><small>Items</small><b>{(v.items || []).length}</b></div></div>
    {v.notes && <p className="muted"><b>Notes:</b> {v.notes}</p>}
  </Modal>);
}
export function vanModal(id) {
  const v = id ? DB.vanSales.find(x => x.id === id) : { date: S.vanDate, customerId: '', profitPct: num(DB.settings.vanProfit), items: [], notes: '' };
  openModal(<BillForm key={Math.random()} id={id} v={v} />);
}
function BillForm({ id, v }) {
  const [date, setDate] = useState(v.date), [cid, setCid] = useState(v.customerId || ''), [pct, setPct] = useState(String(v.profitPct));
  const [lines, setLines] = useState(() => prepLines(v.items)), [notes, setNotes] = useState(v.notes || ''), [remember, setRemember] = useState(false);
  const [newOpen, setNewOpen] = useState(false), [nn, setNn] = useState(''), [np, setNp] = useState('');
  const c = cust(cid), total = linesTotals(lines, 'pct').net;
  const hint = c ? (hasVal(c.profitPct) ? `${c.name}'s special rate: ${c.profitPct}%` : `${c.name} uses the default ${DB.settings.vanProfit}%`) : `Default ${DB.settings.vanProfit}%`;
  const addCust = () => {
    const name = nn.trim(); if (!name) return toast('Type the customer name', 'err');
    const nc = { id: uid(), name, phone: '', area: '', profitPct: np === '' ? '' : num(np), updatedAt: Date.now() };
    commit(d0 => { d0.customers.push(nc); }); setCid(nc.id); setPct(String(custPct(nc))); setNewOpen(false); setNn(''); setNp(''); toast('Customer added');
  };
  const save = () => {
    const items = linesOut(lines, false); if (!items.length) return toast('Add at least one product with a quantity.', 'err');
    const p = num(pct), t = sum(items, 'amount'), cc = cust(cid);
    const rec = { id: id || uid(), date: date || S.vanDate, customerId: cid, customerName: cc ? cc.name : 'General / walk-in', items, total: t, profitPct: p, profit: r2(t * p / 100), notes: notes.trim(), updatedAt: Date.now() };
    let fb = '';
    const n = commit(d0 => {
      const before = {}; [rec.date, v.date].forEach(dd => { if (dd) before[dd] = sum(d0.vanSales.filter(x => x.date === dd), 'total'); });
      if (id) d0.vanSales[d0.vanSales.findIndex(x => x.id === id)] = rec; else d0.vanSales.push(rec);
      const c0 = d0.customers.find(x => x.id === cid); if (remember && c0) { c0.profitPct = p; c0.updatedAt = Date.now(); }
      fb = followBills(d0, before);
    });
    closeModal(); setUI({ vanDate: rec.date }); toast('Bill saved · Profit ' + money(rec.profit) + fb + cascade(n));
  };
  return <Modal title={id ? 'Edit Van Bill' : 'New Van Bill'} wide onSave={save}>
    <div className="form-grid">
      <label>Date<DateInput id="v-date" value={date} onChange={setDate} /></label>
      <div className="fld">Customer<div className="row"><select id="v-cust" value={cid} onChange={e => { setCid(e.target.value); setPct(String(custPct(cust(e.target.value)))); }}><option value="">— General / walk-in —</option>{DB.customers.slice().sort(byName).map(c0 => <option key={c0.id} value={c0.id}>{c0.name}{hasVal(c0.profitPct) ? ' (' + c0.profitPct + '%)' : ''}</option>)}</select><button type="button" className="btn ghost sm" id="v-newc" onClick={() => setNewOpen(!newOpen)}><Icon n="plus" s={14} /> New</button></div></div>
      <label>Profit %<input type="number" id="v-pct" step="0.01" min="0" value={pct} onChange={e => setPct(e.target.value)} /><span className="hint" id="v-hint">{hint}</span></label>
    </div>
    {newOpen && <div id="v-newbox" className="inline-add"><input id="v-newname" placeholder="New customer name" value={nn} onChange={e => setNn(e.target.value)} autoFocus /><input id="v-newpct" type="number" step="0.01" min="0" placeholder={`Profit % (blank = ${DB.settings.vanProfit}%)`} value={np} onChange={e => setNp(e.target.value)} /><button type="button" className="btn mint sm" id="v-addc" onClick={addCust}>Add customer</button></div>}
    <label className="check"><input type="checkbox" id="v-remember" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember this profit % for this customer</label>
    <LineEditor lines={lines} setLines={setLines} kind="van" filter={x => prodAtType(x, 'van')} discMode="pct" />
    <div className="sumbox"><div className="g1"><small>Total sale</small><b id="v-total">{money(total)}</b></div><div className="g2"><small>Profit (<span id="v-pctl">{+num(pct).toFixed(2)}</span>%)</small><b id="v-profit">{money(r2(total * num(pct) / 100))}</b></div><div className="g3"><small>Items</small><b id="v-count">{lines.length}</b></div></div>
    <label>Notes<textarea id="v-notes" rows="2" placeholder="Optional" value={notes} onChange={e => setNotes(e.target.value)} /></label>
  </Modal>;
}
