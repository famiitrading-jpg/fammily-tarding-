// PDF / Excel / CSV downloads.
import { DB, r2, fmtCell, repToCSV, repToXLSHTML } from './core.js';

export function downloadFile(name, content, type) {
  const b = new Blob([content], { type }); const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
export async function exportXLSX(rp) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new(), used = new Set();
  rp.sheets.forEach(sh => {
    const aoa = [[rp.title], [rp.subtitle || ''], [], sh.head, ...sh.rows.map(r => r.map(v => typeof v === 'number' ? r2(v) : v))];
    if (sh.foot) aoa.push(sh.foot.map(v => typeof v === 'number' ? r2(v) : v));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = sh.head.map((h, i) => ({ wch: Math.max(12, String(h).length + 2, ...sh.rows.map(r => String(r[i] == null ? '' : r[i]).length + 2)) }));
    for (let R = 4; R < aoa.length; R++) (sh.fmt || []).forEach((f, C) => { const a = XLSX.utils.encode_cell({ r: R, c: C }); if (ws[a] && ws[a].t === 'n') ws[a].z = f === 'money' ? '#,##0.00' : '#,##0.##'; });
    let nm = String(sh.name).replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31) || 'Sheet', base = nm, i = 2;
    while (used.has(nm)) nm = base.slice(0, 28) + ' ' + i++;
    used.add(nm); XLSX.utils.book_append_sheet(wb, ws, nm);
  });
  XLSX.writeFile(wb, rp.file + '.xlsx');
}
export async function exportPDF(rp) {
  const { jsPDF } = await import('jspdf'); const autoTable = (await import('jspdf-autotable')).default;
  const wide = Math.max(...rp.sheets.map(sh => sh.head.length)) > 6;
  const doc = new jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const clean = v => String(v).replace(/[−–—]/g, '-').replace(/[^\x20-\x7E -ÿ]/g, '');
  doc.setFillColor(139, 92, 246); doc.rect(0, 0, W, 6, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(31, 20, 48); doc.text(clean(DB.settings.company), 40, 42);
  doc.setFontSize(12); doc.text(clean(rp.title.replace(DB.settings.company + ' — ', '')), 40, 62);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(110, 100, 130);
  doc.text(doc.splitTextToSize(clean(rp.subtitle || ''), W - 80), 40, 78);
  let y = 98;
  rp.sheets.forEach((sh, si) => {
    if (y > H - 120) { doc.addPage(); y = 50; }
    if (rp.sheets.length > 1) { doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(31, 20, 48); doc.text(clean(sh.name), 40, y); y += 8; }
    const fm = sh.fmt || [], colStyles = {};
    fm.forEach((f, i) => { if (f !== 'text' && f !== 'date') colStyles[i] = { halign: 'right' }; });
    autoTable(doc, {
      startY: y, head: [sh.head.map(clean)], body: sh.rows.map(r => r.map((v, i) => clean(fmtCell(v, fm[i])))),
      foot: sh.foot ? [sh.foot.map((v, i) => clean(fmtCell(v, fm[i])))] : undefined, showFoot: 'lastPage',
      theme: 'grid', margin: { left: 40, right: 40 }, styles: { fontSize: 8.5, cellPadding: 4, lineColor: [235, 228, 242], lineWidth: 0.5, textColor: [40, 30, 55] },
      headStyles: { fillColor: [139, 92, 246], textColor: 255, fontStyle: 'bold', halign: 'center' },
      footStyles: { fillColor: [243, 237, 255], textColor: [31, 20, 48], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [251, 249, 255] }, columnStyles: colStyles,
      didParseCell: d => { const ff = fm[d.column.index]; if (d.section !== 'head' && ff && ff !== 'text' && ff !== 'date') d.cell.styles.halign = 'right'; }
    });
    y = doc.lastAutoTable.finalY + 26;
  });
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(150, 140, 165); doc.text('Printed ' + new Date().toLocaleString('en-GB') + '   ·   Page ' + i + ' of ' + n, 40, H - 20); }
  doc.save(rp.file + '.pdf');
}

export async function runExport(rp, fmt, toast) {
  if (!rp) return toast('Nothing to export here yet', 'err');
  try {
    if (fmt === 'csv') { downloadFile(rp.file + '.csv', repToCSV(rp), 'text/csv'); toast('CSV file downloaded'); return; }
    toast(fmt === 'pdf' ? 'Preparing PDF…' : 'Preparing Excel file…');
    if (fmt === 'xlsx') await exportXLSX(rp); else await exportPDF(rp);
    toast((fmt === 'pdf' ? 'PDF' : 'Excel file') + ' downloaded');
  } catch (e) {
    console.error(e);
    if (fmt === 'xlsx') { downloadFile(rp.file + '.xls', repToXLSHTML(rp), 'application/vnd.ms-excel'); toast('Saved a simple Excel file'); }
    else toast('Could not build the PDF: ' + (e.message || e), 'err');
  }
}
