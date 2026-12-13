// Line icons (static, trusted markup).
export const ICONS = {
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6"/>',
  truck: '<path d="M1 5h13v11H1zM14 9h4.5L22 12.5V16h-8z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9.5 20v-5h5v5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M1 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1M16 4a4 4 0 0 1 0 8M23 21v-1a6 6 0 0 0-4-5.6"/>',
  cloud: '<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.3 12 4 4 0 0 0 6 19z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>', check: '<path d="M20 6L9 17l-5-5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  warehouse: '<path d="M3 21V8.5L12 4l9 4.5V21"/><path d="M7 21v-8h10v8M7 17h10"/>',
  pie: '<path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>'
};
export const ICECREAM_SVG = `<svg viewBox="0 0 220 290" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
 <linearGradient id="hc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0"/><stop offset="1" stop-color="#e08a3c"/></linearGradient>
 <clipPath id="hcc"><path d="M60 152 L110 278 L160 152 Z"/></clipPath>
 <radialGradient id="s1" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#ffd0e1"/><stop offset="1" stop-color="#ff4d8d"/></radialGradient>
 <radialGradient id="s2" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#d4fff3"/><stop offset="1" stop-color="#1fbf9f"/></radialGradient>
 <radialGradient id="s3" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff3c9"/><stop offset="1" stop-color="#ffa53c"/></radialGradient>
</defs>
<ellipse cx="110" cy="282" rx="42" ry="6" fill="rgba(40,0,60,.22)"/>
<path d="M60 152 L110 278 L160 152 Z" fill="url(#hc)"/>
<g clip-path="url(#hcc)" stroke="#b5651d" stroke-width="2.6" opacity=".42">
 <path d="M30 150 L150 290 M55 145 L175 285 M80 140 L200 280 M105 140 L225 280"/>
 <path d="M190 150 L70 290 M165 145 L45 285 M140 140 L20 280 M115 140 L-5 280"/>
</g>
<circle cx="80" cy="134" r="32" fill="url(#s2)"/>
<circle cx="140" cy="134" r="32" fill="url(#s3)"/>
<rect x="55" y="146" width="110" height="14" rx="7" fill="#f2b366"/>
<rect x="55" y="146" width="110" height="5" rx="2.5" fill="#ffd59a"/>
<circle cx="110" cy="96" r="40" fill="url(#s1)"/>
<path d="M72 108 q5 18 12 6 q6 20 14 4 q6 12 12 0 q7 18 15 2 q6 10 12 -6 L140 100 L72 100z" fill="#ff5d93"/>
<ellipse cx="94" cy="80" rx="11" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 94 80)"/>
<g stroke-linecap="round" stroke-width="4.2">
 <path d="M98 72 l7 -3" stroke="#fff"/><path d="M118 70 l5 5" stroke="#ffd166"/><path d="M130 90 l7 -2" stroke="#7ee0c3"/>
 <path d="M104 100 l4 6" stroke="#a78bfa"/><path d="M86 94 l-2 7" stroke="#fff"/><path d="M120 106 l7 2" stroke="#ffd166"/>
 <path d="M112 86 l-6 2" stroke="#7ee0c3"/>
</g>
<path d="M112 58 q6 -22 22 -30" stroke="#3f6212" stroke-width="3.2" fill="none" stroke-linecap="round"/>
<circle cx="111" cy="60" r="11.5" fill="#e11d48"/><circle cx="107" cy="56" r="3.2" fill="#fff" opacity=".7"/>
<circle cx="40" cy="60" r="5" fill="#fff" opacity=".5"/><circle cx="185" cy="40" r="7" fill="#fff" opacity=".35"/><circle cx="196" cy="120" r="4" fill="#fff" opacity=".5"/>
</svg>`;
