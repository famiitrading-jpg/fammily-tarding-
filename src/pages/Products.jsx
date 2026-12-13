// Products (codes, prices, pictures, where sold).
import { useState } from 'react';
import { DB, S, uid, num, fmtN, byName, colorFor, color2, hexA, initials, locs, locById, locIcon, prodAt, prodAll, prodLocText } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Empty, MoneyField, Modal, openModal, closeModal, toast, setUI, useUI } from '../ui.jsx';
import { nav } from '../App.jsx';

const prod = id => DB.products.find(p => p.id === id);
export async function compressImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 280, s = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    let q = 0.75, data = c.toDataURL('image/jpeg', q);
    while (data.length > 34000 && q > 0.35) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
    return data;
  } finally { URL.revokeObjectURL(url); }
}
const sizeKB = d => Math.round(d.length * 0.75 / 1024) + ' KB';

export default function Products() {
  useUI();
  const q = (S.prodSearch || '').trim().toLowerCase();
  const list = DB.products.slice().sort((a, b) => String(a.code || '~').localeCompare(String(b.code || '~')) || byName(a, b))
    .filter(p => (S.prodLoc === 'all' || !locById(S.prodLoc) || prodAt(p, S.prodLoc)) && (!q || p.name.toLowerCase().includes(q) || String(p.code || '').toLowerCase().includes(q) || String(p.category || '').toLowerCase().includes(q)));
  const del = p => { if (!confirm('Delete product “' + p.name + '”?\n\nPast purchases and sales keep their records.')) return; commit(d => { d.products = d.products.filter(x => x.id !== p.id); }); toast('Product deleted'); };
  return <>
    <div className="toolbar"><div style={{ position: 'relative', minWidth: 280 }}><input id="prod-q" placeholder="Search by name, code or category…" value={S.prodSearch || ''} onChange={e => setUI({ prodSearch: e.target.value })} /></div>
      <span className="muted">{DB.products.length} product{DB.products.length === 1 ? '' : 's'}</span><div className="spacer" />
      <button className="btn ghost" onClick={() => nav('prices')}><Icon n="tag" s={16} /> Edit all prices</button>
      <button className="btn primary" data-act="prod-new" onClick={() => productModal()}><Icon n="plus" s={16} /> Add Product</button></div>
    <div className="loc-tabs"><button className={'loc ' + (S.prodLoc === 'all' ? 'on' : '')} onClick={() => setUI({ prodLoc: 'all' })}>All products</button>{locs().map(l => <button key={l.id} className={'loc ' + (S.prodLoc === l.id ? 'on' : '')} onClick={() => setUI({ prodLoc: l.id })}>{locIcon(l)} {l.name}</button>)}</div>
    <div id="pgrid">{!DB.products.length ? <Empty t="No products yet" s="Click “Add Product” to add your first ice cream with its code, prices and picture." />
      : !list.length ? <Empty t="No match" s="Try another name or code." e="🔍" />
        : <div className="pgrid">{list.map(p => { const c = colorFor(p.name), c2 = color2(p.name); return <div className="pcard" key={p.id}>
          <div className="img" style={{ background: `linear-gradient(135deg,${hexA(c, .85)},${hexA(c2, .85)})` }}>{p.image ? <img src={p.image} alt="" /> : <span className="ini">{initials(p.name)}</span>}</div>
          <div className="body">{p.code && <span className="code">{p.code}</span>}<h4>{p.name}</h4><div className="muted small">{p.category || 'No category'} · {p.unit || 'pcs'}</div><div className="small" style={{ marginTop: 4, color: '#7c3aed', fontWeight: 700 }}>📍 {prodLocText(p)}</div>
            <div className="prices"><div className="pv"><small>Van sale</small><b>{fmtN(p.vanPrice)}</b><em className="cost">Cost {fmtN(p.vanCost)}</em></div><div className="pk"><small>Kiosk sale</small><b>{fmtN(p.kioskPrice)}</b><em className="cost">Cost {fmtN(p.kioskCost)}</em></div></div></div>
          <div className="acts"><button className="btn ghost sm" data-act="prod-edit" onClick={() => productModal(p.id)}><Icon n="edit" s={14} /> Edit</button><div className="spacer" /><button className="icon-btn red" title="Delete" onClick={() => del(p)}><Icon n="trash" s={16} /></button></div></div>; })}</div>}</div>
  </>;
}

export function productModal(id) { openModal(<ProductForm key={Math.random()} id={id} />); }
function ProductForm({ id }) {
  const p = id ? prod(id) : { code: '', name: '', category: '', unit: 'pcs', vanCost: '', vanPrice: '', kioskCost: '', kioskPrice: '', image: '', locations: [] };
  const s0 = v => v === '' || v == null ? '' : String(v);
  const [f, setF] = useState({ code: p.code || '', name: p.name || '', category: p.category || '', unit: p.unit || 'pcs', vanCost: s0(p.vanCost), vanPrice: s0(p.vanPrice), kioskCost: s0(p.kioskCost), kioskPrice: s0(p.kioskPrice) });
  const [img, setImg] = useState(p.image || ''), [imgNote, setImgNote] = useState(p.image ? 'Picture size: ' + sizeKB(p.image) : 'Pictures are auto-shrunk to a very small size');
  const [allLoc, setAllLoc] = useState(prodAll(p)), [sel, setSel] = useState(() => new Set(prodAll(p) ? locs().map(l => l.id) : p.locations.filter(x => locById(x))));
  const set = patch => setF(o => ({ ...o, ...patch }));
  const cats = [...new Set(DB.products.map(x => x.category).filter(Boolean))];
  const margin = (c, s) => { c = num(c); s = num(s); return s ? `Margin ${fmtN(s - c)} (${c ? ((s - c) / c * 100).toFixed(1) + '% on cost' : '—'})` : ''; };
  const pickLoc = l => {
    if (l === 'all') { setAllLoc(true); setSel(new Set(locs().map(x => x.id))); return; }
    let ns = allLoc ? new Set() : new Set(sel); ns.has(l) ? ns.delete(l) : ns.add(l);
    if (ns.size === locs().length) { setAllLoc(true); } else setAllLoc(false);
    setSel(ns);
  };
  const onFile = async e => { const file = e.target.files[0]; if (!file) return; try { const d = await compressImage(file); setImg(d); setImgNote('Picture size: ' + sizeKB(d) + ' (compressed)'); } catch (err) { toast('Could not read that picture. Try a JPG or PNG.', 'err'); } };
  const save = () => {
    const name = f.name.trim(), code = f.code.trim();
    if (!name) return toast('Please enter the product name', 'err');
    if (code && DB.products.some(x => x.id !== id && String(x.code).toLowerCase() === code.toLowerCase())) return toast('Product code “' + code + '” is already used', 'err');
    if (!allLoc && !sel.size) return toast('Choose at least one location where this product is sold', 'err');
    const rec = { id: id || uid(), code, name, category: f.category.trim(), unit: f.unit.trim() || 'pcs', vanCost: num(f.vanCost), vanPrice: num(f.vanPrice), kioskCost: num(f.kioskCost), kioskPrice: num(f.kioskPrice), image: img, locations: allLoc ? [] : [...sel], updatedAt: Date.now() };
    commit(d => { if (id) d.products[d.products.findIndex(x => x.id === id)] = rec; else d.products.push(rec); });
    closeModal(); toast('Product saved');
  };
  return <Modal title={id ? 'Edit Product' : 'Add Product'} wide saveText="Save product" onSave={save}>
    <div className="pform">
      <div className="imgbox">
        <div className="imgprev" id="pi-prev">{img ? <img src={img} alt="" /> : 'No picture'}</div>
        <label className="btn ghost sm filebtn"><Icon n="upload" s={15} /> Upload picture<input type="file" accept="image/*" id="pi-file" hidden onChange={onFile} /></label>
        <button type="button" className="btn ghost sm" id="pi-rm" style={{ justifyContent: 'center' }} onClick={() => { setImg(''); setImgNote('Picture removed'); }}>Remove picture</button>
        <span className="hint" id="pi-size" style={{ textAlign: 'center' }}>{imgNote}</span>
      </div>
      <div>
        <div className="form-grid">
          <label>Product code<input id="pf-code" value={f.code} onChange={e => set({ code: e.target.value })} placeholder="e.g. IC-001" /></label>
          <label>Product name *<input id="pf-name" value={f.name} onChange={e => set({ name: e.target.value })} placeholder="e.g. Vanilla Cup 100ml" /></label>
          <label>Category<input id="pf-cat" list="cat-list" value={f.category} onChange={e => set({ category: e.target.value })} placeholder="Cup, Cone, Stick, Family pack…" /></label>
          <label>Unit<input id="pf-unit" list="unit-list" value={f.unit} onChange={e => set({ unit: e.target.value })} /></label>
        </div>
        <div className="sec-title">🚚 Van prices</div>
        <div className="form-grid">
          <MoneyField id="pf-vcost" label="Van cost price" value={f.vanCost} onChange={v => set({ vanCost: v })} hint="Auto-fills Van purchases" />
          <MoneyField id="pf-van" label="Van sale price" value={f.vanPrice} onChange={v => set({ vanPrice: v })} hint={<span id="pf-vm">{margin(f.vanCost, f.vanPrice)}</span>} />
        </div>
        <div className="sec-title">🏪 Kiosk prices</div>
        <div className="form-grid">
          <MoneyField id="pf-kcost" label="Kiosk cost price" value={f.kioskCost} onChange={v => set({ kioskCost: v })} hint="Auto-fills Kiosk purchases" />
          <MoneyField id="pf-kiosk" label="Kiosk sale price" value={f.kioskPrice} onChange={v => set({ kioskPrice: v })} hint={<span id="pf-km">{margin(f.kioskCost, f.kioskPrice)}</span>} />
        </div>
        <div className="sec-title">📍 Sold at</div>
        <div className="loc-tabs" id="pf-locs" style={{ margin: '0 0 6px' }}><button type="button" className={'loc ' + (allLoc ? 'on' : '')} data-l="all" onClick={() => pickLoc('all')}>✅ All locations</button>{locs().map(l => <button type="button" key={l.id} className={'loc ' + (!allLoc && sel.has(l.id) ? 'on' : '')} data-l={l.id} onClick={() => pickLoc(l.id)}>{locIcon(l)} {l.name}</button>)}</div>
        <span className="hint" id="pf-lochint">{allLoc ? 'Shown everywhere — including kiosks you add later. Tap a location to choose specific ones.' : sel.size ? 'Only shown for the selected locations (purchases, sales and stock).' : 'Tap at least one location.'}</span>
      </div>
    </div>
    <datalist id="cat-list">{cats.map(c => <option key={c} value={c} />)}</datalist>
    <datalist id="unit-list">{['pcs', 'box', 'carton', 'pack', 'litre', 'tub'].map(u => <option key={u} value={u} />)}</datalist>
  </Modal>;
}
