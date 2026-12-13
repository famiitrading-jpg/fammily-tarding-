// Bar and donut charts (SVG).
import { num, fmtN } from './lib/core.js';
import { Empty, money } from './ui.jsx';

const compact = v => { const a = Math.abs(v); return (v < 0 ? '-' : '') + (a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 1000 ? (a / 1000).toFixed(a >= 1e4 ? 0 : 1) + 'k' : String(Math.round(a))); };

export function GroupBars({ labels, series, h }) {
  const n = labels.length; if (!n) return <Empty t="Nothing to chart in this period" s="" e="📊" />;
  const phone = window.innerWidth < 820;
  const k = series.length, H = h || (phone ? 220 : 250), pt = 26, pb = 38, pl = 46, ch = H - pt - pb;
  const W = Math.max(phone ? 340 : 640, n * (k * 14 + 16) + pl);
  const all = series.flatMap(s2 => s2.values), max = Math.max(0, ...all), min = Math.min(0, ...all), span = (max - min) || 1;
  const y = v => pt + (max - v) / span * ch, gw = (W - pl) / n, bw = Math.max(4, Math.min(26, (gw - 10) / k));
  const maxLen = Math.max(...labels.map(x => String(x).length));
  const step = Math.max(1, Math.ceil((maxLen * 6.3 + 10) / gw));
  return <div className="chart-scroll"><svg viewBox={`0 0 ${W} ${H}`} style={{ minWidth: Math.min(W, Math.max(360, n * (k * 9 + 10))) }} xmlns="http://www.w3.org/2000/svg">
    {[0, 1, 2, 3, 4].map(i => { const v = max - span * i / 4, yy = y(v); return <g key={'g' + i}><line x1={pl} x2={W} y1={yy} y2={yy} stroke="#f1eaf6" strokeDasharray="4 5" /><text x={pl - 6} y={yy + 4} textAnchor="end" fontSize="10.5" fill="#9a8fab" fontWeight="600">{compact(v)}</text></g>; })}
    <line x1={pl} x2={W} y1={y(0)} y2={y(0)} stroke="#d9cfe5" />
    {labels.map((lb, i) => {
      const x0 = pl + gw * i + (gw - (bw * k + 3 * (k - 1))) / 2;
      return <g key={i}>
        {series.map((s2, j) => {
          const v = num(s2.values[i]), top = y(Math.max(v, 0)), hh = Math.abs(y(v) - y(0));
          return <g key={j}>
            {hh > 0.2 && <rect x={x0 + j * (bw + 3)} y={top} width={bw} height={hh} rx={Math.min(5, hh / 2, bw / 2)} fill={v < 0 && s2.negColor ? s2.negColor : s2.color}><title>{lb} · {s2.name}: {money(v)}</title></rect>}
            {n <= 10 && !!v && <text x={x0 + j * (bw + 3) + bw / 2} y={v >= 0 ? top - 5 : top + hh + 12} textAnchor="middle" fontSize="10" fontWeight="700" fill="#6d5f80">{compact(v)}</text>}
          </g>;
        })}
        {i % step === 0 && <text x={pl + gw * i + gw / 2} y={H - 14} textAnchor="middle" fontSize="11" fontWeight="600" fill="#7a6f86">{lb}</text>}
      </g>;
    })}
  </svg></div>;
}

export function Donut({ slices, center }) {
  slices = slices.filter(x => num(x.value) > 0);
  const tot = slices.reduce((a, x) => a + num(x.value), 0);
  if (!tot) return <div className="muted small" style={{ padding: '30px 0', textAlign: 'center' }}>No figures for this period yet.</div>;
  const R = 86, r = 54, cx = 100, cy = 100; let a0 = -Math.PI / 2;
  const pt2 = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
  const paths = slices.map((x, i) => {
    const frac = num(x.value) / tot;
    if (frac >= 0.9999) return <circle key={i} cx={cx} cy={cy} r={(R + r) / 2} fill="none" stroke={x.color} strokeWidth={R - r} />;
    const a1 = a0 + frac * Math.PI * 2, lg = frac > 0.5 ? 1 : 0;
    const [x1, y1] = pt2(a0, R), [x2, y2] = pt2(a1, R), [x3, y3] = pt2(a1, r), [x4, y4] = pt2(a0, r);
    a0 = a1;
    return <path key={i} d={`M${x1} ${y1}A${R} ${R} 0 ${lg} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${lg} 0 ${x4} ${y4}Z`} fill={x.color} stroke="#fff" strokeWidth="2"><title>{x.label}: {money(x.value)}</title></path>;
  });
  return <div className="donut"><svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">{paths}
    <text x="100" y="96" textAnchor="middle" fontSize="11" fill="#7a6f86" fontWeight="700">{center[0]}</text>
    <text x="100" y="116" textAnchor="middle" fontSize="15" fill="#1f1430" fontWeight="800">{center[1]}</text></svg>
    <div className="dlegend">{slices.map((x, i) => <div key={i}><i style={{ background: x.color }} /><span>{x.label}</span><b>{fmtN(x.value)}</b><em>{(num(x.value) / tot * 100).toFixed(1)}%</em></div>)}</div></div>;
}
export const Legend = ({ items }) => <div className="legend">{items.map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>;
export const compactMoney = n => { const a = Math.abs(n); return (n < 0 ? '-' : '') + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (a / 1000).toFixed(1) + 'k' : fmtN(a)); };
