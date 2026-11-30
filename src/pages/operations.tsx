// Inventory & traceability, manufacturing execution, quality & compliance.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { AlertTriangle, ArrowRight, CheckCircle2, Plus, Printer, Sparkles } from 'lucide-react';
import { useDb, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { dossier, genealogy, materialRadar, nextOp, opBlockers, woState } from '../engine/analytics';
import { downstream, latestRev, poLateDays, schedule } from '../engine/schedule';
import { addDays, diffDays, esc, fmtDate, fmtStamp, htmlTable, printReport, TODAY } from '../engine/core';
import { Ai, Badge, Btn, Card, Drawer, Empty, FormBtn, History, KV, Page, Progress, Ref, Spinner, Stat, Tabs, useDrawer, useSteps, Steps } from '../ui/kit';
import { Table } from '../ui/table';

export function Qr({ value, label }: { value: string; label?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => { QRCode.toDataURL(`UNITOP-DEMO|${value}`, { margin: 1, width: 220, color: { dark: '#08263c', light: '#ffffff' } }).then(setSrc).catch(() => setSrc('')); }, [value]);
  return <figure className="qr">{src ? <img src={src} alt={`QR code for ${value}`} /> : <Spinner />}<figcaption className="mono">{label ?? value}</figcaption>{src && <a className="link" href={src} download={`${value}-qr.png`}>Download label</a>}</figure>;
}

export function Genealogy({ woId }: { woId: string }) {
  const db = useDb(); const chains = genealogy(db, woId); const wo = db.workOrders.find((w) => w.id === woId);
  if (!wo) return null;
  const Node = ({ k, v, id, ok }: { k: string; v: React.ReactNode; id?: string; ok?: boolean }) => <div className={`gene-node ${ok === false ? 'warn' : ''}`}><small>{k}</small><b>{id ? <Ref id={id} /> : v}</b>{id && <span>{v}</span>}</div>;
  const eq = db.equipment.find((e) => e.woId === woId);
  return (<div className="genealogy">
    <div className="gene-root">{eq && <><Node k="Finished equipment" id={eq.id} v={eq.tag} /><ArrowRight size={14} /></>}<Node k="Assembly" v={`${wo.equipment} (${wo.tag})`} /><ArrowRight size={14} /><Node k="Work order" id={wo.id} v={wo.status} /></div>
    {chains.map(({ bom, chains: c }) => <div key={bom.id} className="gene-line"><div className="gene-bom"><b>{bom.description}</b><small>{bom.id}</small></div>
      {!c.length ? <div className="gene-chain"><Node k="Material lot" v={bom.stockQty ? 'From general stock — no heat tracking required' : 'Not yet received'} id={bom.stockQty ? undefined : bom.poId} ok={!!bom.stockQty} /></div> : c.map((x) => <div key={x.batch.id} className="gene-chain">
        <Node k="Material issue" v={x.issue.length ? `${x.issue.reduce((s, m) => s + m.qty, 0)} ${x.batch.uom} · ${fmtDate(x.issue[0].date)}` : 'Not issued'} /><ArrowRight size={14} />
        <Node k="Batch / heat" id={x.batch.id} v={x.batch.heatNo} /><ArrowRight size={14} />
        {x.grn && <><Node k="Receipt" id={x.grn.id} v={fmtDate(x.grn.date)} /><ArrowRight size={14} /></>}
        {x.supplier && <><Node k="Supplier" id={x.supplier.id} v={x.supplier.name} /><ArrowRight size={14} /></>}
        {x.cert ? <Node k="Certificate" id={x.cert.id} v={x.cert.status} ok={x.cert.status === 'Verified'} /> : x.inspection ? <Node k="Inspection" id={x.inspection.id} v={x.inspection.status} ok={x.inspection.status === 'Passed'} /> : <Node k="Certificate" v="Not applicable" />}
      </div>)}</div>)}
  </div>);
}

export function Inventory() {
  const db = useDb(); const [open, setOpen] = useDrawer(); const [wo, setWo] = useState('WO-026-01');
  const stock = db.stock.find((s) => s.id === open), lot = db.batches.find((b) => b.id === open), grn = db.receipts.find((g) => g.id === open);
  return (
    <Page title="Inventory & Material Traceability" sub="Locations, reservations, inspection holds, heat numbers and equipment genealogy">
      <div className="stats"><Stat label="Stock items" value={db.stock.length} /><Stat label="Below minimum" value={db.stock.filter((s) => s.onHand < s.min).length} t="warn" /><Stat label="Lots in quarantine" value={db.batches.filter((b) => b.status === 'Quarantine').length} t="warn" /><Stat label="Rejected lots" value={db.batches.filter((b) => b.status === 'Rejected').length} /><Stat label="Reserved lines" value={db.stock.filter((s) => s.reserved).length} /></div>
      <Tabs tabs={['Stock', 'Lots & heat numbers', 'Receipts', 'Movements', 'Genealogy', 'Project availability']}>{(t) => t === 'Stock' ? (
        <Card flush><Table name="stock" rows={db.stock} onRow={(s) => setOpen(s.id)} filters={[{ label: 'Category', value: (s) => s.category }, { label: 'Location', value: (s) => s.location }, { label: 'Level', value: (s) => (s.onHand < s.min ? 'Low' : 'OK') }]} cols={[{ label: 'Code', value: (s) => s.id }, { label: 'Description', value: (s) => s.description }, { label: 'Category', value: (s) => s.category }, { label: 'Location', value: (s) => s.location }, { label: 'On hand', value: (s) => s.onHand, render: (s) => `${s.onHand} ${s.uom}`, num: true }, { label: 'Reserved', value: (s) => s.reserved, num: true }, { label: 'Available', value: (s) => s.onHand - s.reserved, num: true }, { label: 'Level', value: (s) => (s.onHand < s.min ? 'Low' : 'OK'), render: (s) => <Badge t={s.onHand < s.min ? 'bad' : 'good'}>{s.onHand < s.min ? 'Below minimum' : 'OK'}</Badge> }]} /></Card>
      ) : t === 'Lots & heat numbers' ? (
        <Card flush><Table name="material lots" rows={db.batches} onRow={(b) => setOpen(b.id)} filters={[{ label: 'Status', value: (b) => b.status }, { label: 'Project', value: (b) => b.projectId }]} cols={[{ label: 'Lot', value: (b) => b.id }, { label: 'Material', value: (b) => b.item }, { label: 'Heat / serial', value: (b) => b.heatNo }, { label: 'Received', value: (b) => b.qty, render: (b) => `${b.qty} ${b.uom}`, num: true }, { label: 'Issued', value: (b) => b.issued, num: true }, { label: 'Certificate', value: (b) => b.certId ?? '', render: (b) => <Ref id={b.certId} /> }, { label: 'Location', value: (b) => b.location }, { label: 'Status', value: (b) => b.status, render: (b) => <Badge>{b.status}</Badge> }]} /></Card>
      ) : t === 'Receipts' ? (
        <Card flush><Table name="goods receipts" rows={db.receipts} onRow={(g) => setOpen(g.id)} cols={[{ label: 'GRN', value: (g) => g.id }, { label: 'PO', value: (g) => g.poId, render: (g) => <Ref id={g.poId} /> }, { label: 'Supplier', value: (g) => db.suppliers.find((s) => s.id === g.supplierId)?.name ?? '' }, { label: 'Date', value: (g) => g.date, render: (g) => fmtDate(g.date) }, { label: 'Received by', value: (g) => g.by }, { label: 'Inspection', value: (g) => g.inspectionId ?? '', render: (g) => <Ref id={g.inspectionId} /> }]} /></Card>
      ) : t === 'Movements' ? (
        <Card flush><Table name="stock movements" rows={db.movements} filters={[{ label: 'Type', value: (m) => m.type }]} cols={[{ label: 'Date', value: (m) => m.date, render: (m) => fmtDate(m.date) }, { label: 'Type', value: (m) => m.type }, { label: 'Material', value: (m) => m.item }, { label: 'Lot', value: (m) => m.batchId ?? '', render: (m) => <Ref id={m.batchId} /> }, { label: 'Qty', value: (m) => m.qty, num: true }, { label: 'Work order', value: (m) => m.woId ?? '', render: (m) => <Ref id={m.woId} /> }, { label: 'By', value: (m) => m.by }, { label: 'Note', value: (m) => m.note }]} /></Card>
      ) : t === 'Genealogy' ? (
        <Card title="Equipment genealogy" sub="Finished equipment → assembly → work order → material issue → heat number → receipt → supplier → certificate" action={<select aria-label="Assembly" value={wo} onChange={(e) => setWo(e.target.value)}>{db.workOrders.map((w) => <option key={w.id} value={w.id}>{w.id} · {w.equipment} ({w.projectId})</option>)}</select>}><Genealogy woId={wo} /></Card>
      ) : <Card title="Project-wise material availability" flush><Table name="availability" page={20} rows={materialRadar(db)} filters={[{ label: 'Project', value: (m) => m.projectId }, { label: 'Status', value: (m) => m.status }]} cols={[{ label: 'Project', value: (m) => m.projectId, render: (m) => <Ref id={m.projectId} /> }, { label: 'Material', value: (m) => m.description }, { label: 'Required', value: (m) => m.qty, num: true }, { label: 'Available', value: (m) => m.stockQty, num: true }, { label: 'On order', value: (m) => m.open, num: true }, { label: 'Status', value: (m) => m.status, render: (m) => <Badge>{m.status}</Badge> }]} /></Card>}</Tabs>

      {stock && <Drawer title={stock.description} sub={stock.id} onClose={() => setOpen()}>
        <KV items={[['Location', stock.location], ['On hand', `${stock.onHand} ${stock.uom}`], ['Reserved', stock.reserved], ['Minimum', stock.min]]} />
        <div className="btn-row">
          <FormBtn perm="stock.edit" label="Transfer" title="Warehouse transfer" fields={[{ name: 'to', label: 'Destination', type: 'select', options: db.master.Warehouses, required: true, full: true }, { name: 'n', label: 'Reason', required: true, full: true }]} onSubmit={(v) => A.stockMove(stock.id, 'Transfer', stock.onHand, v.n, v.to)} />
          <FormBtn perm="stock.edit" label="Reserve" title="Reserve against project" fields={[{ name: 'q', label: `Quantity (${stock.uom})`, type: 'number', min: 1, required: true }, { name: 'n', label: 'Project / reason', type: 'select', options: db.projects.filter((p) => !p.closed).map((p) => p.id), required: true }]} onSubmit={(v) => A.stockMove(stock.id, 'Reservation', +v.q, v.n)} />
          <FormBtn perm="stock.edit" label="Return" title="Return to stock" fields={[{ name: 'q', label: 'Quantity', type: 'number', min: 1, required: true }, { name: 'n', label: 'Work order / reason', required: true }]} onSubmit={(v) => A.stockMove(stock.id, 'Return', +v.q, v.n)} />
          <FormBtn perm="stock.edit" kind="danger" label="Stock count adjust" title="Stock count reconciliation" submit="Post adjustment" intro={<p className="muted">The system quantity will be overwritten with your physical count. This is audited.</p>} fields={[{ name: 'q', label: 'Counted quantity', type: 'number', required: true, value: String(stock.onHand) }, { name: 'n', label: 'Reason', required: true }, { name: 'ok', label: 'I confirm the physical count', type: 'checkbox', required: true }]} onSubmit={(v) => A.stockMove(stock.id, 'Adjustment', +v.q, v.n)} />
        </div><Qr value={stock.id} /><History ids={[stock.id]} /></Drawer>}
      {lot && <Drawer title={lot.item} sub={`${lot.id} · heat ${lot.heatNo}`} onClose={() => setOpen()}>
        <div className="btn-row"><Badge>{lot.status}</Badge></div>
        <KV items={[['Received', `${lot.qty} ${lot.uom}`], ['Issued', lot.issued], ['Balance', lot.qty - lot.issued], ['Location', lot.location], ['Project', <Ref id={lot.projectId} />], ['Goods receipt', <Ref id={lot.grnId} />], ['Purchase order', <Ref id={lot.poId} />], ['Supplier', <Ref id={lot.supplierId} />], ['Certificate', <Ref id={lot.certId} />]]} />
        {lot.status !== 'Released' && <div className="banner warn"><AlertTriangle size={15} />Inspection hold: this lot cannot be issued until released by Quality.</div>}
        {lot.qty > lot.issued && <FormBtn perm="stock.edit" kind="primary" label="Issue to work order" title="Material issue" fields={[{ name: 'wo', label: 'Work order', type: 'select', options: db.workOrders.filter((w) => w.projectId === lot.projectId && w.status !== 'Complete').map((w) => w.id), required: true }, { name: 'q', label: `Quantity (${lot.uom})`, type: 'number', min: 1, required: true }]} onSubmit={(v) => A.issueMaterial(lot.id, v.wo, +v.q)} />}
        <Qr value={lot.id} label={`${lot.id} · ${lot.heatNo}`} /><History ids={[lot.id]} /></Drawer>}
      {grn && <Drawer title={grn.id} sub="Goods receipt" onClose={() => setOpen()}><KV items={[['Purchase order', <Ref id={grn.poId} />], ['Supplier', <Ref id={grn.supplierId} />], ['Date', fmtDate(grn.date)], ['Location', grn.location], ['Inspection', <Ref id={grn.inspectionId} />]]} />{grn.lines.map((l) => <p key={l.bomId}><Ref id={l.bomId} /> × {l.qty}</p>)}<h4>Lots created</h4>{db.batches.filter((b) => b.grnId === grn.id).map((b) => <p key={b.id}><Ref id={b.id} /> <Badge>{b.status}</Badge></p>)}<History ids={[grn.id]} /></Drawer>}
    </Page>
  );
}

export function Manufacturing() {
  const db = useDb(); const nav = useNavigate(); const [factory, setFactory] = useState('');
  const [run, setRun] = useState(false);
  const wos = db.workOrders.filter((w) => !factory || w.factory === factory);
  const lanes: [string, (s: string) => boolean][] = [['Planned', (s) => s === 'Planned'], ['Released', (s) => s === 'Released'], ['In progress', (s) => s === 'In Progress'], ['Blocked / on hold', (s) => s === 'Blocked' || s === 'On Hold'], ['Complete', (s) => s === 'Complete']];
  const blockers = db.workOrders.filter((w) => w.status !== 'Complete').flatMap((w) => { const s = woState(db, w); return [...s.blockers, ...s.upcoming].map((b) => ({ ...b, wo: w })); });
  const grouped = Object.values(blockers.reduce((m, b) => { m[b.ref] ??= { ...b, wos: [] as string[] }; if (!m[b.ref].wos.includes(b.wo.id)) m[b.ref].wos.push(b.wo.id); return m; }, {} as Record<string, (typeof blockers)[number] & { wos: string[] }>));
  return (
    <Page title="Manufacturing & Fabrication Execution" sub="Work orders, routing, readiness and blockers across works" actions={<label className="inline">Factory<select value={factory} onChange={(e) => setFactory(e.target.value)}><option value="">All works</option>{db.master.Factories.map((f) => <option key={f}>{f}</option>)}</select></label>}>
      <Ai title="Production Bottleneck Assistant" action={!run && <Btn size="sm" kind="primary" icon={<Sparkles size={13} />} onClick={() => setRun(true)}>Explain relationships</Btn>}>
        <p>{grouped.length ? `${grouped.length} constraint(s) are holding ${new Set(blockers.map((b) => b.wo.id)).size} work order(s).` : 'No work order is currently constrained by drawings, material or quality.'}</p>
        {run && <ul>{grouped.map((g) => { const p = g.wo.projectId; const nodes = schedule(db, p); const n = nodes.find((x) => g.wos.includes(x.ref ?? '')); const po = db.pos.find((x) => x.id === g.ref); return <li key={g.ref}><b>{g.text}</b> → affects {g.wos.map((w) => <Ref key={w} id={w} />)}{po && poLateDays(po) > 0 && ` (supplier ${poLateDays(po)} days late)`} → exposes {n ? downstream(nodes, n.id).filter((x) => x.milestone).map((x) => x.name).join(', ') || 'no milestone' : '—'}. <b>Proposed action:</b> {g.owner} to resolve <Ref id={g.ref} /> and resequence non-dependent operations.</li>; })}</ul>}
      </Ai>
      <Tabs tabs={['Board', 'List', 'Work centres']}>{(t) => t === 'Board' ? (
        <div className="kanban wo">{lanes.map(([name, match]) => { const list = wos.filter((w) => match(woState(db, w).display)); return <div key={name}><header><b>{name}</b><span>{list.length}</span></header>
          {list.map((w) => { const s = woState(db, w); const done = w.operations.filter((o) => o.status === 'Done').length; return <button key={w.id} className={s.blockers.length ? 'blocked' : ''} onClick={() => nav(`/manufacturing/${w.id}`)}><span className="mono">{w.id}</span><b>{w.equipment}</b><small>{w.projectId} · {w.factory.split(' ')[0]}</small><Progress value={Math.round((done / w.operations.length) * 100)} /><small>Next: {s.op?.name ?? 'closure'}</small><div className="chips-sm"><Badge t={s.material === 'Ready' ? 'good' : 'bad'}>Material {s.material}</Badge><Badge t={s.drawing === 'Approved' ? 'good' : 'warn'}>Drawing {s.drawing}</Badge></div><small>Due {fmtDate(w.end)}{w.actualEnd ? ` · done ${fmtDate(w.actualEnd)}` : ''}</small>{s.blockers[0] && <small className="bad-text">{s.blockers[0].owner}: {s.blockers[0].text}</small>}</button>; })}
          {!list.length && <p className="muted small">None</p>}</div>; })}</div>
      ) : t === 'List' ? (
        <Card flush><Table name="work orders" rows={wos} onRow={(w) => nav(`/manufacturing/${w.id}`)} filters={[{ label: 'Status', value: (w) => woState(db, w).display }, { label: 'Project', value: (w) => w.projectId }]} cols={[{ label: 'Work order', value: (w) => w.id }, { label: 'Equipment', value: (w) => w.equipment }, { label: 'Project', value: (w) => w.projectId, render: (w) => <Ref id={w.projectId} /> }, { label: 'Factory', value: (w) => w.factory }, { label: 'Current operation', value: (w) => woState(db, w).op?.name ?? '—' }, { label: 'Material', value: (w) => woState(db, w).material, render: (w) => <Badge>{woState(db, w).material}</Badge> }, { label: 'Drawing', value: (w) => woState(db, w).drawing, render: (w) => <Badge>{woState(db, w).drawing}</Badge> }, { label: 'Planned', value: (w) => w.end, render: (w) => fmtDate(w.end) }, { label: 'Actual', value: (w) => w.actualEnd ?? '', render: (w) => fmtDate(w.actualEnd) }, { label: 'Inspection', value: (w) => woState(db, w).inspection }, { label: 'Blocker / owner', value: (w) => { const b = woState(db, w).blockers[0]; return b ? `${b.owner}: ${b.text}` : '—'; } }, { label: 'Status', value: (w) => woState(db, w).display, render: (w) => <Badge>{woState(db, w).display}</Badge> }]} /></Card>
      ) : (<Card title="Work centre load" sub="Open planned hours by work centre (illustrative routing)" flush><Table name="work centres" rows={Object.values(db.workOrders.flatMap((w) => w.operations.map((o) => ({ w, o }))).reduce((m, { o }) => { m[o.workCenter] ??= { id: o.workCenter, open: 0, done: 0, ops: 0 }; if (o.status === 'Done') m[o.workCenter].done += o.actualHours; else { m[o.workCenter].open += o.plannedHours; m[o.workCenter].ops++; } return m; }, {} as Record<string, { id: string; open: number; done: number; ops: number }>))} cols={[{ label: 'Work centre', value: (r) => r.id }, { label: 'Open operations', value: (r) => r.ops, num: true }, { label: 'Open planned hours', value: (r) => r.open, num: true }, { label: 'Booked actual hours', value: (r) => r.done, num: true }, { label: 'Availability', value: (r) => (r.open > 80 ? 'Loaded' : 'Available'), render: (r) => <Badge t={r.open > 80 ? 'warn' : 'good'}>{r.open > 80 ? 'Loaded' : 'Available'}</Badge> }]} /></Card>)}</Tabs>
    </Page>
  );
}

export function WorkOrderDetail() {
  const { id } = useParams(); const db = useDb();
  const w = db.workOrders.find((x) => x.id === id);
  if (!w) return <Page title="Work order not found"><Empty title="No such work order" /></Page>;
  const s = woState(db, w); const next = nextOp(w);
  const materials = db.bom.filter((b) => b.woIds.includes(w.id));
  const docs = [...new Set(w.operations.map((o) => o.docGate).filter(Boolean))] as string[];
  return (
    <Page crumbs={[['Manufacturing', '/manufacturing'], [w.id]]} title={`${w.equipment} · ${w.tag}`} sub={<><span className="mono">{w.id}</span> · <Ref id={w.projectId} /> · {w.factory} · {fmtDate(w.start)} → {fmtDate(w.end)}</>}
      actions={<><Badge>{s.display}</Badge>{w.status === 'Planned' && <Btn kind="primary" perm="wo.execute" onClick={() => A.releaseWo(w.id)}>Release work order</Btn>}{w.status !== 'Complete' && !next && <Btn kind="good" perm="wo.execute" onClick={() => A.closeWo(w.id)}>Close work order</Btn>}<Btn icon={<Printer size={14} />} onClick={() => printReport(`Job card ${w.id}`, `<p>${esc(w.equipment)} · ${esc(w.projectId)} · ${esc(w.factory)}</p>${htmlTable(['Op', 'Operation', 'Work centre', 'Planned h', 'Actual h', 'Status', 'Signature'], w.operations.map((o) => [o.id, o.name, o.workCenter, o.plannedHours, o.actualHours, o.status, o.by ?? '']))}`)}>Job card</Btn></>}>
      {s.blockers.map((b) => <div key={b.text} className="banner bad"><AlertTriangle size={16} /><span><b>Blocked:</b> {b.text}. Owner: {b.owner}.</span><span className="grow" /><Ref id={b.ref} label="Open source record →" /></div>)}
      {w.status === 'On Hold' && <div className="banner bad"><AlertTriangle size={16} />Quality hold — close the NCR to resume.</div>}
      <div className="split wide-left"><div className="col">
        <Card title="Routing and job card" flush><ol className="routing">{w.operations.map((o) => { const blocked = o.status !== 'Done' ? opBlockers(db, w, o) : []; return (
          <li key={o.id} className={o.status.replace(' ', '').toLowerCase() + (blocked.length ? ' blocked' : '')}><i>{o.status === 'Done' ? '✓' : o.id.slice(3)}</i>
            <div><b>{o.name}</b><small>{o.id} · {o.workCenter} · planned {o.plannedHours} h{o.actualHours ? ` · actual ${o.actualHours} h` : ''}{o.completed ? ` · ${o.by}, ${fmtDate(o.completed)}` : ''}</small>{blocked.map((b) => <small key={b.text} className="bad-text">⛔ {b.text} — <Ref id={b.ref} /></small>)}</div>
            <Badge>{blocked.length ? 'Blocked' : o.status}</Badge>
            <div className="btn-row">{o === next && w.status !== 'Planned' && o.status !== 'In Progress' && <Btn size="sm" perm="wo.execute" onClick={() => A.opAction(w.id, o.id, 'start')}>Start</Btn>}
              {o === next && o.status === 'In Progress' && <FormBtn size="sm" kind="good" perm="wo.execute" label="Complete" title={`Complete ${o.name}`} fields={[{ name: 'h', label: 'Actual labour hours', type: 'number', min: 1, required: true, value: String(o.plannedHours) }]} onSubmit={(v) => A.opAction(w.id, o.id, 'complete', +v.h)} />}
              {o.status === 'Done' && w.status !== 'Complete' && <Btn size="sm" kind="ghost" perm="wo.execute" onClick={() => askConfirm({ title: `Route ${o.name} to rework?`, body: 'The operation re-opens and a rework cost entry is booked against the project.', danger: true, confirm: 'Route to rework', onConfirm: () => A.opAction(w.id, o.id, 'rework') })}>Rework</Btn>}</div></li>); })}</ol></Card>
        <Card title="Material genealogy"><Genealogy woId={w.id} /></Card>
      </div><div className="col">
        <Card title="Readiness"><KV items={[['Material', <Badge t={s.material === 'Ready' ? 'good' : 'bad'}>{s.material}</Badge>], ['Drawing approval', <Badge t={s.drawing === 'Approved' ? 'good' : 'warn'}>{s.drawing}</Badge>], ['Inspection', <Badge>{s.inspection}</Badge>], ['Scrap', `${w.scrapKg} kg`], ['Owner', w.owner], ['Actual completion', fmtDate(w.actualEnd)]]} />
          {docs.map((d) => { const doc = db.docs.find((x) => x.id === d)!; return <p key={d}><Ref id={d} /> Rev {latestRev(doc).rev} <Badge>{latestRev(doc).status}</Badge></p>; })}</Card>
        <Card title="Materials">{materials.length ? materials.map((m) => <p key={m.id}><Ref id={m.id} label={m.description} /><br /><small className={m.stockQty < m.qty ? 'bad-text' : 'muted'}>{m.stockQty}/{m.qty} {m.uom} available{m.poId && <> · <Ref id={m.poId} /></>}</small></p>) : <p className="muted">No BOM lines linked.</p>}</Card>
        <Card title="Inspections & NCRs">{db.inspections.filter((i) => i.woId === w.id).map((i) => <p key={i.id}><Ref id={i.id} /> {i.title} <Badge>{i.status}</Badge></p>)}{db.ncrs.filter((i) => i.woId === w.id).map((i) => <p key={i.id}><Ref id={i.id} /> {i.title} <Badge>{i.status}</Badge></p>)}</Card>
        <Card title="Shift reports" action={<FormBtn size="sm" perm="wo.execute" icon={<Plus size={13} />} label="Log shift" title="Shift-wise report" fields={[{ name: 's', label: 'Shift', type: 'select', options: ['Shift A', 'Shift B', 'Shift C'], required: true }, { name: 'scrap', label: 'Scrap (kg)', type: 'number', value: '0' }, { name: 't', label: 'Progress', type: 'textarea', required: true }]} onSubmit={(v) => A.shiftLog(w.id, v.s, v.t, +v.scrap)} />}>{w.logs.length ? w.logs.map((l, i) => <p key={i}>{l.text}<br /><small className="muted">{l.by} · {fmtDate(l.date)}</small></p>) : <p className="muted">No shift reports.</p>}</Card>
        <History ids={[w.id]} />
      </div></div>
    </Page>
  );
}

export function Quality() {
  const db = useDb(); const [open, setOpen] = useDrawer();
  const insp = db.inspections.find((i) => i.id === open), cert = db.certs.find((c) => c.id === open), ncr = db.ncrs.find((n) => n.id === open);
  return (
    <Page title="Quality, Inspection & Compliance" sub="Inspection test plans, hold points, certificates, NCRs, release and dossiers"
      actions={<FormBtn perm="inspection.record" kind="primary" icon={<Plus size={15} />} label="Inspection request" title="Raise inspection request" fields={[{ name: 'woId', label: 'Work order', type: 'select', options: db.workOrders.filter((w) => w.status !== 'Complete').map((w) => w.id), required: true }, { name: 'type', label: 'Inspection type', type: 'select', options: ['In-process', 'Dimensional', 'Welding / NDT', 'Final / hydrotest'], required: true }, { name: 'point', label: 'Point', type: 'select', options: ['Hold', 'Witness', 'Review'], required: true }, { name: 'date', label: 'Date', type: 'date', required: true, value: addDays(TODAY, 2) }, { name: 'title', label: 'Title', required: true, full: true }]} onSubmit={(v) => A.scheduleInspection(v)} />}>
      <div className="stats"><Stat label="Inspections scheduled" value={db.inspections.filter((i) => i.status === 'Scheduled').length} /><Stat label="Pass rate" value={`${Math.round((db.inspections.filter((i) => i.status === 'Passed').length / (db.inspections.filter((i) => i.status !== 'Scheduled').length || 1)) * 100)}%`} /><Stat label="Certificates pending" value={db.certs.filter((c) => c.status === 'Pending Verification').length} t="warn" /><Stat label="Open NCRs" value={db.ncrs.filter((n) => n.status !== 'Closed').length} t={db.ncrs.some((n) => n.status !== 'Closed') ? 'warn' : 'good'} /><Stat label="Calibration due ≤ 30 d" value={db.calibrations.filter((c) => diffDays(c.due, TODAY) <= 30).length} /></div>
      <Tabs tabs={['Inspections', 'Certificates', 'NCRs', 'Dossier & release', 'Calibration']}>{(t) => t === 'Inspections' ? (
        <Card flush><Table name="inspections" rows={db.inspections} onRow={(i) => setOpen(i.id)} filters={[{ label: 'Status', value: (i) => i.status }, { label: 'Type', value: (i) => i.type }, { label: 'Project', value: (i) => i.projectId }, { label: 'Point', value: (i) => i.point }]} cols={[{ label: 'Inspection', value: (i) => i.id }, { label: 'Title', value: (i) => i.title }, { label: 'Type', value: (i) => i.type }, { label: 'Point', value: (i) => i.point, render: (i) => <span className="tag">{i.point}</span> }, { label: 'Record', value: (i) => i.woId ?? i.batchId ?? '', render: (i) => <Ref id={i.woId ?? i.batchId} /> }, { label: 'Date', value: (i) => i.date, render: (i) => fmtDate(i.date) }, { label: 'Signed', value: (i) => i.signedBy ?? '—' }, { label: 'Status', value: (i) => i.status, render: (i) => <Badge>{i.status}</Badge> }]} /></Card>
      ) : t === 'Certificates' ? (
        <Card flush><Table name="material certificates" rows={db.certs} onRow={(c) => setOpen(c.id)} filters={[{ label: 'Status', value: (c) => c.status }]} cols={[{ label: 'Certificate', value: (c) => c.id }, { label: 'Type', value: (c) => c.type }, { label: 'Heat no.', value: (c) => c.heatNo }, { label: 'Lot', value: (c) => c.batchId, render: (c) => <Ref id={c.batchId} /> }, { label: 'Project', value: (c) => c.projectId, render: (c) => <Ref id={c.projectId} /> }, { label: 'Received', value: (c) => c.received, render: (c) => fmtDate(c.received) }, { label: 'Verified by', value: (c) => c.verifiedBy ?? '—' }, { label: 'Status', value: (c) => c.status, render: (c) => <Badge>{c.status}</Badge> }]} /></Card>
      ) : t === 'NCRs' ? (
        <Card flush><Table name="non-conformances" rows={db.ncrs} onRow={(n) => setOpen(n.id)} empty="No non-conformances" filters={[{ label: 'Status', value: (n) => n.status }]} cols={[{ label: 'NCR', value: (n) => n.id }, { label: 'Title', value: (n) => n.title }, { label: 'Severity', value: (n) => n.severity, render: (n) => <Badge>{n.severity}</Badge> }, { label: 'Owner', value: (n) => n.owner }, { label: 'Due', value: (n) => n.due, render: (n) => <span className={n.status !== 'Closed' && n.due < TODAY ? 'bad-text' : ''}>{fmtDate(n.due)}</span> }, { label: 'Status', value: (n) => n.status, render: (n) => <Badge>{n.status}</Badge> }]} /></Card>
      ) : t === 'Dossier & release' ? <Dossiers /> : (
        <Card flush><Table name="calibration records" rows={db.calibrations} cols={[{ label: 'Record', value: (c) => c.id }, { label: 'Instrument', value: (c) => c.instrument }, { label: 'Location', value: (c) => c.location }, { label: 'Last calibrated', value: (c) => c.last, render: (c) => fmtDate(c.last) }, { label: 'Due', value: (c) => c.due, render: (c) => <Badge t={diffDays(c.due, TODAY) <= 30 ? 'warn' : 'good'}>{fmtDate(c.due)}</Badge> }, { label: '', value: () => '', render: (c) => <Btn size="sm" perm="inspection.record" onClick={() => A.calibrate(c.id)}>Record calibration</Btn> }]} /></Card>)}</Tabs>

      {insp && <Drawer title={insp.title} sub={`${insp.id} · ${insp.type} · ${insp.point} point`} onClose={() => setOpen()}>
        <div className="btn-row"><Badge>{insp.status}</Badge></div><KV items={[['Project', <Ref id={insp.projectId} />], ['Work order', <Ref id={insp.woId} />], ['Material lot', <Ref id={insp.batchId} />], ['Scheduled', fmtDate(insp.date)], ['Inspector', insp.inspector], ['Signed', insp.signedBy ? `${insp.signedBy}, ${fmtStamp(insp.signedAt)}` : '—']]} />
        {insp.result && <p>{insp.result}</p>}
        {insp.status !== 'Passed' && <div className="btn-row"><FormBtn perm="inspection.record" kind="good" label="Pass & sign" title="Record passed inspection" submit="Sign off" fields={[{ name: 'r', label: 'Observed result', type: 'textarea', required: true }, { name: 'ok', label: 'I sign this inspection record', type: 'checkbox', required: true }]} onSubmit={(v) => A.recordInspection(insp.id, true, v.r)} />
          {insp.status === 'Scheduled' && <FormBtn perm="inspection.record" kind="danger" label="Fail" title="Record failed inspection" submit="Record failure" intro={<p className="muted">The item is placed on hold and an NCR is raised automatically.</p>} fields={[{ name: 'r', label: 'Failure observed', type: 'textarea', required: true }]} onSubmit={(v) => A.recordInspection(insp.id, false, v.r)} />}</div>}
        <History ids={[insp.id]} /></Drawer>}
      {cert && <Drawer title={cert.type} sub={`${cert.id} · heat ${cert.heatNo}`} onClose={() => setOpen()}>
        <div className="btn-row"><Badge>{cert.status}</Badge></div><KV items={[['Lot', <Ref id={cert.batchId} />], ['Supplier', <Ref id={cert.supplierId} />], ['Project', <Ref id={cert.projectId} />], ['Received', fmtDate(cert.received)], ['Verified', cert.verifiedBy ? `${cert.verifiedBy}, ${fmtStamp(cert.verifiedAt)}` : '—']]} />
        <h4>Reported values (illustrative)</h4><div className="table-scroll"><table><thead><tr><th>Property</th><th>Requirement</th><th>Reported</th></tr></thead><tbody>{cert.values.map((v) => <tr key={v.element}><td>{v.element}</td><td>{v.required}</td><td><b>{v.reported}</b></td></tr>)}</tbody></table></div>
        {cert.status === 'Pending Verification' && <div className="btn-row"><FormBtn perm="cert.verify" kind="good" label="Verify certificate" title="Verify material certificate" submit="Verify" fields={[{ name: 'a', label: 'Heat number on certificate matches the material marking', type: 'checkbox', required: true }, { name: 'b', label: 'Chemistry and mechanical values meet the specification', type: 'checkbox', required: true }, { name: 'r', label: 'Remark' }]} onSubmit={(v) => A.verifyCert(cert.id, true, v.r)} />
          <FormBtn perm="cert.verify" kind="danger" label="Reject" title="Reject certificate" submit="Reject" fields={[{ name: 'r', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.verifyCert(cert.id, false, v.r)} /></div>}
        <History ids={[cert.id]} /></Drawer>}
      {ncr && <Drawer title={ncr.title} sub={`${ncr.id} · ${ncr.severity}`} onClose={() => setOpen()}>
        <div className="btn-row"><Badge>{ncr.status}</Badge></div><KV items={[['Project', <Ref id={ncr.projectId} />], ['Work order', <Ref id={ncr.woId} />], ['Inspection', <Ref id={ncr.inspectionId} />], ['Owner', ncr.owner], ['Due', fmtDate(ncr.due)], ['Closed', ncr.closedBy ? `${ncr.closedBy}, ${fmtStamp(ncr.closedAt)}` : '—'], ['Root cause', ncr.rootCause || '—'], ['Corrective action', ncr.action || '—']]} />
        {ncr.status !== 'Closed' && <FormBtn kind="primary" perm="ncr.action" label="Update corrective action" title={`Update ${ncr.id}`} fields={[{ name: 'rootCause', label: 'Root cause', type: 'textarea', required: true, value: ncr.rootCause }, { name: 'action', label: 'Corrective action', type: 'textarea', required: true, value: ncr.action }, { name: 'status', label: 'Stage', type: 'select', required: true, options: ncr.status === 'Reinspection' ? ['Reinspection', 'Closed'] : ['Action In Progress', 'Reinspection'], value: ncr.status === 'Reinspection' ? 'Closed' : 'Reinspection', full: true }]} onSubmit={(v) => A.updateNcr(ncr.id, v as never)} />}
        <History ids={[ncr.id]} /></Drawer>}
    </Page>
  );
}

function Dossiers() {
  const db = useDb();
  const list = db.projects.filter((p) => !p.closed && dossier(db, p.id).total);
  const [pid, setPid] = useState(list.find((p) => p.id === 'UA-DEMO-026')?.id ?? list[0]?.id);
  const audit = useSteps(['Reading required document checklist', 'Matching certificates and heat numbers', 'Checking signatures and revisions', 'Checking open non-conformances'], 380);
  const p = db.projects.find((x) => x.id === pid); if (!p) return <Card><Empty title="No active dossiers" /></Card>;
  const d = dossier(db, p.id); const open = d.items.filter((i) => !i.ok);
  const wos = db.workOrders.filter((w) => w.projectId === p.id && w.status !== 'Complete');
  const print = () => printReport(`Quality dossier — ${p.id}`, `<p>Completeness ${d.score}% (${d.done}/${d.total}). Release: ${p.qualityRelease ? `${esc(p.qualityRelease.by)}, ${esc(p.qualityRelease.date)}` : 'not issued'}.</p>${htmlTable(['Evidence', 'Category', 'Item', 'State'], d.items.map((i) => [i.id, i.category, i.name, i.ok ? 'Complete' : i.issue]))}`);
  return (<>
    <Card title="Compliance matrix & dossier" action={<><select aria-label="Project" value={pid} onChange={(e) => { setPid(e.target.value); audit.reset(); }}>{list.map((x) => <option key={x.id}>{x.id}</option>)}</select><Btn size="sm" icon={<Printer size={13} />} onClick={print}>Export dossier index</Btn><Btn size="sm" kind="primary" icon={<Sparkles size={13} />} onClick={audit.start}>Run Dossier Auditor</Btn></>}>
      <Progress value={d.score} label /><p className="small muted">{d.done} of {d.total} checklist items complete — calculated from approved documents, verified certificates, signed inspections and closed NCRs.</p>
      {audit.running && <Steps s={audit} />}
      {audit.done && <Ai title="Quality Dossier Auditor">{open.length ? <><p>{open.length} issue(s) flagged:</p><ul>{open.map((i) => <li key={i.id}><Ref id={i.id} /> — {i.category}: <b>{i.issue}</b></li>)}</ul></> : <p>All checklist items have evidence. The authorised quality team decides whether requirements are satisfied.</p>}</Ai>}
    </Card>
    <Card flush><Table name="dossier items" page={25} rows={d.items} filters={[{ label: 'Category', value: (i) => i.category }, { label: 'State', value: (i) => (i.ok ? 'Complete' : 'Open') }]} cols={[{ label: 'Evidence', value: (i) => i.id, render: (i) => <Ref id={i.id} /> }, { label: 'Category', value: (i) => i.category }, { label: 'Item', value: (i) => i.name }, { label: 'State', value: (i) => (i.ok ? 'Complete' : i.issue), render: (i) => <Badge t={i.ok ? 'good' : 'warn'}>{i.ok ? 'Complete' : i.issue}</Badge> }]} /></Card>
    <Card title="Final quality release">{p.qualityRelease ? <p className="stamp"><CheckCircle2 size={15} />Released by {p.qualityRelease.by}, {fmtStamp(p.qualityRelease.date)}. <Link to="/dispatch">Proceed to dispatch →</Link></p> : <><p>Preconditions: all work orders complete ({wos.length ? `${wos.length} open` : 'met'}) and dossier complete ({open.length ? `${open.length} open` : 'met'}).</p>
      <Btn kind="good" perm="quality.release" onClick={() => askConfirm({ title: `Issue quality release for ${p.id}?`, body: 'Your name and timestamp will be recorded as the releasing authority.', confirm: 'Issue release', onConfirm: () => A.qualityRelease(p.id) })}>Issue quality release</Btn></>}</Card>
  </>);
}
