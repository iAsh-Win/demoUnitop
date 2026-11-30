import { useMemo, useState, type ReactNode } from 'react';
import { Search, ArrowUpDown, ArrowUp, ArrowDown, Download } from 'lucide-react';
import { Empty, Btn } from './kit';
import { download, toCsv } from '../engine/core';

export interface Col<T> { label: string; value: (r: T) => string | number; render?: (r: T) => ReactNode; num?: boolean; hide?: boolean }
export function Table<T>({ rows, cols, filters = [], onRow, name = 'records', empty = 'No records yet', page = 10, toolbar, search = true, initialFilter }: {
  rows: T[]; cols: Col<T>[]; filters?: { label: string; value: (r: T) => string }[]; onRow?: (r: T) => void; name?: string; empty?: string; page?: number; toolbar?: ReactNode; search?: boolean; initialFilter?: Record<string, string>;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Record<string, string>>(initialFilter ?? {});
  const [sort, setSort] = useState<{ i: number; d: 1 | -1 } | null>(null);
  const [p, setP] = useState(0);
  let out = useMemo(() => {
    let r = rows.filter((row) => filters.every((f) => !sel[f.label] || f.value(row) === sel[f.label]));
    if (q) r = r.filter((row) => cols.some((c) => String(c.value(row)).toLowerCase().includes(q.toLowerCase())));
    if (sort) { const v = cols[sort.i].value; r = [...r].sort((a, b) => { const x = v(a), y = v(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true })) * sort.d; }); }
    return r;
  }, [rows, q, sel, sort]);
  const pages = Math.max(1, Math.ceil(out.length / page)); const cur = Math.min(p, pages - 1);
  const active = q || Object.values(sel).some(Boolean);
  return (
    <div className="table-wrap">
      <div className="table-tools">
        {search && <label className="search"><Search size={14} /><input aria-label={`Search ${name}`} placeholder={`Search ${name}`} value={q} onChange={(e) => { setQ(e.target.value); setP(0); }} /></label>}
        {filters.map((f) => <select key={f.label} aria-label={f.label} value={sel[f.label] ?? ''} onChange={(e) => { setSel({ ...sel, [f.label]: e.target.value }); setP(0); }}><option value="">{f.label}: All</option>{[...new Set([...rows.map(f.value), ...(sel[f.label] ? [sel[f.label]] : [])])].filter(Boolean).sort().map((o) => <option key={o}>{o}</option>)}</select>)}
        {active && <Btn size="sm" kind="ghost" onClick={() => { setQ(''); setSel({}); }}>Clear filters</Btn>}
        <span className="grow" />
        {toolbar}
        <Btn size="sm" kind="ghost" title="Export CSV" icon={<Download size={14} />} onClick={() => download(`${name.replace(/\s+/g, '-')}-demo.csv`, toCsv([cols.map((c) => c.label), ...out.map((r) => cols.map((c) => c.value(r)))]), 'text/csv')}>CSV</Btn>
      </div>
      {!out.length ? <Empty title={active ? 'No matching records' : empty} hint={active ? 'Adjust the search or filters.' : undefined} /> : (
        <div className="table-scroll"><table>
          <thead><tr>{cols.map((c, i) => <th key={c.label} className={c.num ? 'num' : ''} aria-sort={sort?.i === i ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}><button onClick={() => setSort(sort?.i === i ? (sort.d === 1 ? { i, d: -1 } : null) : { i, d: 1 })}>{c.label}{sort?.i === i ? (sort.d === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={11} className="dim" />}</button></th>)}</tr></thead>
          <tbody>{out.slice(cur * page, (cur + 1) * page).map((r, k) => <tr key={(r as { id?: string }).id ?? k} className={onRow ? 'click' : ''} tabIndex={onRow ? 0 : undefined} onClick={() => onRow?.(r)} onKeyDown={(e) => e.key === 'Enter' && onRow?.(r)}>{cols.map((c) => <td key={c.label} className={c.num ? 'num' : ''}>{c.render ? c.render(r) : c.value(r)}</td>)}</tr>)}</tbody>
        </table></div>
      )}
      {out.length > page && <div className="pager"><span>{cur * page + 1}–{Math.min((cur + 1) * page, out.length)} of {out.length}</span><Btn size="sm" disabled={!cur} onClick={() => setP(cur - 1)}>Previous</Btn><Btn size="sm" disabled={cur >= pages - 1} onClick={() => setP(cur + 1)}>Next</Btn></div>}
    </div>
  );
}
