// FAMII FOOD COMPANY · Inventory — business logic.
// Ported unchanged from the tested single-file app. DB (all data) and S (current screen choices)
// live here; the React store keeps them up to date and re-renders the screens.
export const APP_ID = 'famii-inventory';
export let DB = null;
export function setDB(d) { DB = d; }
export const S = {};
const LOC_COLORS = ['#22c3a6', '#ec4899', '#f59e0b', '#8b5cf6', '#14b8a6', '#ef4444', '#6366f1', '#84cc16'];
const rateF = type => type === 'van' ? { c: 'vanCost', s: 'vanPrice' } : { c: 'kioskCost', s: 'kioskPrice' };
const countTotals = c => ({ qty: sum(c.items || [], 'qty'), cost: sum(c.items || [], i => num(i.qty) * num(i.costRate)), sale: sum(c.items || [], i => num(i.qty) * num(i.saleRate)) });
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
export const COLLS = ['products', 'customers', 'purchases', 'vanSales', 'vanDays', 'kiosk', 'locations', 'stockCounts'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const nice = s => parseD(s).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
const short = s => parseD(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const r2 = n => Math.round((num(n) + Number.EPSILON) * 100) / 100;
const fmtN = n => num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = n => (DB.settings.currency ? DB.settings.currency + ' ' : '') + fmtN(n);
const cell = n => num(n) === 0 ? '<span class="zero">–</span>' : fmtN(n);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (arr, k) => r2(arr.reduce((a, x) => a + num(typeof k === 'function' ? k(x) : x[k]), 0));
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const blankable = v => (v === '' || v == null) ? '' : v;
const hasVal = v => v !== '' && v != null;

const PALETTE = ['#ff5d8f', '#ff9a3c', '#22c3a6', '#4f7cff', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#6366f1'];
const colorFor = s => { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const color2 = s => { let h = 7; for (const ch of String(s || '')) h = (h * 17 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
function emptyDB() {
  return {
    app: APP_ID, version: 2, updatedAt: 0,
    settings: { company: 'FAMII FOOD COMPANY', subtitle: 'Inventory', currency: 'AED', vanProfit: 25, payModes: ['Bank Transfer', 'POS', 'Cheque'] },
    products: [], customers: [], purchases: [], vanSales: [], vanDays: [], kiosk: [],
    locations: [], stockCounts: []
  };
}
function normalize(d) {
  const e = emptyDB();
  d = Object.assign(e, d || {});
  d.settings = Object.assign(emptyDB().settings, d.settings || {});
  ['products', 'customers', 'purchases', 'vanSales', 'vanDays', 'kiosk', 'locations', 'stockCounts'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  if (!d.locations.length) d.locations = [
    { id: 'loc-van', name: 'Van Warehouse', type: 'van', updatedAt: 1 },
    { id: 'loc-kiosk1', name: 'Kiosk 1', type: 'kiosk', updatedAt: 1 }];
  // Older entries were made before kiosks/locations existed: link them to Van Warehouse / Kiosk 1.
  const firstOf = ty => (d.locations.find(l => l.type === ty) || {}).id || '';
  const kDef = d.locations.some(l => l.id === 'loc-kiosk1') ? 'loc-kiosk1' : firstOf('kiosk');
  const vDef = d.locations.some(l => l.id === 'loc-van') ? 'loc-van' : firstOf('van');
  d.kiosk.forEach(k => { if (!k.locationId) k.locationId = kDef; });
  d.purchases.forEach(x => { if (!x.locationId) x.locationId = x.channel === 'van' ? vDef : kDef; });
  d.stockCounts.forEach(c => { if (c.kind !== 'opening') c.kind = 'closing'; });
  recalcChains(d, false);
  d.products.forEach(p => {
    if (p.vanCost == null) p.vanCost = num(p.cost);
    if (p.kioskCost == null) p.kioskCost = num(p.cost);
  });
  d.app = APP_ID;
  return d;
}
function fp(o) { const t = JSON.stringify(o); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + t.length.toString(36); }
function fingerprints(d) { const m = { settings: fp(d.settings || {}) }; COLLS.forEach(k => { m[k] = {}; (d[k] || []).forEach(x => { m[k][x.id] = fp(x); }); }); return m; }
/* ---------------- calculations ---------------- */
const prod = id => DB.products.find(p => p.id === id);
// Where a product is sold: empty list = every location (also new ones added later).
const prodAll = p => !p.locations || !p.locations.length;
const prodAt = (p, locId) => prodAll(p) || p.locations.includes(locId);
const prodAtType = (p, type) => prodAll(p) || DB.locations.some(l => l.type === type && p.locations.includes(l.id));
const prodLocText = p => { if (prodAll(p)) return 'All locations'; const n = p.locations.map(id => (DB.locations.find(l => l.id === id) || {}).name).filter(Boolean); return n.length ? n.join(', ') : 'No location'; };
const cust = id => DB.customers.find(c => c.id === id);
const custPct = c => (c && hasVal(c.profitPct)) ? num(c.profitPct) : num(DB.settings.vanProfit);

// Van daily cash sheet
// Van sheet: sales = Cash + Bank/POS + Credit; credit collection = Cash + Bank transfer + POS.
// Only CASH stays in the van, so the balance in hand uses cash figures only.
function vanNorm(V) {
  if (V.salesCash == null) V.salesCash = r2(num(V.total) - num(V.credit));
  // Other payments: one line per payment, e.g. { mode: 'POS', amount: 120, ref: 'Al Noor' }
  if (!Array.isArray(V.payments)) V.payments = num(V.salesBank) ? [{ mode: 'Bank Transfer', amount: num(V.salesBank), ref: '' }] : [];
  V.salesBank = r2(V.payments.reduce((a, x) => a + num(x.amount), 0));
  // TOTAL SALES is typed by the user; if left empty it is the sum of the parts.
  if (V.total === '' || V.total == null) V.total = r2(num(V.salesCash) + V.salesBank + num(V.credit));
  V.total = r2(num(V.total));
  if (V.collCash == null) V.collCash = num(V.collection);
  if (!Array.isArray(V.collPayments)) {
    V.collPayments = [];
    if (num(V.collBank)) V.collPayments.push({ mode: 'Bank Transfer', amount: num(V.collBank), ref: '' });
    if (num(V.collPos)) V.collPayments.push({ mode: 'POS', amount: num(V.collPos), ref: '' });
  }
  delete V.collBank; delete V.collPos;
  V.collOther = r2(V.collPayments.reduce((a, x) => a + num(x.amount), 0));
  // TOTAL CREDIT COLLECTION is typed by the user; if left empty it is Cash + other payments.
  if (V.collTotal === '' || V.collTotal == null) V.collTotal = r2(num(V.collCash) + V.collOther);
  V.collTotal = r2(num(V.collTotal));
  V.collection = V.collTotal;
  return V;
}
function vanCashSales(V) { return num(V.salesCash); }
function vanUnalloc(V) { return r2(num(V.total) - num(V.salesCash) - num(V.salesBank) - num(V.credit)); }
function vanCollUnalloc(V) { return r2(num(V.collTotal) - num(V.collCash) - num(V.collOther)); }
function vanCollModeMap(V) { const m = {}; (V.collPayments || []).forEach(x => { if (num(x.amount)) m[x.mode] = r2((m[x.mode] || 0) + num(x.amount)); }); return m; }
function vanModeMap(V) { const m = {}; (V.payments || []).forEach(x => { if (num(x.amount)) m[x.mode] = r2((m[x.mode] || 0) + num(x.amount)); }); return m; }
function vanFinal(V) { return r2(num(V.opening) + num(V.salesCash) + num(V.collCash) - num(V.expenses) - num(V.deposit)); }
function vanClosing(V) { return hasVal(V.counted) ? num(V.counted) : vanFinal(V); }
// Kiosk daily sheet
function kioskFinal(K) { return r2(num(K.opening) + num(K.cash) - num(K.expenses) - num(K.deposit)); }
function kioskClosing(K) { return hasVal(K.counted) ? num(K.counted) : kioskFinal(K); }
// Each day's opening cash = the previous saved day's closing cash (counted cash if entered),
// always (only the very first saved day has a typed opening). Re-run after every change so editing or
// deleting an earlier day updates every later day automatically. Returns how many days changed.
function recalcChains(d, bump) {
  let changed = 0;
  const run = (list, closeFn, finalFn) => {
    list.sort((a, b) => a.date.localeCompare(b.date));
    list.forEach((x, i) => {
      if (x.openingManual) delete x.openingManual;
      if (i > 0) {
        const o = r2(closeFn(list[i - 1]));
        if (r2(num(x.opening)) !== o) { x.opening = o; changed++; if (bump) x.updatedAt = Date.now(); }
      }
      x.final = finalFn(x);
    });
  };
  (d.vanDays || []).forEach(vanNorm);
  run((d.vanDays || []).slice(), vanClosing, vanFinal);
  const byLoc = new Map(); (d.kiosk || []).forEach(k => { const key = k.locationId || ''; if (!byLoc.has(key)) byLoc.set(key, []); byLoc.get(key).push(k); });
  byLoc.forEach(list => run(list, kioskClosing, kioskFinal));
  return changed;
}

function daySummary(d) {
  const P = DB.purchases.filter(p => p.date === d);
  const B = DB.vanSales.filter(v => v.date === d);
  const V = DB.vanDays.find(v => v.date === d);
  const K = DB.kiosk.filter(k => k.date === d);
  const billsTotal = sum(B, 'total'), billsProfit = sum(B, 'profit');
  const vanSales = V ? num(V.total) : billsTotal;
  // Profit comes from customer bills; if only a daily total was entered (no bills), default % is applied.
  const vanProfit = B.length ? billsProfit : r2(vanSales * num(DB.settings.vanProfit) / 100);
  return {
    date: d,
    vanPurch: sum(P.filter(p => p.channel === 'van'), 'total'),
    kioskPurch: sum(P.filter(p => p.channel === 'kiosk'), 'total'),
    vanSales, vanProfit, vanBills: B.length, billsTotal, hasVanSheet: !!V,
    vanCredit: V ? num(V.credit) : 0, vanCollection: V ? num(V.collection) : 0,
    vanSalesCash: V ? num(V.salesCash) : 0, vanSalesBank: V ? num(V.salesBank) : 0, vanModes: V ? vanModeMap(V) : {}, vanUnalloc: V ? vanUnalloc(V) : 0,
    vanCounted: V ? (hasVal(V.counted) ? num(V.counted) : vanFinal(V)) : 0, vanShort: V && hasVal(V.counted) ? r2(num(V.counted) - vanFinal(V)) : 0,
    vanCollCash: V ? num(V.collCash) : 0, vanCollModes: V ? vanCollModeMap(V) : {}, vanCollUnalloc: V ? vanCollUnalloc(V) : 0,
    vanExpenses: V ? num(V.expenses) : 0, vanDeposit: V ? num(V.deposit) : 0,
    vanOpening: V ? num(V.opening) : 0, vanFinal: V ? vanFinal(V) : null,
    kioskCash: sum(K, 'cash'), kioskCard: sum(K, 'card'),
    kioskSales: sum(K, k => num(k.cash) + num(k.card)), kioskExpenses: sum(K, 'expenses'),
    kioskDeposit: sum(K, 'deposit'), kioskOpening: sum(K, 'opening'),
    kioskFinal: K.length ? sum(K, k => kioskFinal(k)) : null, hasKiosk: K.length > 0, kioskCount: K.length
  };
}
function reportData(f, t) {
  const inR = x => x.date >= f && x.date <= t;
  const P = DB.purchases.filter(inR), B = DB.vanSales.filter(inR), V = DB.vanDays.filter(inR), K = DB.kiosk.filter(inR);
  const dates = [...new Set([...P, ...B, ...V, ...K].map(x => x.date))].sort();
  const rows = dates.map(daySummary);
  const keys = ['vanPurch', 'kioskPurch', 'vanSales', 'vanProfit', 'vanCredit', 'vanCollection', 'vanSalesCash', 'vanSalesBank', 'vanUnalloc', 'vanCollCash', 'vanCollUnalloc', 'vanShort', 'vanExpenses', 'vanDeposit', 'kioskCash', 'kioskCard', 'kioskSales', 'kioskExpenses', 'kioskDeposit'];
  const totals = {}; keys.forEach(k => totals[k] = sum(rows, k));
  totals.vanModes = {}; rows.forEach(r => Object.entries(r.vanModes || {}).forEach(([m, a]) => totals.vanModes[m] = r2((totals.vanModes[m] || 0) + a)));
  totals.vanCollModes = {}; rows.forEach(r => Object.entries(r.vanCollModes || {}).forEach(([m, a]) => totals.vanCollModes[m] = r2((totals.vanCollModes[m] || 0) + a)));
  const pm = new Map();
  const key = it => it.productId || ('n:' + it.name);
  const getP = it => { const k = key(it); if (!pm.has(k)) { const p = prod(it.productId); pm.set(k, { name: p ? p.name : it.name, code: p ? p.code : it.code, p, pv: 0, pk: 0, sv: 0, sk: 0, val: 0 }); } return pm.get(k); };
  P.forEach(x => (x.items || []).forEach(it => { const r = getP(it); if (x.channel === 'van') r.pv += num(it.qty); else r.pk += num(it.qty); }));
  B.forEach(x => (x.items || []).forEach(it => { const r = getP(it); r.sv += num(it.qty); r.val += num(it.amount); }));
  K.forEach(x => (x.items || []).forEach(it => { const r = getP(it); r.sk += num(it.qty); r.val += num(it.amount); }));
  const prodRows = [...pm.values()].sort((a, b) => (b.sv + b.sk) - (a.sv + a.sk) || (b.pv + b.pk) - (a.pv + a.pk));
  const cm = new Map();
  B.forEach(x => { const k = x.customerName || 'General / walk-in'; if (!cm.has(k)) cm.set(k, { name: k, bills: 0, sales: 0, profit: 0 }); const c = cm.get(k); c.bills++; c.sales += num(x.total); c.profit += num(x.profit); });
  const custRows = [...cm.values()].sort((a, b) => b.sales - a.sales);
  const lastVan = V.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const lastKiosk = K.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  return { rows, totals, prodRows, custRows, lastVan, lastKiosk };
}
// Payment modes that appear in some rows (settings order first).
function modesUsed(rows, key = 'vanModes') { const set = new Set(); rows.forEach(r => Object.keys(r[key] || {}).forEach(m => set.add(m))); const order = DB.settings.payModes || []; return [...order.filter(m => set.has(m)), ...[...set].filter(m => !order.includes(m))]; }
function rangeOf(k) {
  const t = today(), d = parseD(t);
  switch (k) {
    case 'today': return [t, t];
    case 'yesterday': { const y = addDays(t, -1); return [y, y]; }
    case 'week': { const dow = (d.getDay() + 6) % 7; return [addDays(t, -dow), t]; }
    case 'month': return [t.slice(0, 8) + '01', t];
    case 'lastmonth': return [ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ymd(new Date(d.getFullYear(), d.getMonth(), 0))];
    case '30': return [addDays(t, -29), t];
    case 'year': return [t.slice(0, 4) + '-01-01', t];
    case 'lastweek': { const dow = (d.getDay() + 6) % 7, s0 = addDays(t, -dow - 7); return [s0, addDays(s0, 6)]; }
    case 'lastyear': { const y = d.getFullYear() - 1; return [y + '-01-01', y + '-12-31']; }
  }
}

const prodSort = (a, b) => String(a.code || '~').localeCompare(String(b.code || '~')) || byName(a, b);
const locs = () => DB.locations.slice().sort((a, b) => (a.type === b.type ? 0 : a.type === 'van' ? -1 : 1) || String(a.name).localeCompare(String(b.name), undefined, { numeric: true }));
const kioskLocs = () => locs().filter(l => l.type === 'kiosk');
function stockRows(loc, count) {
  const f = rateF(loc.type);
  const saved = new Map(((count && count.items) || []).map(i => [i.productId, i]));
  const rows = DB.products.slice().sort(prodSort).filter(p => prodAt(p, loc.id) || saved.has(p.id)).map(p => {
    const it = saved.get(p.id);
    return { productId: p.id, name: p.name, code: p.code || '', p, qty: it ? it.qty : '', costRate: it ? num(it.costRate) : num(p[f.c]), saleRate: it ? num(it.saleRate) : num(p[f.s]) };
  });
  ((count && count.items) || []).forEach(i => { if (!prod(i.productId)) rows.push({ ...i, p: null }); });
  return rows;
}
function stockAllData() {
  const d = S.stockDate, L = locs();
  const used = L.map(l => ({ l, c: isOpen() ? openingAt(l.id, firstOfMonth(d)) : latestCount(l.id, monthEnd(d)) }));
  const map = new Map();
  DB.products.slice().sort(prodSort).forEach(p => map.set(p.id, { name: p.name, code: p.code || '', p, q: {}, tq: 0, cost: 0, sale: 0 }));
  used.forEach(({ l, c }) => { if (!c) return; c.items.forEach(i => {
    let r = map.get(i.productId); if (!r) { r = { name: i.name, code: i.code || '', p: null, q: {}, tq: 0, cost: 0, sale: 0 }; map.set(i.productId, r); }
    r.q[l.id] = num(i.qty); r.tq += num(i.qty); r.cost += num(i.qty) * num(i.costRate); r.sale += num(i.qty) * num(i.saleRate);
  }); });
  const rows = [...map.values()];
  return { used, rows, tq: sum(rows, 'tq'), cost: sum(rows, 'cost'), sale: sum(rows, 'sale') };
}
function stockHistoryData() {
  const L = locs(); if (!DB.stockCounts.length) return { L, months: [] };
  let m = DB.stockCounts.reduce((a, c) => c.date < a ? c.date : a, '9999').slice(0, 7) + '-01';
  const last = [today(), ...DB.stockCounts.map(c => c.date)].sort().pop();
  const months = []; let guard = 0;
  while (m.slice(0, 7) <= last.slice(0, 7) && guard++ < 600) {
    const rows = L.map(l => {
      const pc = closingIn(l.id, prevMonthEnd(m)), oc = openingAt(l.id, m), cc = closingIn(l.id, m);
      const oSrc = !oc ? '' : pc ? PMw(m) + ' closing' : oc.kind === 'opening' && oc.date === m ? 'typed' : 'from ' + countLabel(oc);
      return { l, oc, cc, oSrc, open: oc ? countTotals(oc).cost : null, close: cc ? countTotals(cc).cost : null, closeSale: cc ? countTotals(cc).sale : null };
    });
    months.push({ m, label: monLabel(m), rows, open: sum(rows, r => r.open || 0), close: sum(rows, r => r.close || 0), closeSale: sum(rows, r => r.closeSale || 0) });
    m = addDays(monthEnd(m), 1);
  }
  return { L, months: months.reverse() };
}
function locRecords(id) {
  return { days: DB.kiosk.filter(x => x.locationId === id).length, purch: DB.purchases.filter(x => x.locationId === id).length, counts: DB.stockCounts.filter(x => x.locationId === id).length };
}
function periods(f, t, g) {
  const out = []; let cur = f, guard = 0;
  while (cur <= t && guard++ < 1200) {
    const d = parseD(cur); let end;
    if (g === 'week') end = addDays(cur, 6 - (d.getDay() + 6) % 7);
    else if (g === 'month') end = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    else if (g === 'year') end = d.getFullYear() + '-12-31';
    else end = cur;
    if (end > t) end = t;
    const label = g === 'day' ? short(cur) : g === 'week' ? short(cur) + ' – ' + short(end) : g === 'month' ? d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : String(d.getFullYear());
    out.push({ from: cur, to: end, label });
    cur = addDays(end, 1);
  }
  return out;
}
function stockValue(date, type) {
  let v = 0; const used = [];
  DB.locations.filter(l => l.type === type).forEach(l => { const c = latestCount(l.id, date); if (c) { v += countTotals(c).cost; used.push(l.name + ' (' + short(c.date) + ')'); } });
  return { v: r2(v), used };
}
function stockValueLocs(ids, key) {
  let v = 0; const used = [];
  ids.forEach(id => { const l = locById(id), c = effCount(id, key); if (c) { v += countTotals(c).cost; used.push((l ? l.name : '?') + ' (' + kindWord(c) + ' ' + short(c.date) + ')'); } });
  return { v: r2(v), used };
}
function plFor(f, t) {
  const inR = x => x.date >= f && x.date <= t, T = reportData(f, t).totals;
  const P = DB.purchases.filter(inR), K = DB.kiosk.filter(inR);
  const vanIds = locs().filter(l => l.type === 'van').map(l => l.id);
  const cols = [{ key: 'van', label: 'Van', icon: '🚚', color: '#4f7cff', ids: vanIds }, ...kioskLocs().map(l => ({ key: l.id, label: l.name, icon: '🏪', color: locColor(l), ids: [l.id] }))];
  const F = ['sales', 'purch', 'open', 'close', 'cogs', 'gross', 'exp', 'net'], res = { cols, by: {} };
  cols.forEach(c => {
    const isVan = c.key === 'van', mineK = isVan ? [] : K.filter(k => k.locationId === c.key);
    const sales = isVan ? T.vanSales : sum(mineK, k => num(k.cash) + num(k.card));
    const exp = isVan ? T.vanExpenses : sum(mineK, 'expenses');
    const purch = isVan ? sum(P.filter(x => x.channel === 'van'), 'total') : sum(P.filter(x => x.locationId === c.key), 'total');
    const o = stockValueLocs(c.ids, f + '|0'), cl = stockValueLocs(c.ids, t + '|1');
    const cogs = r2(o.v + purch - cl.v), gross = r2(sales - cogs), net = r2(gross - exp);
    res.by[c.key] = { sales, purch, open: o.v, close: cl.v, openUsed: o.used, closeUsed: cl.used, cogs, gross, exp, net };
  });
  const agg = keys => { const o = { openUsed: [], closeUsed: [] }; F.forEach(x => o[x] = r2(keys.reduce((a, k) => a + res.by[k][x], 0))); keys.forEach(k => { o.openUsed.push(...res.by[k].openUsed); o.closeUsed.push(...res.by[k].closeUsed); }); return o; };
  res.van = res.by.van; res.kiosk = agg(cols.slice(1).map(c => c.key)); res.total = agg(cols.map(c => c.key));
  res.vanBillProfit = T.vanProfit;
  return res;
}
function locFigures(f, t, key) {
  const inR = x => x.date >= f && x.date <= t;
  if (key === 'van') { const T = reportData(f, t).totals; return { purch: T.vanPurch, sales: T.vanSales, exp: T.vanExpenses, profit: T.vanProfit, credit: T.vanCredit, cash: T.vanSalesCash, bank: T.vanSalesBank, modes: T.vanModes, unalloc: T.vanUnalloc, collection: T.vanCollection, deposit: T.vanDeposit }; }
  const K = DB.kiosk.filter(k => inR(k) && k.locationId === key), P = DB.purchases.filter(x => inR(x) && x.locationId === key);
  return { purch: sum(P, 'total'), sales: sum(K, k => num(k.cash) + num(k.card)), cash: sum(K, 'cash'), card: sum(K, 'card'), exp: sum(K, 'expenses'), deposit: sum(K, 'deposit') };
}
function locProducts(f, t, key) {
  const inR = x => x.date >= f && x.date <= t, m = new Map();
  const get = it => { const k = it.productId || 'n:' + it.name; if (!m.has(k)) { const p0 = prod(it.productId); m.set(k, { name: p0 ? p0.name : it.name, code: p0 ? p0.code : it.code, p: p0, b: 0, s: 0, v: 0 }); } return m.get(k); };
  DB.purchases.filter(x => inR(x) && (key === 'van' ? x.channel === 'van' : x.locationId === key)).forEach(x => (x.items || []).forEach(it => get(it).b += num(it.qty)));
  (key === 'van' ? DB.vanSales.filter(inR) : DB.kiosk.filter(k => inR(k) && k.locationId === key)).forEach(x => (x.items || []).forEach(it => { const r = get(it); r.s += num(it.qty); r.v += num(it.amount); }));
  return [...m.values()].sort((a, b) => b.s - a.s || b.b - a.b);
}
function vanSheetSpec(name, rows, T, withOpening) {
  const M = 'money', modes = modesUsed(rows), un = rows.some(r => Math.abs(r.vanUnalloc) >= 0.005);
  const cmodes = modesUsed(rows, 'vanCollModes'), cun = rows.some(r => Math.abs(r.vanCollUnalloc) >= 0.005);
  const head = ['Date', withOpening ? 'Opening cash' : 'Purchases', 'Total sales', 'Cash sales', 'Credit sales', ...modes, ...(un ? ['Not allocated'] : []),
    'Credit collection', 'Collection cash', ...cmodes.map(m => 'Collection ' + m), ...(cun ? ['Collection not allocated'] : []), 'Expenses', 'Bank deposit', 'Final balance', 'Cash counted', 'Short (-) / Excess (+)', 'Profit'];
  const line = (x, isFoot) => [isFoot ? 'Total' : x.date, withOpening ? (isFoot ? '' : x.hasVanSheet ? x.vanOpening : '') : x.vanPurch, x.vanSales, x.vanSalesCash, x.vanCredit, ...modes.map(m => x.vanModes[m] || 0), ...(un ? [x.vanUnalloc] : []),
    x.vanCollection, x.vanCollCash, ...cmodes.map(m => x.vanCollModes[m] || 0), ...(cun ? [x.vanCollUnalloc] : []), x.vanExpenses, x.vanDeposit, isFoot ? '' : x.hasVanSheet ? x.vanFinal : '', isFoot ? '' : x.hasVanSheet ? x.vanCounted : '', x.vanShort, x.vanProfit];
  return { name, fmt: ['date', ...head.slice(1).map(() => M)], head, rows: rows.map(r => line(r, false)), foot: line(T, true) };
}
function locDetailSheets(f, t, key) {
  const M = 'money', inR = x => x.date >= f && x.date <= t;
  if (key === 'van') {
    const R = reportData(f, t), T = R.totals, rows = R.rows.filter(r => r.vanPurch || r.hasVanSheet || r.vanSales);
    return [
      vanSheetSpec('Van · date-wise', rows, T, false),
      { name: 'Van · products', fmt: ['text', 'text', 'qty', 'qty', M], head: ['Code', 'Product', 'Bought', 'Sold', 'Sales value'],
        rows: locProducts(f, t, 'van').map(p => [p.code || '', p.name, r2(p.b), r2(p.s), r2(p.v)]) },
      { name: 'Van · customers', fmt: ['text', 'qty', M, M], head: ['Customer', 'Bills', 'Sales', 'Profit'],
        rows: R.custRows.map(c => [c.name, c.bills, r2(c.sales), r2(c.profit)]), foot: ['Total', sum(R.custRows, 'bills'), sum(R.custRows, 'sales'), sum(R.custRows, 'profit')] }
    ];
  }
  const nm = locName(key), K = DB.kiosk.filter(k => inR(k) && k.locationId === key), P = DB.purchases.filter(x => inR(x) && x.locationId === key);
  const dates = [...new Set([...K, ...P].map(x => x.date))].sort();
  const rows = dates.map(d => { const k = K.find(x => x.date === d), pu = sum(P.filter(x => x.date === d), 'total');
    return k ? [d, pu, num(k.opening), num(k.cash), num(k.card), r2(num(k.cash) + num(k.card)), num(k.expenses), num(k.deposit), kioskFinal(k), hasVal(k.counted) ? num(k.counted) : kioskFinal(k), hasVal(k.counted) ? r2(num(k.counted) - kioskFinal(k)) : 0] : [d, pu, '', '', '', '', '', '', '', '', '']; });
  return [
    { name: nm + ' · date-wise', fmt: ['date', M, M, M, M, M, M, M, M, M, M], head: ['Date', 'Purchases', 'Cash in hand', 'Cash sales', 'Card sales', 'Total sales', 'Expenses', 'Deposited', 'Final balance', 'Cash counted', 'Short (-) / Excess (+)'],
      rows, foot: ['Total', sum(P, 'total'), '', sum(K, 'cash'), sum(K, 'card'), sum(K, k => num(k.cash) + num(k.card)), sum(K, 'expenses'), sum(K, 'deposit'), '', '', sum(K, k => hasVal(k.counted) ? num(k.counted) - kioskFinal(k) : 0)] },
    { name: nm + ' · products', fmt: ['text', 'text', 'qty', 'qty', M], head: ['Code', 'Product', 'Bought', 'Sold', 'Sales value'],
      rows: locProducts(f, t, key).map(p => [p.code || '', p.name, r2(p.b), r2(p.s), r2(p.v)]) }
  ];
}
function pvsRows() {
  return periods(S.repFrom, S.repTo, S.repGroup).map(p => {
    const T = reportData(p.from, p.to).totals, o = { ...p, vp: T.vanPurch, kp: T.kioskPurch, vs: T.vanSales, ks: T.kioskSales };
    if (S.repLoc === 'all') { o.purch = r2(o.vp + o.kp); o.sales = r2(o.vs + o.ks); }
    else { const F = locFigures(p.from, p.to, S.repLoc); Object.assign(o, { purch: F.purch, sales: F.sales, cash: F.cash, card: F.card || 0, bank: F.bank || 0, credit: F.credit || 0, vanModes: F.modes || {} }); }
    return o;
  });
}
function pvsLocSheet(P) {
  const isVan = S.repLoc === 'van', M = 'money';
  if (isVan) { const modes = modesUsed(P); return { name: 'Van · Purchases vs Sales', fmt: ['text', M, M, M, M, ...modes.map(() => M), M],
    head: [S.repGroup === 'day' ? 'Date' : 'Period', 'Purchases', 'Sales', 'Cash sales', 'Credit sales', ...modes, 'Sales - Purchases'],
    rows: P.map(p => [p.label, p.purch, p.sales, p.cash, p.credit, ...modes.map(m => p.vanModes[m] || 0), r2(p.sales - p.purch)]),
    foot: ['Total', sum(P, 'purch'), sum(P, 'sales'), sum(P, 'cash'), sum(P, 'credit'), ...modes.map(m => sum(P, p => p.vanModes[m] || 0)), sum(P, p => p.sales - p.purch)] }; }
  return { name: repLocLabel() + ' · Purchases vs Sales', fmt: ['text', M, M, M, M, M],
    head: [S.repGroup === 'day' ? 'Date' : 'Period', 'Purchases', 'Sales', 'Cash sales', 'Card sales', 'Sales - Purchases'],
    rows: P.map(p => [p.label, p.purch, p.sales, p.cash, p.card, r2(p.sales - p.purch)]),
    foot: ['Total', sum(P, 'purch'), sum(P, 'sales'), sum(P, 'cash'), sum(P, 'card'), sum(P, p => p.sales - p.purch)] };
}
function locSplit(what) {
  const PL = plFor(S.repFrom, S.repTo);
  return PL.cols.map(c => ({ label: c.label + (what === 'purch' ? ' purchases' : ' sales'), value: PL.by[c.key][what], color: c.color }));
}
function plPeriodRows() { return periods(S.repFrom, S.repTo, S.repGroup).map(p => { const X = plFor(p.from, p.to); return { ...p, pl: S.repLoc === 'all' ? X.total : X.by[S.repLoc] }; }); }
// P&L narrowed to the chosen location (or everything).
function plView(f, t) {
  const PL = plFor(f, t);
  if (S.repLoc === 'all') return { PL, cols: PL.cols, T: PL.total, keys: [...PL.cols.map(c => c.key), 'total'], single: false };
  const col = PL.cols.find(c => c.key === S.repLoc);
  return { PL, cols: [col], T: PL.by[S.repLoc], keys: [S.repLoc], single: true };
}
function cashAt(key, d) {
  const V = key === 'van' ? DB.vanDays.filter(x => x.date <= d).sort((a, b) => b.date.localeCompare(a.date))[0]
    : DB.kiosk.filter(x => x.locationId === key && x.date <= d).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!V) return null;
  const fin = key === 'van' ? vanFinal(V) : kioskFinal(V);
  return { v: hasVal(V.counted) ? num(V.counted) : fin, date: V.date };
}
function purList() {
  const f = S.purFrom, t = S.purTo;
  return DB.purchases.filter(p => p.date >= f && p.date <= t && (S.purchFilter === 'all' || p.locationId === S.purchFilter))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
}
function fmtCell(v, f) {
  if (v === '' || v == null) return '';
  if (typeof v !== 'number') return String(v);
  return f === 'qty' ? qtyFmt(v) : f === 'money' ? fmtN(v) : String(v);
}
function repToCSV(rp) {
  const q = x => { x = x == null ? '' : String(x); return /[",\r\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const lines = [[rp.title], [rp.subtitle || ''], []];
  rp.sheets.forEach(sh => { if (rp.sheets.length > 1) lines.push([sh.name]); lines.push(sh.head); sh.rows.forEach(r => lines.push(r.map(v => typeof v === 'number' ? r2(v) : v))); if (sh.foot) lines.push(sh.foot.map(v => typeof v === 'number' ? r2(v) : v)); lines.push([]); });
  return '﻿' + lines.map(r => r.map(q).join(',')).join('\r\n');
}
function repToXLSHTML(rp) {
  const t = rp.sheets.map(sh => `<h3>${esc(sh.name)}</h3><table border="1"><tr>${sh.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${sh.rows.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}${sh.foot ? `<tr>${sh.foot.map(v => `<td><b>${esc(v)}</b></td>`).join('')}</tr>` : ''}</table>`).join('<br>');
  return `<html><head><meta charset="utf-8"></head><body><h2>${esc(rp.title)}</h2><p>${esc(rp.subtitle)}</p>${t}</body></html>`;
}
function stockReport(stockDraft) {
  const co = DB.settings.company;
  if (isHist()) {
    const H = stockHistoryData(), rows = [];
    H.months.forEach(M => { M.rows.forEach(r => rows.push([M.label, r.l.name, r.open === null ? '' : r2(r.open), r.oSrc, r.close === null ? '' : r2(r.close), r.closeSale === null ? '' : r2(r.closeSale)])); const hc = M.rows.some(r => r.close !== null); rows.push([M.label, 'Total', M.rows.some(r => r.open !== null) ? r2(M.open) : '', '', hc ? r2(M.close) : '', hc ? r2(M.closeSale) : '']); });
    return { title: co + ' — Stock history (opening & closing by month)', subtitle: 'All locations · values at cost price, closing also at sale price', file: 'FAMII-Stock-History-' + today(), sheets: [{
      name: 'Stock history', fmt: ['text', 'text', 'money', 'text', 'money', 'money'], head: ['Month', 'Location', 'Opening stock (cost)', 'Opening taken from', 'Closing stock (cost)', 'Closing stock (sale)'], rows, foot: null }] };
  }
  if (S.stockLoc === 'all') {
    const A = stockAllData();
    const W = isOpen() ? 'Opening' : 'Closing';
    return { title: co + ' — ' + W + ' Stock (all locations) · ' + monLabel(S.stockDate), subtitle: W + ' stock · ' + monLabel(S.stockDate), file: 'FAMII-' + W + '-Stock-All-' + S.stockDate.slice(0, 7), sheets: [{
      name: 'All locations', fmt: ['text', 'text', ...A.used.map(() => 'qty'), 'qty', 'money', 'money'],
      head: ['Code', 'Product', ...A.used.map(({ l, c }) => l.name + (c ? ' (' + countLabel(c) + ')' : ' (no count)')), 'Total qty', 'Value at cost', 'Value at sale'],
      rows: A.rows.map(r => [r.code, r.name, ...A.used.map(({ l }) => r.q[l.id] || 0), r2(r.tq), r2(r.cost), r2(r.sale)]),
      foot: ['', 'Total', ...A.used.map(({ l }) => sum(A.rows, r => r.q[l.id] || 0)), A.tq, A.cost, A.sale] }] };
  }
  if (!stockDraft) return null;
  const rows = stockDraft.rows, loc = stockDraft.loc, stockDirty = stockDraft.dirty;
  const W = isOpen() ? 'Opening' : 'Closing';
  return { title: co + ' — ' + W + ' Stock · ' + loc.name + ' · ' + monLabel(S.stockDate), subtitle: 'Valued at ' + (loc.type === 'van' ? 'Van' : 'Kiosk') + ' cost and sale prices' + (stockDirty ? ' · (not saved yet)' : '') + (isOpen() && stockDraft.locked ? ' · = closing stock of ' + monLabel(prevMonthEnd(S.stockDate)) : isOpen() && !stockDraft.count && stockDraft.carried ? ' · taken from ' + countLabel(stockDraft.carried) : ''),
    file: 'FAMII-' + W + '-Stock-' + loc.name.replace(/[^A-Za-z0-9]+/g, '-') + '-' + S.stockDate.slice(0, 7), sheets: [{
      name: loc.name, fmt: ['text', 'text', 'qty', 'money', 'money', 'money', 'money'],
      head: ['Code', 'Product', 'Qty', 'Cost price', 'Value at cost', 'Sale price', 'Value at sale'],
      rows: rows.map(r => [r.code, r.name, r.qty, r.costRate, r2(r.qty * r.costRate), r.saleRate, r2(r.qty * r.saleRate)]),
      foot: ['', 'Total', sum(rows, 'qty'), '', sum(rows, r => r.qty * r.costRate), '', sum(rows, r => r.qty * r.saleRate)] }] };
}
function reportReport() {
  const f = S.repFrom, t = S.repTo, co = DB.settings.company, M = 'money', one = S.repLoc !== 'all';
  const range = (one ? repLocLabel() + ' · ' : 'All locations · ') + nice(f) + ' – ' + nice(t), sl = repSlug();
  if (one && S.repTab === 'pvs') { const P = pvsRows(); return { title: co + ' — Purchases vs Sales · ' + repLocLabel(), subtitle: range + ' · by ' + groupWord(), file: 'FAMII-Purchases-vs-Sales' + sl + '-' + f + '-to-' + t, sheets: [pvsLocSheet(P)] }; }
  if (one && S.repTab === 'det') return { title: co + ' — Day-by-day · ' + repLocLabel(), subtitle: range, file: 'FAMII-Report' + sl + '-' + f + '-to-' + t, sheets: locDetailSheets(f, t, S.repLoc) };
  if (S.repTab === 'pvs') {
    const P = pvsRows();
    return { title: co + ' — Purchases vs Sales', subtitle: range + ' · by ' + groupWord(), file: 'FAMII-Purchases-vs-Sales-' + f + '-to-' + t, sheets: [{
      name: 'Purchases vs Sales', fmt: ['text', M, M, M, M, M, M, M],
      head: [S.repGroup === 'day' ? 'Date' : 'Period', 'Van purchases', 'Kiosk purchases', 'Total purchases', 'Van sales', 'Kiosk sales', 'Total sales', 'Sales - Purchases'],
      rows: P.map(p => [p.label, p.vp, p.kp, r2(p.vp + p.kp), p.vs, p.ks, r2(p.vs + p.ks), r2(p.vs + p.ks - p.vp - p.kp)]),
      foot: ['Total', sum(P, 'vp'), sum(P, 'kp'), sum(P, p => p.vp + p.kp), sum(P, 'vs'), sum(P, 'ks'), sum(P, p => p.vs + p.ks), sum(P, p => p.vs + p.ks - p.vp - p.kp)] }] };
  }
  if (S.repTab === 'det') {
    const R = reportData(f, t), T = R.totals;
    const vanRows = R.rows.filter(r => r.hasVanSheet || r.vanSales), kRows = DB.kiosk.filter(k => k.date >= f && k.date <= t).sort((a, b) => a.date.localeCompare(b.date) || locName(a.locationId).localeCompare(locName(b.locationId)));
    return { title: co + ' — Day-by-day report', subtitle: range, file: 'FAMII-Report-' + f + '-to-' + t, sheets: [
      { name: 'Date-wise summary', fmt: ['text', M, M, M, M, M, M], head: ['Date', 'Van purchase', 'Kiosk purchase', 'Van sales', 'Van profit', 'Kiosk sales', 'Total sales'],
        rows: R.rows.map(r => [r.date, r.vanPurch, r.kioskPurch, r.vanSales, r.vanProfit, r.kioskSales, r2(r.vanSales + r.kioskSales)]),
        foot: ['Total', T.vanPurch, T.kioskPurch, T.vanSales, T.vanProfit, T.kioskSales, r2(T.vanSales + T.kioskSales)] },
      vanSheetSpec('Van cash sheet', vanRows, T, true),
      { name: 'Kiosks', fmt: ['text', 'text', M, M, M, M, M, M, M], head: ['Date', 'Kiosk', 'Cash in hand', 'Cash sales', 'Card sales', 'Total sales', 'Expenses', 'Deposited', 'Final balance'],
        rows: kRows.map(k => [k.date, locName(k.locationId), num(k.opening), num(k.cash), num(k.card), r2(num(k.cash) + num(k.card)), num(k.expenses), num(k.deposit), kioskFinal(k)]),
        foot: ['Total', '', '', T.kioskCash, T.kioskCard, T.kioskSales, T.kioskExpenses, T.kioskDeposit, ''] },
      { name: 'Products', fmt: ['text', 'text', 'qty', 'qty', 'qty', 'qty', M], head: ['Code', 'Product', 'Bought van', 'Bought kiosk', 'Sold van', 'Sold kiosk', 'Sales value'],
        rows: R.prodRows.map(p => [p.code || '', p.name, r2(p.pv), r2(p.pk), r2(p.sv), r2(p.sk), r2(p.val)]) },
      { name: 'Van customers', fmt: ['text', 'qty', M, M], head: ['Customer', 'Bills', 'Sales', 'Profit'],
        rows: R.custRows.map(c => [c.name, c.bills, r2(c.sales), r2(c.profit)]), foot: ['Total', sum(R.custRows, 'bills'), sum(R.custRows, 'sales'), sum(R.custRows, 'profit')] }
    ] };
  }
  const V = plView(f, t), PL = V.PL, P = plPeriodRows();
  const L = (label, k) => [label, ...V.keys.map(c => c === 'total' ? PL.total[k] : PL.by[c][k])];
  const marg = c => { const x = c === 'total' ? PL.total : PL.by[c]; return x.sales ? r2(x.net / x.sales * 100) : ''; };
  const pl = [L('Sales', 'sales'), L('Opening stock (at cost)', 'open'), L('+ Purchases', 'purch'), L('- Closing stock (at cost)', 'close'), L('Cost of goods sold', 'cogs'), L('Gross profit', 'gross'), L('- Expenses', 'exp'), L(V.T.net >= 0 ? 'Net profit' : 'Net loss', 'net'), ['Net margin %', ...V.keys.map(marg)]];
  if (!one || S.repLoc === 'van') pl.push(['Van profit by customer % (reference)', PL.vanBillProfit, ...V.keys.slice(1).map(() => '')]);
  return { title: co + ' — Profit & Loss' + (one ? ' · ' + repLocLabel() : ''), subtitle: range, file: 'FAMII-Profit-and-Loss' + sl + '-' + f + '-to-' + t, sheets: [
    { name: 'Profit & Loss', fmt: ['text', ...V.keys.map(() => M)], head: ['', ...V.cols.map(c => c.label), ...(one ? [] : ['Total'])], rows: pl },
    { name: 'By ' + groupWord(), fmt: ['text', M, M, M, M, M, M], head: [S.repGroup === 'day' ? 'Date' : 'Period', 'Sales', 'Purchases', 'Cost of goods', 'Gross profit', 'Expenses', 'Net profit'],
      rows: P.map(p => [p.label, p.pl.sales, p.pl.purch, p.pl.cogs, p.pl.gross, p.pl.exp, p.pl.net]) }
  ] };
}
function purchReport() {
  const L = purList(); if (!L.length) return null;
  const where = S.purchFilter === 'all' ? 'All locations' : locName(S.purchFilter), rng = S.purFrom === S.purTo ? nice(S.purFrom) : nice(S.purFrom) + ' – ' + nice(S.purTo);
  const lines = []; L.forEach(p => (p.items || []).forEach(i => lines.push([p.date, locName(p.locationId), p.supplier || '', p.invoice || '', i.code || '', i.name, num(i.qty), num(i.rate), num(i.gross || num(i.qty) * num(i.rate)), num(i.discount), num(i.amount)])));
  return { title: DB.settings.company + ' — Purchases · ' + where, subtitle: rng + ' · ' + L.length + ' entries', file: 'FAMII-Purchases-' + where.replace(/[^A-Za-z0-9]+/g, '-') + '-' + S.purFrom + '-to-' + S.purTo, sheets: [
    { name: 'Purchases', fmt: ['date', 'text', 'text', 'text', 'text', 'money', 'money', 'money'], head: ['Date', 'For', 'Supplier', 'Invoice / Ref', 'Items', 'Gross', 'Discount', 'Net total'],
      rows: L.map(p => [p.date, locName(p.locationId), p.supplier || '', p.invoice || '', (p.items || []).map(i => i.name + ' × ' + qtyFmt(i.qty)).join(', '), r2(num(p.gross) || num(p.total) + num(p.discount)), r2(num(p.discount)), r2(num(p.total))]),
      foot: ['Total', '', '', '', '', r2(sum(L, p => num(p.gross) || num(p.total) + num(p.discount))), r2(sum(L, 'discount')), r2(sum(L, 'total'))] },
    { name: 'Item lines', fmt: ['date', 'text', 'text', 'text', 'text', 'text', 'qty', 'money', 'money', 'money', 'money'], head: ['Date', 'For', 'Supplier', 'Invoice / Ref', 'Code', 'Product', 'Qty', 'Rate', 'Gross', 'Discount', 'Amount'],
      rows: lines, foot: ['Total', '', '', '', '', '', sum(lines, r => r[6]), '', sum(lines, r => r[8]), sum(lines, r => r[9]), sum(lines, r => r[10])] }] };
}
const isOpen = () => S.stockKind === 'opening';
const isHist = () => S.stockKind === 'history';
const ckey = c => c.date + '|' + (c.kind === 'opening' ? 0 : 1);
const kindWord = c => c.kind === 'opening' ? 'opening' : 'closing';
const firstOfMonth = d => d.slice(0, 8) + '01';
const monthEnd = d => { const x = parseD(d); return ymd(new Date(x.getFullYear(), x.getMonth() + 1, 0)); };
const prevMonthEnd = d => addDays(firstOfMonth(d), -1);
const monLabel = d => parseD(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const monShort = d => parseD(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
const countLabel = c => (c.kind === 'opening' ? 'opening ' : 'closing ') + monShort(c.date);
const closingIn = (locId, d) => DB.stockCounts.filter(c => c.locationId === locId && c.kind !== 'opening' && c.date.slice(0, 7) === d.slice(0, 7)).sort((a, b) => b.date.localeCompare(a.date))[0];
const overridden = c => c.kind === 'opening' && !!closingIn(c.locationId, prevMonthEnd(c.date));
const countOn = (locId, d, kind = isOpen() ? 'opening' : 'closing') => kind === 'closing' ? closingIn(locId, d) : DB.stockCounts.find(c => c.locationId === locId && c.date === firstOfMonth(d) && c.kind === 'opening');
const effCount = (locId, key) => DB.stockCounts.filter(c => c.locationId === locId && ckey(c) <= key && !overridden(c)).sort((a, b) => ckey(b).localeCompare(ckey(a)))[0];
const latestCount = (locId, d) => effCount(locId, d + '|1');  // stock at the END of day d
const openingAt = (locId, d) => effCount(locId, d + '|0');    // stock at the START of day d
const PMw = m => monShort(prevMonthEnd(m));
const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—';
const repLocs = () => [{ key: 'van', label: 'Van', icon: '🚚', color: '#4f7cff' }, ...kioskLocs().map(l => ({ key: l.id, label: l.name, icon: '🏪', color: locColor(l) }))];
const repLocLabel = () => S.repLoc === 'all' ? 'All locations' : S.repLoc === 'van' ? 'Van' : locName(S.repLoc);
const repSlug = () => S.repLoc === 'all' ? '' : '-' + repLocLabel().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
const groupWord = () => ({ day: 'day', week: 'week', month: 'month', year: 'year' })[S.repGroup];
const locIcon = l => l.type === 'van' ? '🚚' : '🏪';
const locColor = l => l.type === 'van' ? '#4f7cff' : LOC_COLORS[Math.max(0, kioskLocs().findIndex(x => x.id === l.id)) % LOC_COLORS.length];
const locName = id => (locById(id) || {}).name || 'Deleted location';
const locById = id => DB.locations.find(l => l.id === id);
const qtyFmt = n => String(+num(n).toFixed(2));
const PUR_QUICK = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['30', 'Last 30 days'], ['year', 'This year'], ['lastyear', 'Last year']];

export {
  hexA, LOC_COLORS, PALETTE, PMw, PUR_QUICK, addDays, blankable, byName, cashAt, cell, ckey, closingIn, color2, colorFor, countLabel, countOn, countTotals, cust, custPct, daySummary, effCount, emptyDB, esc, fingerprints, firstOfMonth, fmtCell, fmtN, fp, groupWord, hasVal, initials, isHist, isOpen, kindWord, kioskClosing, kioskFinal, kioskLocs, latestCount, locById, locColor, locDetailSheets, locFigures, locIcon, locName, locProducts, locRecords, locSplit, locs, modesUsed, monLabel, monShort, money, monthEnd, nice, normalize, num, openingAt, overridden, pad, parseD, pct, periods, plFor, plPeriodRows, plView, prevMonthEnd, prod, prodAll, prodAt, prodAtType, prodLocText, prodSort, purList, purchReport, pvsLocSheet, pvsRows, qtyFmt, r2, rangeOf, rateF, recalcChains, repLocLabel, repLocs, repSlug, repToCSV, repToXLSHTML, reportData, reportReport, short, stockAllData, stockHistoryData, stockReport, stockRows, stockValue, stockValueLocs, sum, today, uid, vanCashSales, vanClosing, vanCollModeMap, vanCollUnalloc, vanFinal, vanModeMap, vanNorm, vanSheetSpec, vanUnalloc, ymd
};
