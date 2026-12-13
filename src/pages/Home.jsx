// Home dashboard: any date range, all locations.
import { DB, S, reportData, plFor, rangeOf, nice, short, kioskLocs, locColor, locFigures, cashAt, sum, r2, fmtN, periods } from '../lib/core.js';
import { ICECREAM_SVG } from '../lib/icons.js';
import { Icon, Thumb, Empty, Cell, money, RangeBar, useUI, setUI } from '../ui.jsx';
import { GroupBars, Legend } from '../charts.jsx';
import { nav } from '../App.jsx';
import { StorageCard } from './Settings.jsx';

const HQUICK = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['30', 'Last 30 days'], ['year', 'This year']];

export default function Home() {
  useUI();
  const f = S.homeFrom, t = S.homeTo, oneDay = f === t;
  const R = reportData(f, t), T = R.totals, PL = plFor(f, t);
  const on = k => { const [a, b] = rangeOf(k); return a === f && b === t; };
  const qName = (HQUICK.find(([k]) => on(k)) || [0, ''])[1];
  const rangeTxt = oneDay ? nice(f) : nice(f) + ' – ' + nice(t);
  const L = [{ key: 'van', label: 'Van', icon: '🚚', color: '#4f7cff' }, ...kioskLocs().map(l => ({ key: l.id, label: l.name, icon: '🏪', color: locColor(l) }))].map(c => ({ ...c, F: locFigures(f, t, c.key), P: PL.by[c.key] || {}, cash: cashAt(c.key, t) }));
  const cashTot = sum(L, r => r.cash ? r.cash.v : 0);
  const sales = r2(T.vanSales + T.kioskSales), purch = r2(T.vanPurch + T.kioskPurch);
  const nd = periods(f, t, 'day').length, g = nd <= 16 ? 'day' : nd <= 100 ? 'week' : 'month', P = periods(f, t, g);
  const series = L.map(r => ({ name: r.label, color: r.color, values: P.map(p => locFigures(p.from, p.to, r.key).sales) }));
  series.push({ name: 'Purchases', color: '#ff9a3c', values: P.map(p => { const x = reportData(p.from, p.to).totals; return r2(x.vanPurch + x.kioskPurch); }) });
  const top = R.prodRows.filter(p => p.sv + p.sk > 0).slice(0, 5);
  const topMax = Math.max(1, ...top.map(p => p.sv + p.sk));
  const h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const stockNote = (PL.total.openUsed.length || PL.total.closeUsed.length) ? '' : ' · no stock counts';
  const openReport = loc => { setUI({ repFrom: f, repTo: t, repLoc: loc, repTab: 'pl' }); nav('reports'); };
  const Tile = ({ page, icon, title, sub, gr, sh }) => <button className="tile" data-page={page} onClick={() => nav(page)} style={{ background: gr, boxShadow: `0 16px 30px -16px ${sh}` }}><span className="ti"><Icon n={icon} s={22} /></span><span><b>{title}</b><small>{sub}</small></span></button>;
  const Glass = ({ l, v, e }) => <div className="glass"><small>{l}</small><b>{v}</b><em>{e || ' '}</em></div>;
  const Mrow = ({ l, v, c, big }) => <div className={big ? 'big' : ''}><i style={{ background: c }} /><span>{l}</span><b>{v}</b></div>;
  const kn = kioskLocs().length;
  return <>
    <div className="home-range"><RangeBar fromKey="homeFrom" toKey="homeTo" rangeOf={rangeOf} quick={HQUICK} chipsInline /></div>
    <section className="hero">
      <div className="bub b1" /><div className="bub b2" /><div className="bub b3" />
      <div className="hero-text">
        <div className="eyebrow">{greet} · {qName ? qName + ' · ' : ''}{rangeTxt}</div>
        <h1>{DB.settings.company}</h1>
        <p className="sub">{DB.settings.subtitle} · All locations · Van + {kn} kiosk{kn === 1 ? '' : 's'}</p>
        <div className="hero-stats">
          <Glass l="Total sales" v={money(sales)} e={'Van ' + fmtN(T.vanSales) + ' · Kiosks ' + fmtN(T.kioskSales)} />
          <Glass l="Purchases" v={money(purch)} e={'Van ' + fmtN(T.vanPurch) + ' · Kiosks ' + fmtN(T.kioskPurch)} />
          <Glass l="Net profit" v={money(PL.total.net)} e={'After stock & expenses' + stockNote} />
          <Glass l={'Cash in hand · ' + short(t)} v={money(cashTot)} e={L.filter(r => r.cash).length + ' of ' + L.length + ' locations'} />
        </div>
      </div>
      <div className="hero-art" dangerouslySetInnerHTML={{ __html: ICECREAM_SVG }} />
    </section>
    <div className="tiles">
      <Tile page="purchases" icon="cart" title="Purchases" sub="Van & kiosk stock" gr="linear-gradient(135deg,#ffb03c,#ff5d8f)" sh="rgba(255,120,80,.8)" />
      <Tile page="van" icon="truck" title="Van Sales" sub="Cash sheet & profit" gr="linear-gradient(135deg,#4f7cff,#8b5cf6)" sh="rgba(79,124,255,.8)" />
      <Tile page="kiosk" icon="store" title="Kiosk Sales" sub="Cash, card & balance" gr="linear-gradient(135deg,#22c3a6,#0ea5e9)" sh="rgba(14,165,233,.8)" />
      <Tile page="reports" icon="chart" title="Reports" sub="Date-wise results" gr="linear-gradient(135deg,#a855f7,#ec4899)" sh="rgba(168,85,247,.8)" />
      <Tile page="products" icon="box" title="Products" sub={DB.products.length + ' item' + (DB.products.length === 1 ? '' : 's')} gr="linear-gradient(135deg,#fbbf24,#f97316)" sh="rgba(249,115,22,.8)" />
      <Tile page="stock" icon="warehouse" title="Opening & Closing Stock" sub="Stock worth by month" gr="linear-gradient(135deg,#fb7185,#e11d48)" sh="rgba(225,29,72,.75)" />
    </div>
    <div className="card" id="home-locs"><div className="card-head"><h3>All locations · {rangeTxt}</h3><span className="muted small">Tap a location to open its report</span></div>
      <div className="table-wrap"><table className="tbl home-tbl"><thead><tr><th>Location</th><th className="r">Sales</th><th className="r">Purchases</th><th className="r hide-m">Opening stock</th><th className="r hide-m">Closing stock</th><th className="r hide-m">Expenses</th><th className="r">Net profit</th><th className="r">Cash in hand</th></tr></thead><tbody>
        {L.map(r => <tr key={r.key} className="click" data-k={r.key} onClick={() => openReport(r.key)}>
          <td><b>{r.icon} {r.label}</b>{r.key === 'van'
            ? <small className="muted hide-m" style={{ display: 'block' }}>Bill profit {fmtN(T.vanProfit)} · credit {fmtN(T.vanCredit)} / collected {fmtN(T.vanCollection)}</small>
            : <small className="muted hide-m" style={{ display: 'block' }}>Cash {fmtN(r.F.cash)} · Card {fmtN(r.F.card)}</small>}</td>
          <td className="r b"><Cell v={r.F.sales} /></td><td className="r"><Cell v={r.F.purch} /></td><td className="r hide-m"><Cell v={r.P.open} /></td><td className="r hide-m"><Cell v={r.P.close} /></td><td className="r hide-m"><Cell v={r.P.exp} /></td>
          <td className={'r b ' + (r.P.net < 0 ? 'neg' : 'pos')}>{fmtN(r.P.net)}</td>
          <td className="r">{r.cash ? <>{fmtN(r.cash.v)}{r.cash.date !== t && <small className="muted" style={{ display: 'block' }}>sheet {short(r.cash.date)}</small>}</> : <span className="zero">–</span>}</td></tr>)}
      </tbody><tfoot><tr><td>Total</td><td className="r">{fmtN(sales)}</td><td className="r">{fmtN(purch)}</td><td className="r hide-m">{fmtN(PL.total.open)}</td><td className="r hide-m">{fmtN(PL.total.close)}</td><td className="r hide-m">{fmtN(PL.total.exp)}</td><td className="r">{fmtN(PL.total.net)}</td><td className="r">{fmtN(cashTot)}</td></tr></tfoot></table></div>
      <p className="muted small" style={{ margin: '10px 2px 0' }}>Net profit = Sales − (Opening stock + Purchases − Closing stock) − Expenses. Opening stock = closing stock of the previous month.</p>
    </div>
    <div className="grid2">
      <div className="card"><div className="card-head"><h3>Sales by location · {g === 'day' ? 'daily' : g === 'week' ? 'weekly' : 'monthly'}</h3><Legend items={series.map(x => [x.name, x.color])} /></div>
        <GroupBars labels={P.map(p => g === 'month' ? p.label : g === 'week' ? short(p.from) + '–' + short(p.to) : short(p.from))} series={series} /></div>
      <div className="card"><div className="card-head"><h3>Summary</h3><span className="muted small">{rangeTxt}</span></div>
        <div className="mrows">
          <Mrow l="Total sales" v={money(sales)} c="#8b5cf6" big />
          <Mrow l="Cost of goods sold" v={money(PL.total.cogs)} c="#ff9a3c" />
          <Mrow l="Gross profit" v={money(PL.total.gross)} c="#10b981" />
          <Mrow l="Expenses (all locations)" v={money(PL.total.exp)} c="#f43f5e" />
          <Mrow l="Net profit" v={money(PL.total.net)} c="#059669" big />
          <Mrow l="Stock worth · opening / closing" v={fmtN(PL.total.open) + ' / ' + fmtN(PL.total.close)} c="#e11d48" />
          <Mrow l="Van credit sales / collected" v={fmtN(T.vanCredit) + ' / ' + fmtN(T.vanCollection)} c="#f59e0b" />
          <Mrow l="Kiosk sales (cash / card)" v={fmtN(T.kioskCash) + ' / ' + fmtN(T.kioskCard)} c="#22c3a6" />
          <Mrow l="Bank deposits" v={fmtN(sum(L, r => r.F.deposit || 0))} c="#0ea5e9" />
        </div>
        <button className="btn ghost full" onClick={() => openReport('all')}>Open full report for these dates →</button>
      </div>
    </div>
    <div className="grid2">
      <div className="card"><h3>Best-selling products · {qName || 'selected dates'}</h3>
        {top.length ? <div className="toplist">{top.map((p, i) => <div key={i}><Thumb p={p.p || p} size={40} /><div className="nm"><b>{p.name}</b> <span className="muted small">{p.code || ''}</span><div className="bar" style={{ width: Math.max(6, (p.sv + p.sk) / topMax * 100) + '%' }} /></div><div className="r"><b>{+(p.sv + p.sk).toFixed(2)}</b><div className="muted small">qty sold</div></div></div>)}</div>
          : <Empty t="No product-wise sales in these dates" s="Enter van bills or kiosk items to see your best sellers here." e="🍨" />}
      </div>
      <div className="card" id="storage-card"><StorageCard /></div>
    </div>
  </>;
}
