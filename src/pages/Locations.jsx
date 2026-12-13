// Add / rename / delete locations (van warehouse, kiosks).
import { useState } from 'react';
import { DB, S, uid, locById, locRecords } from '../lib/core.js';
import { commit } from '../lib/store.js';
import { Icon, Modal, openModal, closeModal, toast, setUI } from '../ui.jsx';
import { setLeaveGuard } from '../App.jsx';

export function locationModal(id, newType) { openModal(<LocationForm key={Math.random()} id={id} newType={newType} />); }
function LocationForm({ id, newType }) {
  const l = id ? locById(id) : { name: (newType || 'kiosk') === 'van' ? 'Van Warehouse ' + (DB.locations.filter(x => x.type === 'van').length + 1) : 'Kiosk ' + (DB.locations.filter(x => x.type === 'kiosk').length + 1), type: newType || 'kiosk' };
  const [name, setName] = useState(l.name), [type, setType] = useState(l.type);
  const R = id ? locRecords(id) : { days: 0, purch: 0, counts: 0 }, used = R.days + R.purch + R.counts;
  const lastOfType = id && DB.locations.filter(x => x.type === l.type).length <= 1;
  const parts = [R.days && R.days + ' kiosk day sheet' + (R.days === 1 ? '' : 's'), R.purch && R.purch + ' purchase' + (R.purch === 1 ? '' : 's'), R.counts && R.counts + ' stock count' + (R.counts === 1 ? '' : 's')].filter(Boolean);
  const save = () => {
    const nm = name.trim(); if (!nm) return toast('Please enter a name', 'err');
    if (DB.locations.some(x => x.id !== id && x.name.trim().toLowerCase() === nm.toLowerCase())) return toast('Another location already has this name', 'err');
    const patch = {};
    commit(d => {
      if (id) Object.assign(d.locations.find(x => x.id === id), { name: nm, type, updatedAt: Date.now() });
      else { const nl = { id: uid(), name: nm, type, updatedAt: Date.now() }; d.locations.push(nl); if (S.page === 'stock') patch.stockLoc = nl.id; if (S.page === 'kiosk' && type === 'kiosk') patch.kioskLoc = nl.id; }
    });
    closeModal(); setUI(patch); toast(id ? 'Location saved' : nm + ' added');
  };
  const del = () => {
    if (!confirm('Delete “' + l.name + '”' + (parts.length ? ' and its ' + parts.join(', ') : '') + '?\n\nThis cannot be undone. (Tip: download a backup first in Data & Settings.)')) return;
    if (parts.length && !confirm('Are you sure? ' + parts.join(', ') + ' will be removed permanently.')) return;
    commit(d => { d.locations = d.locations.filter(x => x.id !== id); d.kiosk = d.kiosk.filter(x => x.locationId !== id); d.purchases = d.purchases.filter(x => x.locationId !== id); d.stockCounts = d.stockCounts.filter(x => x.locationId !== id); });
    const patch = {}; if (S.stockLoc === id) patch.stockLoc = null; if (S.kioskLoc === id) patch.kioskLoc = null; if (S.purchFilter === id) patch.purchFilter = 'all';
    setLeaveGuard(null); closeModal(); setUI(patch); toast(l.name + ' deleted');
  };
  return <Modal title={id ? 'Edit location' : (l.type === 'van' ? 'Add a van warehouse' : 'Add a kiosk')} saveText={id ? 'Save' : 'Add'} onSave={save}>
    <div className="form-grid"><label>Name<input id="l-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Kiosk – Mall of the Emirates" /></label>
      <div className="fld">Type<div className="seg" id="l-type">{[['kiosk', '🏪 Kiosk'], ['van', '🚚 Van warehouse']].map(([v, t]) => <button key={v} type="button" data-v={v} className={type === v ? 'on' : ''} disabled={!!used} onClick={() => setType(v)}>{t}</button>)}</div>
        <span className="hint">{used ? 'Type can’t change once entries exist' : 'Kiosks use Kiosk prices; a van warehouse uses Van prices'}</span></div></div>
    {id && <div className={'note ' + (lastOfType ? '' : 'warn')}>{lastOfType ? `This is your only ${l.type === 'van' ? 'van warehouse' : 'kiosk'}, so it can be renamed but not deleted.`
      : <><b>Delete this location?</b> {parts.length ? 'This also deletes its ' + parts.join(', ') + '.' : 'It has no entries yet.'}<div style={{ marginTop: 8 }}><button type="button" className="btn danger sm" id="l-del" onClick={del}><Icon n="trash" s={14} /> Delete {l.name}</button></div></>}</div>}
  </Modal>;
}
