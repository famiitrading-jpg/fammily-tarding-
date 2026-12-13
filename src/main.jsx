import { createRoot } from 'react-dom/client';
import './styles.css';
import { S, rangeOf, today } from './lib/core.js';
import { boot } from './lib/store.js';
import App from './App.jsx';
import * as core from './lib/core.js';
import * as store from './lib/store.js';

// Test / support hook (only when famii_debug is set in this browser).
try { if (localStorage.getItem('famii_debug')) window.__famii = { core, store }; } catch (e) { }

const m0 = rangeOf('month')[0];
Object.assign(S, { page: 'home', purFrom: m0, purTo: today(), purchFilter: 'all', vanDate: today(), kioskDate: today(), kioskLoc: null, repFrom: m0, repTo: today(), homeFrom: m0, homeTo: today(), prodSearch: '', prodLoc: 'all', stockKind: 'closing', repLoc: 'all', repTab: 'pl', repGroup: 'day', stockDate: today(), stockLoc: null });
createRoot(document.getElementById('root')).render(<App />);
boot();
