// Shared UI pieces.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ICONS } from './lib/icons.js';
import { S, DB, num, r2, fmtN, nice, today, addDays, colorFor, color2, initials, blankable, locs, locIcon } from './lib/core.js';
import { emit, useStore } from './lib/store.js';

/* ---------- screen choices (S) ---------- */
export function setUI(patch) { Object.assign(S, patch); emit(); }
export function useUI() { useStore(); return S; }

/* ---------- icons ---------- */
export function Icon({ n, s = 18 }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[n] || '' }} />;
}

/* ---------- small pieces ---------- */
export function Thumb({ p, size = 36 }) {
  if (p && p.image) return <img className="th" src={p.image} style={{ width: size, height: size }} alt="" />;
  const c = colorFor(p && p.name), c2 = color2(p && p.name);
  return <span className="th" style={{ width: size, height: size, background: `linear-gradient(135deg,${c},${c2})` }}>{initials(p && p.name)}</span>;
}
export const Stat = ({ label, value, sub, c }) => <div className="stat" style={{ '--c': c }}><small>{label}</small><b>{value}</b><em>{sub || ' '}</em></div>;
export const Empty = ({ t, s, e = '🍦' }) => <div className="empty"><div className="em">{e}</div><b>{t}</b><p>{s}</p></div>;
export const Cell = ({ v }) => num(v) === 0 ? <span className="zero">–</span> : <>{fmtN(v)}</>;
export const money = n => (DB.settings.currency ? DB.settings.currency + ' ' : '') + fmtN(n);
export const ItemsSummary = ({ items }) => { items = items || []; return <>{items.slice(0, 3).map(i => `${i.name} ×${+num(i.qty).toFixed(2)}`).join(', ')}{items.length > 3 && <span className="muted"> +{items.length - 3} more</span>}</>; };
export function ActBtns({ onView, onEdit, onDel, children }) {
  return <>
    {onView && <button className="icon-btn" title="View" onClick={onView}><Icon n="eye" s={16} /></button>}{' '}
    {onEdit && <button className="icon-btn" title="Edit" onClick={onEdit}><Icon n="edit" s={16} /></button>}{' '}
    {onDel && <button className="icon-btn red" title="Delete" onClick={onDel}><Icon n="trash" s={16} /></button>}
    {children}
  </>;
}
export function MoneyField({ label, value, onChange, hint, ph = '0.00', readOnly, className, id }) {
  return <label>{label}<input id={id} type="number" inputMode="decimal" step="0.01" min="0" value={blankable(value)} placeholder={ph} readOnly={readOnly} className={className}
    onChange={e => onChange && onChange(e.target.value)} />{hint && <span className="hint">{hint}</span>}</label>;
}

/* ---------- dates ---------- */
// A date box that never jumps around while you type: a value is used once it is a real date (year 2000-2100).
export function DateInput({ value, onChange, ...rest }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return <input type="date" value={v} {...rest}
    onChange={e => { const x = e.target.value; setV(x); const y = +x.slice(0, 4); if (x && y >= 2000 && y <= 2100) onChange(x); }}
    onBlur={() => { const y = +String(v).slice(0, 4); if (!v || y < 2000 || y > 2100) setV(value); }} />;
}
export function DateNav({ k }) {
  const s = useUI(), d = s[k];
  return <>
    <div className="datenav no-print">
      <button className="icon-btn" title="Previous day" onClick={() => setUI({ [k]: addDays(d, -1) })}><Icon n="left" /></button>
      <DateInput value={d} onChange={x => setUI({ [k]: x })} data-date={k} />
      <button className="icon-btn" title="Next day" onClick={() => setUI({ [k]: addDays(d, 1) })}><Icon n="right" /></button>
      <button className="btn ghost sm" onClick={() => setUI({ [k]: today() })}>Today</button>
    </div>
    <div className="dlabel">{nice(d)}{d === today() && <span className="badge today">TODAY</span>}</div>
  </>;
}
export const QUICK = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['30', 'Last 30 days'], ['year', 'This year'], ['lastyear', 'Last year']];
export function RangeBar({ fromKey, toKey, rangeOf, quick = QUICK, right, chipsInline }) {
  const s = useUI(), f = s[fromKey], t = s[toKey];
  const on = k => { const [a, b] = rangeOf(k); return a === f && b === t; };
  const set = (a, b) => { if (a > b) [a, b] = [b, a]; setUI({ [fromKey]: a, [toKey]: b }); };
  const chips = <div className="chips" style={chipsInline ? undefined : { marginBottom: 12 }}>{quick.map(([k, l]) => <button key={k} className={'chip ' + (on(k) ? 'on' : '')} data-k={k} onClick={() => { const [a, b] = rangeOf(k); set(a, b); }}>{l}</button>)}</div>;
  return <>
    <div className="toolbar">
      <div className="datenav"><span className="lbl">From</span><DateInput value={f} data-date={fromKey} onChange={x => set(x, t)} /><span className="lbl">To</span><DateInput value={t} data-date={toKey} onChange={x => set(f, x)} /></div>
      {chipsInline && chips}
      <div className="spacer" />{right}
    </div>
    {!chipsInline && chips}
  </>;
}
export function LocTabs({ value, onChange, all = 'All locations', addKiosk, allLast }) {
  const L = locs();
  const allBtn = all && <button key="all" className={'loc ' + (value === 'all' ? 'on' : '')} data-v="all" onClick={() => onChange('all')}>{allLast ? '📊 ' : ''}{all}</button>;
  return <div className="loc-tabs">
    {!allLast && allBtn}
    {L.map(l => <button key={l.id} className={'loc ' + (value === l.id ? 'on' : '')} data-v={l.id} onClick={() => onChange(l.id)}>{locIcon(l)} {l.name}</button>)}
    {allLast && allBtn}
    {addKiosk && <button className="loc add" onClick={addKiosk}><Icon n="plus" s={14} /> Add kiosk</button>}
  </div>;
}
export function ExportBtns({ onExport }) {
  return <div className="exp no-print">
    {[['pdf', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([f, l]) => <button key={f} className="btn ghost sm" data-fmt={f} onClick={() => onExport(f)}><Icon n="download" s={14} /> {l}</button>)}
  </div>;
}

/* ---------- modal ---------- */
let modalNode = null, mver = 0; const msubs = new Set();
const memit = () => { mver++; msubs.forEach(f => f()); };
export function openModal(node) { modalNode = node; memit(); }
export function closeModal() { modalNode = null; memit(); }
export function ModalHost() {
  useSyncExternalStore(cb => { msubs.add(cb); return () => msubs.delete(cb); }, () => mver);
  if (!modalNode) return null;
  return <div className="modal" onMouseDown={e => { if (e.target === e.currentTarget) closeModal(); }}>{modalNode}</div>;
}
export function Modal({ title, wide, children, onSave, saveText = 'Save', hideSave, cancelText = 'Cancel', extra }) {
  const ref = useRef(null);
  useEffect(() => {
    const first = ref.current && ref.current.querySelector('.modal-body input:not([type=date]):not([type=file]), .modal-body select');
    const t = setTimeout(() => { if (first && !ref.current.querySelector('.modal-body').contains(document.activeElement)) first.focus(); }, 50);
    const esc = e => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', esc);
    return () => { clearTimeout(t); document.removeEventListener('keydown', esc); };
  }, []);
  return <div className={'modal-card ' + (wide ? 'wide' : '')} role="dialog" aria-modal="true" ref={ref}>
    <div className="modal-head"><h3>{title}</h3><button className="icon-btn" title="Close" onClick={closeModal}><Icon n="x" /></button></div>
    <div className="modal-body">{children}</div>
    <div className="modal-foot">{extra}<button className="btn ghost" onClick={closeModal}>{cancelText}</button>{!hideSave && <button className="btn primary" id="m-save" onClick={onSave}><Icon n="check" s={16} /> {saveText}</button>}</div>
  </div>;
}

/* ---------- toasts ---------- */
let toasts = [], tver = 0; const tsubs = new Set();
const temit = () => { tver++; tsubs.forEach(f => f()); };
export function toast(msg, type = 'ok') {
  const id = Math.random(); toasts = [...toasts.slice(-2), { id, msg, type, out: false }]; temit();
  setTimeout(() => { toasts = toasts.map(t => t.id === id ? { ...t, out: true } : t); temit(); }, type === 'err' ? 4200 : 2400);
  setTimeout(() => { toasts = toasts.filter(t => t.id !== id); temit(); }, type === 'err' ? 4600 : 2800);
}
export function Toasts() {
  useSyncExternalStore(cb => { tsubs.add(cb); return () => tsubs.delete(cb); }, () => tver);
  return <div id="toasts">{toasts.map(t => <div key={t.id} className={'toast ' + t.type + (t.out ? ' out' : '')}>{t.msg}</div>)}</div>;
}

/* ---------- counted cash vs balance ---------- */
export function countState(auto, counted, fin) {
  const v = auto ? r2(fin) : num(counted), diff = r2(v - fin);
  if (Math.abs(diff) < 0.005) return { cls: 'green', val: 'Matched ✓', note: auto ? 'Auto-filled — type the counted cash to check' : 'Counted cash = balance in hand', diff: 0 };
  return { cls: 'red', val: (diff < 0 ? 'Short ' : 'Excess ') + fmtN(Math.abs(diff)), note: '⚠ Counted ' + fmtN(v) + ' but balance is ' + fmtN(fin), diff };
}
export function diffText(diff) {
  if (diff === null) return '—';
  if (Math.abs(diff) < 0.005) return 'Matched ✓';
  return (diff < 0 ? 'Short ' : 'Excess ') + fmtN(Math.abs(diff));
}
