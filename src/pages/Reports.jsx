// Reports: Profit & Loss, Purchases vs Sales, day-by-day details — all locations or one location.
import { DB, S, sum, r2, num, fmtN, nice, short, parseD, qtyFmt, rangeOf, reportData, plFor, pvsRows, pvsLocSheet, locSplit, plPeriodRows, locFigures, locDetailSheets, repLocs, repLocLabel, groupWord, modesUsed, kioskLocs, kioskFinal, vanFinal, locById, locName, pct, reportReport } from '../lib/core.js';
import { runExport } from '../lib/exports.js';
import { Icon, Stat, Empty, Cell, Thumb, money, RangeBar, ExportBtns, toast, setUI, useUI } from '../ui.jsx';
import { GroupBars, Donut, Legend, compactMoney } from '../charts.jsx';

const chartLabel = p => { const d = parseD(p.from); return S.repGroup === 'month' ? d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) : S.repGroup === 'year' ? String(d.getFullYear()) : short(p.from); };
const TABS = [['pl', 'Profit & Loss'], ['pvs', 'Purchases vs Sales'], ['det', 'Day-by-day details']];
const GROUPS = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']];

export default function Reports() {
  useUI();
  if (S.repLoc !== 'all' && S.repLoc !== 'van' && !locById(S.repLoc)) S.repLoc = 'all';
  const f = S.repFrom, t = S.repTo;
  return <>
    <RangeBar fromKey="repFrom" toKey="repTo" rangeOf={rangeOf} chipsInline />
    <div className="loc-tabs no-print"><button className={'loc ' + (S.repLoc === 'all' ? 'on' : '')} data-v="all" onClick={() => setUI({ repLoc: 'all' })}>📊 All locations</button>{repLocs().map(c => <button key={c.key} className={'loc ' + (S.repLoc === c.key ? 'on' : '')} data-v={c.key} onClick={() => setUI({ repLoc: c.key })}>{c.icon} {c.label}</button>)}</div>
    <div className="subbar no-print">
      <div className="seg">{TABS.map(([k, l]) => <button key={k} className={S.repTab === k ? 'on' : ''} data-v={k} onClick={() => setUI({ repTab: k })}>{l}</button>)}</div>
      {S.repTab !== 'det' && <div className="seg">{GROUPS.map(([k, l]) => <button key={k} className={S.repGroup === k ? 'on' : ''} data-v={k} onClick={() => setUI({ repGroup: k })}>{l}</button>)}</div>}
      <div className="spacer" /><ExportBtns onExport={fmt => runExport(reportReport(), fmt, toast)} /><button className="btn ghost sm" onClick={() => window.print()}><Icon n="print" s={14} /> Print</button>
    </div>
    <div className="print-only print-head"><h1>{DB.settings.company}</h1><p>{TABS.find(x => x[0] === S.repTab)[1]} · {repLocLabel()} · {nice(f)} – {nice(t)} · printed {new Date().toLocaleString('en-GB')}</p></div>
    {S.repTab === 'pvs' ? (S.repLoc === 'all' ? <PvsAll /> : <PvsLoc />) : S.repTab === 'det' ? (S.repLoc === 'all' ? <DetailsAll /> : <DetailsLoc />) : <PL />}
  </>;
}

export function Sheet({ sh, extra }) {
  const f = sh.fmt || [];
  const c = (v, i) => v === '' || v == null ? <span className="zero">–</span> : f[i] === 'date' ? <b>{nice(v)}</b> : f[i] === 'money' ? <Cell v={v} /> : f[i] === 'qty' ? qtyFmt(v) : String(v);
  const al = i => f[i] && f[i] !== 'text' && f[i] !== 'date' ? 'r' : '';
  return <div className="card"><div className="card-head"><h3>{sh.name}</h3>{extra}</div>{sh.rows.length ? <div className="table-wrap"><table className="tbl rep"><thead><tr>{sh.head.map((h, i) => <th key={i} className={al(i)}>{h}</th>)}</tr></thead><tbody>
    {sh.rows.map((r, j) => <tr key={j}>{r.map((v, i) => <td key={i} className={al(i)}>{c(v, i)}</td>)}</tr>)}</tbody>
    {sh.foot && <tfoot><tr>{sh.foot.map((v, i) => <td key={i} className={al(i)}>{typeof v === 'number' ? (f[i] === 'qty' ? qtyFmt(v) : fmtN(v)) : String(v)}</td>)}</tr></tfoot>}</table></div> : <Empty t="Nothing in this period" s="" e="📅" />}</div>;
}

function DetailsLoc() {
  const f = S.repFrom, t = S.repTo, key = S.repLoc, F = locFigures(f, t, key), sheets = locDetailSheets(f, t, key), isVan = key === 'van';
  const K = isVan ? [] : DB.kiosk.filter(k => k.locationId === key && k.date >= f && k.date <= t).sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <div className="stats">
      <Stat label={repLocLabel() + ' · sales'} value={money(F.sales)} sub={isVan ? 'Cash ' + fmtN(F.cash) + ' · Credit ' + fmtN(F.credit) + ' · Other ' + fmtN(F.bank) : 'Cash ' + fmtN(F.cash) + ' · Card ' + fmtN(F.card)} c="#8b5cf6" />
      <Stat label="Purchases" value={money(F.purch)} sub={nice(f) + (f === t ? '' : ' – ' + short(t))} c="#ff9a3c" />
      {isVan ? <Stat label="Van profit (customer %)" value={money(F.profit)} sub={'Expenses ' + fmtN(F.exp)} c="#10b981" /> : <Stat label="Expenses" value={money(F.exp)} sub={'Deposited ' + fmtN(F.deposit)} c="#f59e0b" />}
      {isVan ? <Stat label="Bank deposits" value={money(F.deposit)} sub={'Collected ' + fmtN(F.collection)} c="#ec4899" /> : <Stat label="Final balance" value={K.length ? money(kioskFinal(K[0])) : '—'} sub={K.length ? 'On ' + nice(K[0].date) : 'No days entered'} c="#4f7cff" />}
    </div>
    {sheets.map((sh, i) => <Sheet key={i} sh={sh} />)}
  </>;
}

function PvsAll() {
  const P = pvsRows(), vp = sum(P, 'vp'), kp = sum(P, 'kp'), vs = sum(P, 'vs'), ks = sum(P, 'ks'), diff = vs + ks - vp - kp;
  return <>
    <div className="stats">
      <Stat label="Total purchases" value={money(vp + kp)} sub={'Van ' + fmtN(vp) + ' · Kiosk ' + fmtN(kp)} c="#ff9a3c" />
      <Stat label="Total sales" value={money(vs + ks)} sub={'Van ' + fmtN(vs) + ' · Kiosk ' + fmtN(ks)} c="#8b5cf6" />
      <Stat label="Sales − Purchases" value={money(diff)} sub="Positive = sold more than bought" c={diff >= 0 ? '#10b981' : '#ef4444'} />
      <Stat label="Sales ÷ Purchases" value={vp + kp ? ((vs + ks) / (vp + kp)).toFixed(2) + '×' : '—'} sub="For every 1 spent on stock" c="#4f7cff" />
    </div>
    <div className="card"><div className="card-head"><h3>Purchases vs Sales · by {groupWord()}</h3><Legend items={[['Purchases', '#ff9a3c'], ['Sales', '#8b5cf6']]} /></div>
      <GroupBars labels={P.map(chartLabel)} series={[{ name: 'Purchases', color: '#ff9a3c', values: P.map(p => p.vp + p.kp) }, { name: 'Sales', color: '#8b5cf6', values: P.map(p => p.vs + p.ks) }]} /></div>
    <div className="grid-eq">
      <div className="card"><h3>Purchases by location</h3><Donut slices={locSplit('purch')} center={['Purchases', compactMoney(vp + kp)]} /></div>
      <div className="card"><h3>Sales by location</h3><Donut slices={locSplit('sales')} center={['Sales', compactMoney(vs + ks)]} /></div>
    </div>
    <div className="card"><h3>Purchases vs Sales · table</h3><div className="table-wrap"><table className="tbl rep"><thead><tr><th>{S.repGroup === 'day' ? 'Date' : 'Period'}</th><th className="r">Van purchases</th><th className="r">Kiosk purchases</th><th className="r">Total purchases</th><th className="r">Van sales</th><th className="r">Kiosk sales</th><th className="r">Total sales</th><th className="r">Sales − Purchases</th></tr></thead><tbody>
      {P.map((p, i) => { const d = p.vs + p.ks - p.vp - p.kp; return <tr key={i}><td><b>{p.label}</b></td><td className="r"><Cell v={p.vp} /></td><td className="r"><Cell v={p.kp} /></td><td className="r b"><Cell v={p.vp + p.kp} /></td><td className="r"><Cell v={p.vs} /></td><td className="r"><Cell v={p.ks} /></td><td className="r b"><Cell v={p.vs + p.ks} /></td><td className={'r b ' + (d < 0 ? 'neg' : 'pos')}><Cell v={d} /></td></tr>; })}
    </tbody><tfoot><tr><td>Total</td><td className="r">{fmtN(vp)}</td><td className="r">{fmtN(kp)}</td><td className="r">{fmtN(vp + kp)}</td><td className="r">{fmtN(vs)}</td><td className="r">{fmtN(ks)}</td><td className="r">{fmtN(vs + ks)}</td><td className={'r ' + (diff < 0 ? 'neg' : 'pos')}>{fmtN(diff)}</td></tr></tfoot></table></div></div>
  </>;
}
function PvsLoc() {
  const P = pvsRows(), pu = sum(P, 'purch'), sa = sum(P, 'sales'), isVan = S.repLoc === 'van', c = (repLocs().find(x => x.key === S.repLoc) || {}).color || '#8b5cf6';
  const cash = sum(P, 'cash'), other = sum(P, isVan ? 'credit' : 'card'), bankpos = sum(P, 'bank');
  const paySlices = [{ label: 'Cash sales', value: cash, color: '#10b981' }, ...(isVan ? modesUsed(P).map((m, i) => ({ label: m, value: sum(P, p => p.vanModes[m] || 0), color: ['#6366f1', '#0ea5e9', '#a855f7', '#14b8a6', '#ec4899'][i % 5] })) : []), { label: isVan ? 'Credit sales' : 'Card sales', value: other, color: isVan ? '#f59e0b' : '#6366f1' }, ...(isVan ? [{ label: 'Not allocated', value: Math.max(0, sa - cash - other - bankpos), color: '#cbd5e1' }] : [])];
  return <>
    <div className="stats">
      <Stat label={repLocLabel() + ' · purchases'} value={money(pu)} sub={nice(S.repFrom) + ' – ' + short(S.repTo)} c="#ff9a3c" />
      <Stat label={repLocLabel() + ' · sales'} value={money(sa)} sub={'Cash ' + fmtN(cash) + (isVan ? ' · Credit ' + fmtN(other) + ' · Other ' + fmtN(bankpos) : ' · Card ' + fmtN(other))} c={c} />
      <Stat label="Sales − Purchases" value={money(sa - pu)} sub="Positive = sold more than bought" c={sa - pu >= 0 ? '#10b981' : '#ef4444'} />
      <Stat label="Sales ÷ Purchases" value={pu ? (sa / pu).toFixed(2) + '×' : '—'} sub="For every 1 spent on stock" c="#4f7cff" />
    </div>
    <div className="card"><div className="card-head"><h3>{repLocLabel()} · Purchases vs Sales by {groupWord()}</h3><Legend items={[['Purchases', '#ff9a3c'], ['Sales', c]]} /></div>
      <GroupBars labels={P.map(chartLabel)} series={[{ name: 'Purchases', color: '#ff9a3c', values: P.map(p => p.purch) }, { name: 'Sales', color: c, values: P.map(p => p.sales) }]} /></div>
    <div className="grid-eq">
      <div className="card"><h3>Purchases vs Sales</h3><Donut slices={[{ label: 'Purchases', value: pu, color: '#ff9a3c' }, { label: 'Sales', value: sa, color: c }]} center={[repLocLabel(), compactMoney(sa)]} /></div>
      <div className="card"><h3>How sales were paid</h3><Donut slices={paySlices} center={['Sales', compactMoney(sa)]} /></div>
    </div>
    <Sheet sh={pvsLocSheet(P)} />
  </>;
}
function PL() {
  const f = S.repFrom, t = S.repTo, PLd = plFor(f, t);
  const single = S.repLoc !== 'all', cols = single ? [PLd.cols.find(c => c.key === S.repLoc)] : PLd.cols, T = single ? PLd.by[S.repLoc] : PLd.total;
  const keys = single ? [S.repLoc] : [...PLd.cols.map(c => c.key), 'total'];
  const P = plPeriodRows(), noStock = !T.openUsed.length && !T.closeUsed.length;
  const colVal = (c, k) => c === 'total' ? PLd.total[k] : PLd.by[c][k];
  const Row = ({ label, k, cls = '' }) => <tr className={cls}><td>{label}</td>{keys.map(c => { const v = colVal(c, k); return <td key={c} className={'r ' + (k === 'net' || k === 'gross' ? (v < 0 ? 'neg' : 'pos') : '')}>{fmtN(v)}</td>; })}</tr>;
  return <>
    <div className="stats">
      <Stat label={single ? repLocLabel() + ' · sales' : 'Total sales'} value={money(T.sales)} sub={single ? nice(f) + ' – ' + short(t) : 'Van ' + fmtN(PLd.van.sales) + ' · Kiosks ' + fmtN(PLd.kiosk.sales)} c="#8b5cf6" />
      <Stat label="Cost of goods sold" value={money(T.cogs)} sub="Opening + Purchases − Closing" c="#ff9a3c" />
      <Stat label="Gross profit" value={money(T.gross)} sub={'Margin ' + pct(T.gross, T.sales)} c={T.gross >= 0 ? '#10b981' : '#ef4444'} />
      <Stat label="Expenses" value={money(T.exp)} sub={single ? 'From the ' + (S.repLoc === 'van' ? 'van' : 'kiosk') + ' cash sheets' : 'From van & kiosk cash sheets'} c="#f59e0b" />
      <Stat label={T.net >= 0 ? 'Net profit' : 'Net loss'} value={money(T.net)} sub={'Net margin ' + pct(T.net, T.sales)} c={T.net >= 0 ? '#059669' : '#dc2626'} />
    </div>
    <div className="grid2">
      <div className="card"><div className="card-head"><h3>Profit &amp; Loss statement{single ? ' · ' + repLocLabel() : ''}</h3><span className="muted small">{nice(f)} – {nice(t)}</span></div>
        <div className="table-wrap"><table className="tbl pl-tbl"><thead><tr><th />{cols.map(c => <th key={c.key} className="r">{c.icon} {c.label}</th>)}{!single && <th className="r">Total</th>}</tr></thead><tbody>
          <Row label="Sales" k="sales" cls="tot" /><Row label="Opening stock (at cost)" k="open" cls="sub" /><Row label="+ Purchases" k="purch" cls="sub" /><Row label="− Closing stock (at cost)" k="close" cls="sub" />
          <Row label="Cost of goods sold" k="cogs" cls="tot" /><Row label="Gross profit" k="gross" cls="tot" /><Row label="− Expenses" k="exp" cls="sub" /><Row label={T.net >= 0 ? 'Net profit' : 'Net loss'} k="net" cls="net" />
          <tr><td>Net margin</td>{cols.map(c => <td key={c.key} className="r">{pct(PLd.by[c.key].net, PLd.by[c.key].sales)}</td>)}{!single && <td className="r b">{pct(T.net, T.sales)}</td>}</tr>
        </tbody></table></div>
        {noStock ? <div className="note warn">No stock counts cover this period, so cost of goods sold = purchases. Enter <b>Opening &amp; Closing Stock</b> each month for an accurate profit.</div>
          : <div className="note"><b>Stock counts used</b><br />Opening: {T.openUsed.join(', ') || 'none — treated as 0'}<br />Closing: {T.closeUsed.join(', ') || 'none — treated as 0'}</div>}
        {(S.repLoc === 'all' || S.repLoc === 'van') && <div className="note">For reference — van profit by customer % (from van bills): <b>{money(PLd.vanBillProfit)}</b>.</div>}
      </div>
      <div className="card"><h3>Where the sales money went</h3>
        <Donut slices={[{ label: 'Cost of goods sold', value: Math.max(0, T.cogs), color: '#ff9a3c' }, { label: 'Expenses', value: Math.max(0, T.exp), color: '#f43f5e' }, { label: 'Net profit', value: Math.max(0, T.net), color: '#10b981' }]} center={['Sales', compactMoney(T.sales)]} />
        {T.net < 0 && <div className="note warn">Costs were higher than sales in this period — net loss of <b>{money(-T.net)}</b>.</div>}
        {!single && <><h3 style={{ marginTop: 22 }}>Net profit by location</h3>
          <Donut slices={PLd.cols.map(c => ({ label: c.label, value: Math.max(0, PLd.by[c.key].net), color: c.color }))} center={['Net profit', compactMoney(T.net)]} />
          {PLd.cols.some(c => PLd.by[c.key].net < 0) && <div className="note warn">Loss in this period: {PLd.cols.filter(c => PLd.by[c.key].net < 0).map(c => c.label + ' (' + fmtN(PLd.by[c.key].net) + ')').join(', ')}</div>}</>}
      </div>
    </div>
    <div className="card"><div className="card-head"><h3>{single ? repLocLabel() + ' · ' : ''}Sales, costs &amp; profit · by {groupWord()}</h3><Legend items={[['Sales', '#8b5cf6'], ['Cost of goods + expenses', '#ff9a3c'], ['Net profit', '#10b981']]} /></div>
      <GroupBars labels={P.map(chartLabel)} series={[{ name: 'Sales', color: '#8b5cf6', values: P.map(p => p.pl.sales) }, { name: 'Costs', color: '#ff9a3c', values: P.map(p => r2(p.pl.cogs + p.pl.exp)) }, { name: 'Net profit', color: '#10b981', negColor: '#ef4444', values: P.map(p => p.pl.net) }]} />
      {S.repGroup !== 'month' && S.repGroup !== 'year' && <div className="note">Tip: profit per {groupWord()} counts stock bought that {groupWord()} as a cost. Choose <b>Monthly</b> to match your month-end stock for the most accurate picture.</div>}
      <div className="table-wrap" style={{ marginTop: 14 }}><table className="tbl rep"><thead><tr><th>{S.repGroup === 'day' ? 'Date' : 'Period'}</th><th className="r">Sales</th><th className="r">Purchases</th><th className="r">Cost of goods</th><th className="r">Gross profit</th><th className="r">Expenses</th><th className="r">Net profit</th></tr></thead><tbody>
        {P.map((p, i) => <tr key={i}><td><b>{p.label}</b></td><td className="r"><Cell v={p.pl.sales} /></td><td className="r"><Cell v={p.pl.purch} /></td><td className="r"><Cell v={p.pl.cogs} /></td><td className={'r ' + (p.pl.gross < 0 ? 'neg' : '')}><Cell v={p.pl.gross} /></td><td className="r"><Cell v={p.pl.exp} /></td><td className={'r b ' + (p.pl.net < 0 ? 'neg' : 'pos')}><Cell v={p.pl.net} /></td></tr>)}
      </tbody></table></div>
    </div>
  </>;
}
function DetailsAll() {
  const f = S.repFrom, t = S.repTo, R = reportData(f, t), T = R.totals;
  const vanRows = R.rows.filter(r => r.hasVanSheet || r.vanSales);
  const kRows = DB.kiosk.filter(k => k.date >= f && k.date <= t).sort((a, b) => a.date.localeCompare(b.date) || locName(a.locationId).localeCompare(locName(b.locationId)));
  const lastPer = kioskLocs().map(l => ({ l, k: DB.kiosk.filter(x => x.locationId === l.id && x.date >= f && x.date <= t).sort((a, b) => b.date.localeCompare(a.date))[0] })).filter(x => x.k);
  const small = { display: 'block', fontSize: 10.5 };
  return <>
    <div className="stats">
      <Stat label="Total sales" value={money(T.vanSales + T.kioskSales)} sub={nice(f) + (f === t ? '' : ' – ' + nice(t))} c="#8b5cf6" />
      <Stat label="Van sales" value={money(T.vanSales)} sub={'Credit ' + fmtN(T.vanCredit) + ' · Collected ' + fmtN(T.vanCollection)} c="#4f7cff" />
      <Stat label="Van profit" value={money(T.vanProfit)} sub={T.vanSales ? (T.vanProfit / T.vanSales * 100).toFixed(1) + '% of van sales' : ''} c="#10b981" />
      <Stat label="Kiosk sales" value={money(T.kioskSales)} sub={'Cash ' + fmtN(T.kioskCash) + ' · Card ' + fmtN(T.kioskCard)} c="#22c3a6" />
      <Stat label="Purchases" value={money(T.vanPurch + T.kioskPurch)} sub={'Van ' + fmtN(T.vanPurch) + ' · Kiosk ' + fmtN(T.kioskPurch)} c="#ff9a3c" />
      <Stat label="Bank deposits" value={money(T.vanDeposit + T.kioskDeposit)} sub={'Van ' + fmtN(T.vanDeposit) + ' · Kiosk ' + fmtN(T.kioskDeposit)} c="#ec4899" />
    </div>
    <div className="card"><div className="card-head"><h3>Date-wise summary</h3><span className="muted small">{R.rows.length} day{R.rows.length === 1 ? '' : 's'} with entries</span></div>
      {R.rows.length ? <div className="table-wrap"><table className="tbl rep"><thead><tr><th>Date</th><th className="r">Van purchase</th><th className="r">Kiosk purchase</th><th className="r">Van sales</th><th className="r">Van profit</th><th className="r">Kiosk sales</th><th className="r">Total sales</th></tr></thead><tbody>
        {R.rows.map(r => <tr key={r.date}><td><b>{nice(r.date)}</b></td><td className="r"><Cell v={r.vanPurch} /></td><td className="r"><Cell v={r.kioskPurch} /></td><td className="r"><Cell v={r.vanSales} /></td><td className="r pos"><Cell v={r.vanProfit} /></td><td className="r"><Cell v={r.kioskSales} /></td><td className="r b"><Cell v={r.vanSales + r.kioskSales} /></td></tr>)}
      </tbody><tfoot><tr><td>Total</td><td className="r">{fmtN(T.vanPurch)}</td><td className="r">{fmtN(T.kioskPurch)}</td><td className="r">{fmtN(T.vanSales)}</td><td className="r pos">{fmtN(T.vanProfit)}</td><td className="r">{fmtN(T.kioskSales)}</td><td className="r">{fmtN(T.vanSales + T.kioskSales)}</td></tr></tfoot></table></div>
        : <Empty t="No entries in this period" s="Choose another date range above." e="📅" />}
    </div>
    <div className="card"><div className="card-head"><h3>🚚 Van cash sheet · date-wise</h3>{R.lastVan && <span className="muted small">Closing balance on {short(R.lastVan.date)}: <b>{money(vanFinal(R.lastVan))}</b></span>}</div>
      {vanRows.length ? <div className="table-wrap"><table className="tbl rep"><thead><tr><th>Date</th><th className="r">Opening cash</th><th className="r">Total sales</th><th className="r">Cash sales</th><th className="r">Credit sales</th><th className="r">Bank/POS/Cheque</th><th className="r">Credit collection</th><th className="r">Expenses</th><th className="r">Bank deposit</th><th className="r">Final balance</th><th className="r">Profit</th></tr></thead><tbody>
        {vanRows.map(r => <tr key={r.date}><td><b>{nice(r.date)}</b></td><td className="r">{r.hasVanSheet ? <Cell v={r.vanOpening} /> : <span className="zero">no sheet</span>}</td>
          <td className="r b"><Cell v={r.vanSales} />{Math.abs(r.vanUnalloc) >= 0.005 && <small style={{ ...small, color: '#b45309' }}>{fmtN(r.vanUnalloc)} not allocated</small>}</td><td className="r"><Cell v={r.vanSalesCash} /></td><td className="r"><Cell v={r.vanCredit} /></td>
          <td className="r"><Cell v={r.vanSalesBank} />{Object.keys(r.vanModes).length > 0 && <small className="muted" style={small}>{Object.entries(r.vanModes).map(([m, a]) => m + ' ' + fmtN(a)).join(' · ')}</small>}</td>
          <td className="r"><Cell v={r.vanCollection} />{!!r.vanCollection && <small className="muted" style={small}>Cash {fmtN(r.vanCollCash)}{Object.entries(r.vanCollModes).map(([m, a]) => ' · ' + m + ' ' + fmtN(a)).join('')}</small>}</td>
          <td className="r"><Cell v={r.vanExpenses} /></td><td className="r"><Cell v={r.vanDeposit} /></td><td className="r b">{r.hasVanSheet ? fmtN(r.vanFinal) : <span className="zero">–</span>}</td><td className="r pos"><Cell v={r.vanProfit} /></td></tr>)}
      </tbody><tfoot><tr><td>Total</td><td /><td className="r">{fmtN(T.vanSales)}</td><td className="r">{fmtN(T.vanSalesCash)}</td><td className="r">{fmtN(T.vanCredit)}</td><td className="r">{fmtN(T.vanSalesBank)}</td><td className="r">{fmtN(T.vanCollection)}</td><td className="r">{fmtN(T.vanExpenses)}</td><td className="r">{fmtN(T.vanDeposit)}</td><td /><td className="r pos">{fmtN(T.vanProfit)}</td></tr></tfoot></table></div>
        : <Empty t="No van entries in this period" s="" e="🚚" />}
    </div>
    <div className="card"><div className="card-head"><h3>🏪 Kiosks · date-wise</h3>{lastPer.length > 0 && <span className="muted small">Closing balance: {lastPer.map((x, i) => <span key={x.l.id}>{i ? ' · ' : ''}{x.l.name} <b>{fmtN(kioskFinal(x.k))}</b> ({short(x.k.date)})</span>)}</span>}</div>
      {kRows.length ? <div className="table-wrap"><table className="tbl rep"><thead><tr><th>Date</th><th>Kiosk</th><th className="r">Cash in hand</th><th className="r">Cash sales</th><th className="r">Card sales</th><th className="r">Total sales</th><th className="r">Expenses</th><th className="r">Deposited</th><th className="r">Final balance</th></tr></thead><tbody>
        {kRows.map(k => <tr key={k.id}><td><b>{nice(k.date)}</b></td><td>{locName(k.locationId)}</td><td className="r"><Cell v={k.opening} /></td><td className="r"><Cell v={k.cash} /></td><td className="r"><Cell v={k.card} /></td><td className="r b"><Cell v={num(k.cash) + num(k.card)} /></td><td className="r"><Cell v={k.expenses} /></td><td className="r"><Cell v={k.deposit} /></td><td className="r b">{fmtN(kioskFinal(k))}</td></tr>)}
      </tbody><tfoot><tr><td>Total</td><td /><td /><td className="r">{fmtN(T.kioskCash)}</td><td className="r">{fmtN(T.kioskCard)}</td><td className="r">{fmtN(T.kioskSales)}</td><td className="r">{fmtN(T.kioskExpenses)}</td><td className="r">{fmtN(T.kioskDeposit)}</td><td /></tr></tfoot></table></div>
        : <Empty t="No kiosk entries in this period" s="" e="🏪" />}
    </div>
    <div className="grid-eq">
      <div className="card"><h3>Product-wise quantities</h3>
        {R.prodRows.length ? <><div className="table-wrap"><table className="tbl"><thead><tr><th>Product</th><th className="r">Bought (van/kiosk)</th><th className="r">Sold van</th><th className="r">Sold kiosk</th><th className="r">Sales value</th></tr></thead><tbody>
          {R.prodRows.map((p, i) => <tr key={i}><td><div className="pcell"><Thumb p={p.p || p} size={30} /><div><b>{p.name}</b><small>{p.code || ''}</small></div></div></td><td className="r">{+p.pv.toFixed(2)} / {+p.pk.toFixed(2)}</td><td className="r">{+p.sv.toFixed(2)}</td><td className="r">{+p.sk.toFixed(2)}</td><td className="r b"><Cell v={p.val} /></td></tr>)}
        </tbody></table></div><p className="hint">Sold quantities come from van bills and the optional kiosk item lists.</p></> : <Empty t="No product movement" s="" e="📦" />}
      </div>
      <div className="card"><h3>Van customer-wise sales &amp; profit</h3>
        {R.custRows.length ? <div className="table-wrap"><table className="tbl"><thead><tr><th>Customer</th><th className="r">Bills</th><th className="r">Sales</th><th className="r">Profit</th></tr></thead><tbody>
          {R.custRows.map(c => <tr key={c.name}><td><b>{c.name}</b></td><td className="r">{c.bills}</td><td className="r">{fmtN(c.sales)}</td><td className="r b pos">{fmtN(c.profit)}</td></tr>)}
        </tbody><tfoot><tr><td>Total</td><td className="r">{sum(R.custRows, 'bills')}</td><td className="r">{fmtN(sum(R.custRows, 'sales'))}</td><td className="r pos">{fmtN(sum(R.custRows, 'profit'))}</td></tr></tfoot></table></div> : <Empty t="No customer bills" s="" e="🧾" />}
      </div>
    </div>
  </>;
}
