import { useState } from 'react';
import { diffDays, addDays, fmtDate, TODAY } from '../engine/core';
import { downstream, type Node } from '../engine/schedule';

export const Legend = ({ items }: { items: [string, string][] }) => <div className="legend">{items.map(([l, c]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>;

/** Horizontal bars; every row drills down into its records. */
export function HBars({ data, format = String, onPick, color = 'var(--s1)' }: { data: { label: string; value: number; note?: string; key?: string }[]; format?: (n: number) => string; onPick?: (key: string) => void; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return <div className="hbars">{data.map((d) => <button key={d.label} className={onPick ? 'pick' : ''} title={`${d.label}: ${format(d.value)}${d.note ? ' · ' + d.note : ''}`} onClick={() => onPick?.(d.key ?? d.label)}><span>{d.label}</span><div><i style={{ width: `${(d.value / max) * 100}%`, background: color, minWidth: d.value ? 3 : 0 }} /></div><b>{format(d.value)}</b></button>)}</div>;
}
export function Pairs({ data, a, b, format = (n: number) => `${n}%`, max: m }: { data: { label: string; a: number; b: number }[]; a: string; b: string; format?: (n: number) => string; max?: number }) {
  const max = m ?? Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return <div><Legend items={[[a, 'var(--s-base)'], [b, 'var(--s1)']]} /><div className="pairs">{data.map((d) => <div key={d.label} title={`${d.label} — ${a} ${format(d.a)}, ${b} ${format(d.b)}`}><span>{d.label}</span><div><p><i style={{ width: `${(d.a / max) * 82}%`, background: 'var(--s-base)' }} /><em>{format(d.a)}</em></p><p><i style={{ width: `${(d.b / max) * 82}%`, background: 'var(--s1)' }} /><em>{format(d.b)}</em></p></div></div>)}</div></div>;
}
export function StackBar({ parts, onPick }: { parts: { label: string; value: number; color: string }[]; onPick?: (label: string) => void }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return <div><div className="stack">{parts.filter((p) => p.value).map((p) => <button key={p.label} style={{ flex: p.value / total, background: p.color }} title={`${p.label}: ${p.value}`} aria-label={`${p.label}: ${p.value}`} onClick={() => onPick?.(p.label)} />)}</div><div className="legend">{parts.map((p) => <button key={p.label} onClick={() => onPick?.(p.label)}><i style={{ background: p.color }} />{p.label} <b>{p.value}</b></button>)}</div></div>;
}

export function Line({ points, labels, unit, hi, lo, height = 190 }: { points: number[]; labels: string[]; unit: string; hi?: number; lo?: number; height?: number }) {
  const [h, setH] = useState<number | null>(null);
  const W = 640, H = height, L = 50, R = 10, T = 14, B = 24;
  const all = [...points, ...(hi !== undefined ? [hi] : []), ...(lo !== undefined ? [lo] : [])];
  const min = Math.min(...all), max = Math.max(...all), pad = (max - min) * 0.12 || 1, y0 = min - pad, y1 = max + pad;
  const x = (i: number) => L + (i / Math.max(1, points.length - 1)) * (W - L - R), y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const out = (v: number) => (hi !== undefined && v > hi) || (lo !== undefined && v < lo);
  const f = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));
  return (
    <div className="line-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Trend in ${unit}`} onMouseLeave={() => setH(null)} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setH(Math.max(0, Math.min(points.length - 1, Math.round(((px - L) / (W - L - R)) * (points.length - 1))))); }}>
        {[0, 0.5, 1].map((k) => { const v = y0 + k * (y1 - y0); return <g key={k}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 3} textAnchor="end">{f(v)}</text></g>; })}
        {[hi, lo].map((v, i) => v !== undefined && <g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="limit" /><text x={W - R} y={y(v) - 4} textAnchor="end" className="limit-t">{i ? 'Low' : 'High'} limit {v}</text></g>)}
        <path d={points.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')} className="series" />
        {points.map((v, i) => out(v) && <circle key={i} cx={x(i)} cy={y(v)} r={4} className="breach" />)}
        {[0, Math.floor(points.length / 2), points.length - 1].map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{labels[i]}</text>)}
        {h !== null && <g><line x1={x(h)} x2={x(h)} y1={T} y2={H - B} className="cross" /><circle cx={x(h)} cy={y(points[h])} r={4.5} className="dot" /></g>}
      </svg>
      {h !== null && <div className="tip" style={{ left: `${Math.min(88, Math.max(12, (x(h) / W) * 100))}%` }}><b>{f(points[h])} {unit}</b><span>{labels[h]}{out(points[h]) ? ' · outside limit' : ''}</span></div>}
    </div>
  );
}

const STATUS_CLASS: Record<string, string> = { Done: 'good', Overdue: 'bad', 'At Risk': 'warn', Blocked: 'warn', 'In Progress': 'info', Planned: 'mute' };

export function Gantt({ nodes, selected, onSelect }: { nodes: Node[]; selected?: string; onSelect: (id: string) => void }) {
  if (!nodes.length) return null;
  const start = nodes.reduce((m, n) => (n.start < m ? n.start : m), nodes[0].start).slice(0, 8) + '01';
  const end = addDays(nodes.reduce((m, n) => { const e = n.forecast > n.end ? n.forecast : n.end; return e > m ? e : m; }, nodes[0].end), 14);
  const span = diffDays(end, start); const pos = (d: string) => (diffDays(d, start) / span) * 100;
  const months: string[] = []; for (let d = start; d < end; d = addDays(d, 32).slice(0, 8) + '01') months.push(d);
  const down = new Set(selected ? downstream(nodes, selected).map((n) => n.id) : []);
  return (
    <>
      <div className="gantt-scroll">
        <div className="gantt">
          <div className="g-head"><span>Activity</span><div>{months.map((m) => <em key={m} style={{ left: `${pos(m)}%` }}>{fmtDate(m).slice(3)}</em>)}</div></div>
          {nodes.map((n) => (
            <button key={n.id} className={`g-row ${selected === n.id ? 'sel' : ''} ${down.has(n.id) ? 'down' : ''}`} onClick={() => onSelect(n.id)}>
              <span><b>{n.name}</b><small>{n.owner}</small></span>
              <div>
                {months.map((m) => <u key={m} style={{ left: `${pos(m)}%` }} />)}
                <i className="base" style={{ left: `${pos(n.start)}%`, width: `${Math.max(0.6, pos(n.end) - pos(n.start))}%` }} title={`Baseline ${fmtDate(n.start)} – ${fmtDate(n.end)}`} />
                <i className={`fc ${STATUS_CLASS[n.status]}`} style={{ left: `${pos(n.start)}%`, width: `${Math.max(0.6, pos(n.forecast) - pos(n.start))}%` }} title={`${n.status} · ${n.doneOn ? 'completed' : 'forecast'} ${fmtDate(n.forecast)}${n.slip ? ` (+${n.slip} d)` : ''}`} />
                {n.milestone && <b className={`ms ${STATUS_CLASS[n.status]}`} style={{ left: `${pos(n.forecast)}%` }} />}
                {n.slip > 0 && <em className="slip" style={{ left: `${pos(n.forecast)}%` }}>+{n.slip}d</em>}
                <s style={{ left: `${pos(TODAY)}%` }} />
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="legend"><span><i style={{ background: 'var(--s-base)' }} />Baseline</span><span><i className="good" />Done</span><span><i className="info" />In progress</span><span><i className="warn" />At risk / blocked</span><span><i className="bad" />Overdue</span><span><i style={{ background: 'var(--ink)', width: 2 }} />Demo date</span></div>
    </>
  );
}

export function DepGraph({ nodes, selected, onSelect }: { nodes: Node[]; selected?: string; onSelect: (id: string) => void }) {
  const depth = new Map<string, number>();
  const d = (n: Node): number => { if (!depth.has(n.id)) depth.set(n.id, n.deps.length ? 1 + Math.max(...n.deps.map((x) => { const p = nodes.find((y) => y.id === x); return p ? d(p) : 0; })) : 0); return depth.get(n.id)!; };
  nodes.forEach(d);
  const cols: Node[][] = []; nodes.forEach((n) => (cols[depth.get(n.id)!] ??= []).push(n));
  const W = 176, H = 64, GX = 40, GY = 14;
  const height = Math.max(...cols.map((c) => c.length)) * (H + GY) + 10;
  const at = new Map<string, [number, number]>();
  cols.forEach((c, i) => c.forEach((n, k) => at.set(n.id, [i * (W + GX) + 6, k * (H + GY) + (height - c.length * (H + GY)) / 2 + GY / 2])));
  const down = new Set(selected ? [selected, ...downstream(nodes, selected).map((n) => n.id)] : []);
  return (
    <div className="graph-scroll" ref={(el) => { if (el && !el.dataset.init) { el.dataset.init = '1'; const first = nodes.find((n) => !n.doneOn); if (first) el.scrollLeft = Math.max(0, at.get(first.id)![0] - W - GX); } }}>
      <svg width={cols.length * (W + GX)} height={height} className="graph">
        {nodes.flatMap((n) => n.deps.map((dep) => { const a = at.get(dep), b = at.get(n.id); if (!a || !b) return null; const x1 = a[0] + W, y1 = a[1] + H / 2, x2 = b[0], y2 = b[1] + H / 2; const hot = down.has(dep) && down.has(n.id); const src = nodes.find((x) => x.id === dep)!; return <path key={dep + n.id} d={`M${x1},${y1} C${x1 + GX},${y1} ${x2 - GX},${y2} ${x2},${y2}`} className={`edge ${hot ? 'hot' : ''} ${src.slip && !src.doneOn ? 'risk' : ''}`} />; }))}
        {nodes.map((n) => { const [x, y] = at.get(n.id)!; return (
          <g key={n.id} transform={`translate(${x},${y})`} className={`node ${STATUS_CLASS[n.status]} ${selected === n.id ? 'sel' : ''} ${selected && !down.has(n.id) ? 'faded' : ''}`} onClick={() => onSelect(n.id)} tabIndex={0} role="button" aria-label={`${n.name}, ${n.status}`} onKeyDown={(e) => e.key === 'Enter' && onSelect(n.id)}>
            <rect className="box" width={W} height={H} rx={9} /><rect width={4} height={H - 18} x={7} y={9} rx={2} className="bar" />
            <foreignObject x={17} y={4} width={W - 22} height={H - 6}><div><b>{n.name}</b><small>{n.status} · {fmtDate(n.forecast)}{n.slip ? ` +${n.slip}d` : ''}</small></div></foreignObject>
          </g>); })}
      </svg>
    </div>
  );
}
