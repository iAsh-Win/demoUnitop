// Fixed demo reference date keeps every illustrative record internally consistent.
export const TODAY = '2026-11-30';

const DAY = 86_400_000;
export const toMs = (d: string) => Date.parse(d.slice(0, 10) + 'T00:00:00Z');
export const addDays = (d: string, n: number) => new Date(toMs(d) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a: string, b: string) => Math.round((toMs(a) - toMs(b)) / DAY);
export const maxDate = (...d: (string | undefined)[]) => d.filter(Boolean).sort().pop() as string;

/** Demo date combined with the presenter's wall clock, for audit stamps. */
export const nowStamp = () => {
  const t = new Date();
  return `${TODAY} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (d?: string) => {
  if (!d) return '—';
  const [y, m, day] = d.slice(0, 10).split('-');
  return `${day} ${MONTHS[+m - 1]} ${y.slice(2)}`;
};
export const fmtStamp = (d?: string) => (d ? `${fmtDate(d)}${d.length > 10 ? ', ' + d.slice(11) : ''}` : '—');

export const inr = (n: number) => {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(2)} L`;
  return `${s}₹${Math.round(a).toLocaleString('en-IN')}`;
};

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
export const by = <T extends { id: string }>(list: T[], id?: string) => list.find((x) => x.id === id);

export function download(name: string, content: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob(['﻿' + content], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const toCsv = (rows: (string | number)[][]) =>
  rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

/** Printable report in a new window (the browser's print dialog gives PDF export). */
export function printReport(title: string, html: string) {
  const w = window.open('', '_blank');
  if (!w) { download(title + '.html', html, 'text/html'); return; }
  w.document.write(`<!doctype html><title>${title}</title><style>
  body{font:13px/1.55 'Segoe UI',sans-serif;color:#10283a;max-width:780px;margin:32px auto;padding:0 20px}
  h1{font-size:21px;border-bottom:3px solid #009ce0;padding-bottom:8px}h2{font-size:15px;color:#0071a6;margin-top:22px}
  table{border-collapse:collapse;width:100%}td,th{border:1px solid #cfdde6;padding:5px 8px;text-align:left;vertical-align:top}
  .tag{color:#9a5b00;font-weight:600}</style>
  <p class="tag">DEMO DATA — illustrative records, not a live Unitop document</p><h1>${title}</h1>${html}`);
  w.document.close(); w.focus();
  setTimeout(() => w.print(), 300);
}
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const htmlTable = (head: string[], rows: unknown[][]) =>
  `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
