// Installed base, equipment passport, service desk, AMC, spares and simulated plant monitoring.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Plus, Printer, ShieldCheck, Sparkles, Pause, Play, Camera } from 'lucide-react';
import { useDb, useUser, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { knowledge } from '../engine/copilot';
import { latestRev } from '../engine/schedule';
import { diffDays, esc, fmtDate, fmtStamp, htmlTable, inr, printReport, TODAY, addDays, sum } from '../engine/core';
import { Ai, Badge, Btn, Card, Drawer, Empty, FormBtn, History, KV, Page, Ref, Stat, Tabs, useDrawer, type FieldDef } from '../ui/kit';
import { Table } from '../ui/table';
import { Line } from '../ui/charts';
import { Genealogy, Qr } from './operations';

const warranty = (end: string) => { const d = diffDays(end, TODAY); return { d, label: d < 0 ? 'Expired' : d <= 60 ? `Expires in ${d} d` : 'In warranty', t: d < 0 ? 'mute' : d <= 60 ? 'warn' : 'good' }; };
export const ticketFields = (equip: [string, string][], value?: string): FieldDef[] => [{ name: 'equipmentId', label: 'Equipment and site', type: 'select', options: equip, required: true, full: true, value }, { name: 'title', label: 'Issue summary', required: true, full: true }, { name: 'severity', label: 'Severity / operational impact', type: 'select', options: [['Critical', 'Critical — plant stopped'], ['High', 'High — capacity affected'], ['Medium', 'Medium — degraded'], ['Low', 'Low — query']], required: true }, { name: 'photo', label: 'Photograph reference', placeholder: 'e.g. IMG_2043.jpg' }, { name: 'description', label: 'Description and symptoms', type: 'textarea', required: true }];

export function Equipment() {
  const db = useDb(); const nav = useNavigate();
  const cust = (id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
  return (
    <Page title="Installed Base & Equipment Registry" sub="A long-term record of every delivered equipment item">
      <div className="stats"><Stat label="Equipment installed" value={db.equipment.length} /><Stat label="In warranty" value={db.equipment.filter((e) => e.warrantyEnd >= TODAY).length} t="good" /><Stat label="Expiring ≤ 60 days" value={db.equipment.filter((e) => { const d = diffDays(e.warrantyEnd, TODAY); return d >= 0 && d <= 60; }).length} t="warn" /><Stat label="Under AMC" value={new Set(db.amcs.flatMap((a) => a.equipmentIds)).size} /></div>
      <Tabs tabs={['Registry', 'Plant hierarchy']}>{(t) => t === 'Registry' ? (
        <Card flush><Table name="equipment" rows={db.equipment} onRow={(e) => nav(`/equipment/${e.id}`)} filters={[{ label: 'Customer', value: (e) => cust(e.customerId) }, { label: 'Category', value: (e) => e.category }, { label: 'Warranty', value: (e) => (e.warrantyEnd >= TODAY ? 'Active' : 'Expired') }]} cols={[{ label: 'Equipment', value: (e) => e.id }, { label: 'Tag / model', value: (e) => e.tag, render: (e) => <><b>{e.tag}</b> {e.model}</> }, { label: 'Serial', value: (e) => e.serial }, { label: 'Customer / site', value: (e) => cust(e.customerId), render: (e) => <>{cust(e.customerId)}<br /><small className="muted">{e.site}</small></> }, { label: 'Commissioned', value: (e) => e.commDate, render: (e) => fmtDate(e.commDate) }, { label: 'Warranty', value: (e) => e.warrantyEnd, render: (e) => <Badge t={warranty(e.warrantyEnd).t}>{warranty(e.warrantyEnd).label}</Badge> }, { label: 'Open tickets', value: (e) => db.tickets.filter((k) => k.equipmentId === e.id && !['Closed', 'Resolved'].includes(k.status)).length, num: true }]} /></Card>
      ) : (
        <Card title="Customer → plant → system → equipment → component">{db.customers.filter((c) => db.equipment.some((e) => e.customerId === c.id)).map((c) => <details key={c.id} open className="tree"><summary><b>{c.name}</b></summary>{[...new Set(db.equipment.filter((e) => e.customerId === c.id).map((e) => e.site))].map((site) => <details key={site} open><summary>Plant: {site}</summary>{[...new Set(db.equipment.filter((e) => e.site === site && e.customerId === c.id).map((e) => e.projectId))].map((pid) => <details key={pid} open><summary>System: {db.projects.find((p) => p.id === pid)?.name} <Ref id={pid} /></summary>{db.equipment.filter((e) => e.projectId === pid && e.site === site).map((e) => <details key={e.id}><summary>Equipment: <Ref id={e.id} label={`${e.tag} · ${e.model}`} /></summary><ul>{e.components.map((k) => <li key={k.name}>{k.name} <small className="muted">{k.supplier} · {k.serial}</small></li>)}</ul></details>)}</details>)}</details>)}</details>)}</Card>)}</Tabs>
    </Page>
  );
}

export function Passport() {
  const { id } = useParams(); const db = useDb(); const nav = useNavigate();
  const e = db.equipment.find((x) => x.id === id);
  if (!e) return <Page title="Equipment not found"><Empty title="No such equipment" action={<Link className="btn" to="/equipment">Registry</Link>} /></Page>;
  const c = db.customers.find((x) => x.id === e.customerId)!; const w = warranty(e.warrantyEnd);
  const tickets = db.tickets.filter((t) => t.equipmentId === e.id); const spares = db.spares.filter((s) => s.compatible.includes(e.category)); const amc = db.amcs.find((a) => a.equipmentIds.includes(e.id));
  const used = Math.max(0, Math.min(100, Math.round((diffDays(TODAY, e.warrantyStart) / Math.max(1, diffDays(e.warrantyEnd, e.warrantyStart))) * 100)));
  const print = () => printReport(`Equipment Passport — ${e.id}`, `<p><b>${esc(e.tag)} · ${esc(e.model)}</b><br>Serial ${esc(e.serial)} · ${esc(c.name)}, ${esc(e.site)}</p>${htmlTable(['Milestone', 'Date'], [['Manufactured', fmtDate(e.mfgDate)], ['Dispatched', fmtDate(e.dispatchDate)], ['Commissioned', fmtDate(e.commDate)], ['Warranty', `${fmtDate(e.warrantyStart)} – ${fmtDate(e.warrantyEnd)}`]])}<h2>Components</h2>${htmlTable(['Component', 'Supplier', 'Serial / heat'], e.components.map((k) => [k.name, k.supplier, k.serial]))}<h2>History</h2>${htmlTable(['Date', 'Type', 'Detail'], e.history.map((h) => [fmtDate(h.date), h.type, h.text]))}`);
  return (
    <Page crumbs={[['Installed base', '/equipment'], [e.id]]} title="Equipment Passport" sub={<><span className="mono">{e.id}</span> · {c.name}</>} actions={<><Btn icon={<Printer size={14} />} onClick={print}>Print passport</Btn><FormBtn perm="ticket.raise" kind="primary" icon={<Plus size={14} />} label="Raise service ticket" title="New service ticket" fields={ticketFields([[e.id, `${e.tag} — ${e.site}`]], e.id)} onSubmit={(v) => { const t = A.createTicket(v, v.photo ? [v.photo] : []); if (t) nav(`/service/${t}`); return t; }} /></>}>
      <section className="passport">
        <div className="pp-id"><small>{e.category} · {e.site}</small><h2>{e.tag} — {e.model}</h2><p className="mono">{e.serial}</p>
          <ol className="lifeline">{([['Manufactured', e.mfgDate], ['Dispatched', e.dispatchDate], ['Commissioned', e.commDate], ['Warranty end', e.warrantyEnd]] as const).map(([l, d]) => <li key={l} className={d <= TODAY ? 'done' : ''}><i /><b>{l}</b><span>{fmtDate(d)}</span></li>)}</ol></div>
        <div className="pp-wty"><ShieldCheck size={22} /><Badge t={w.t}>{w.label}</Badge><div className="progress"><i style={{ width: `${used}%` }} /></div><small>{fmtDate(e.warrantyStart)} → {fmtDate(e.warrantyEnd)}</small>{amc && <small>AMC <Ref id={amc.id} /> to {fmtDate(amc.end)}</small>}<small>Parent project <Ref id={e.projectId} /></small></div>
        <Qr value={e.id} label={e.serial} />
      </section>
      <Tabs tabs={['Service history', 'Manufacturing record', 'Documents', 'Maintenance', 'Spare parts']}>{(t) => t === 'Service history' ? (
        <div className="split wide-left"><Card title="Lifecycle history"><ol className="timeline">{[...e.history].sort((a, b) => b.date.localeCompare(a.date)).map((h, i) => <li key={i}><i /><div><b>{h.type}: {h.text}</b><small>{fmtDate(h.date)} {h.ref && <>· <Ref id={h.ref} /></>}</small></div></li>)}</ol></Card>
          <Card title="Service tickets">{tickets.length ? tickets.map((k) => <p key={k.id}><Ref id={k.id} /> {k.title} <Badge>{k.status}</Badge></p>) : <p className="muted">No tickets.</p>}{tickets.filter((k) => /vibration/i.test(k.title)).length > 1 && <div className="banner warn">Repeat issue detected — root-cause review recommended.</div>}</Card></div>
      ) : t === 'Manufacturing record' ? (<><Card title="Major components" flush><Table name="components" search={false} rows={e.components.map((k) => ({ ...k, id: k.name }))} cols={[{ label: 'Component', value: (k) => k.name }, { label: 'Supplier', value: (k) => k.supplier }, { label: 'Serial / heat', value: (k) => k.serial }, { label: 'Material lot', value: (k) => k.batchId ?? '', render: (k) => <Ref id={k.batchId} /> }]} /></Card>
        <Card title="Genealogy">{e.woId ? <Genealogy woId={e.woId} /> : <Empty title="Historical record" hint="This equipment predates lot-level traceability in the demo data. Open a UA-DEMO-026 work order to see full genealogy." action={<Link className="btn" to="/manufacturing/WO-026-01">View WO-026-01</Link>} />}</Card></>
      ) : t === 'Documents' ? <Card>{e.docs.length ? e.docs.map((d) => { const x = db.docs.find((k) => k.id === d); return x && <p key={d}><Ref id={d} /> {x.title} · Rev {latestRev(x).rev} <Badge>{latestRev(x).status}</Badge></p>; }) : <Empty title="No documents linked" />}</Card>
        : t === 'Maintenance' ? <Card title="Preventive maintenance requirements" flush><Table name="maintenance" search={false} rows={e.maintenance.map((m) => ({ ...m, id: m.task }))} cols={[{ label: 'Task', value: (m) => m.task }, { label: 'Interval (days)', value: (m) => m.interval, num: true }, { label: 'Last', value: (m) => m.last ?? '', render: (m) => fmtDate(m.last) }, { label: 'Next due', value: (m) => m.next, render: (m) => <Badge t={diffDays(m.next, TODAY) <= 14 ? 'warn' : 'good'}>{fmtDate(m.next)}</Badge> }, { label: '', value: () => '', render: (m) => <Btn size="sm" perm="task.edit" onClick={() => A.addTask({ title: `${m.task} — ${e.tag}`, owner: 'Kavita Menon', due: m.next, priority: 'Medium', link: e.id })}>Plan visit</Btn> }]} /></Card>
          : <Card title="Compatible spare parts" flush><Table name="spares" rows={spares} empty="No spares mapped" cols={[{ label: 'Part no.', value: (s) => s.partNo, render: (s) => <Ref id={s.id} label={s.partNo} /> }, { label: 'Part', value: (s) => s.name }, { label: 'Stock', value: (s) => s.stock, num: true }, { label: '', value: () => '', render: (s) => <Btn size="sm" perm="spare.edit" onClick={() => A.spareOrder(e.customerId, s.id, 1)}>Quote</Btn> }]} /></Card>}</Tabs>
    </Page>
  );
}

export function Service() {
  const db = useDb(); const nav = useNavigate(); const [open, setOpen] = useDrawer();
  const cust = (id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
  const amc = db.amcs.find((a) => a.id === open);
  const avg = (f: (t: (typeof db.tickets)[number]) => string | undefined) => { const l = db.tickets.filter((t) => f(t)); return l.length ? (sum(l, (t) => diffDays(f(t)!, t.created)) / l.length).toFixed(1) + ' d' : '—'; };
  return (
    <Page title="Service Desk & AMC" sub="Tickets, SLAs, site visits and annual maintenance contracts" actions={<FormBtn perm="ticket.raise" kind="primary" icon={<Plus size={15} />} label="New ticket" title="New service ticket" fields={ticketFields(db.equipment.map((e) => [e.id, `${cust(e.customerId)} · ${e.tag} · ${e.site}`]))} onSubmit={(v) => { const t = A.createTicket(v, v.photo ? [v.photo] : []); if (t) nav(`/service/${t}`); return t; }} />}>
      <div className="stats"><Stat label="Open tickets" value={db.tickets.filter((t) => !['Closed', 'Resolved'].includes(t.status)).length} /><Stat label="High severity open" value={db.tickets.filter((t) => ['Critical', 'High'].includes(t.severity) && !['Closed', 'Resolved'].includes(t.status)).length} t="bad" /><Stat label="Avg response" value={avg((t) => t.firstResponse)} /><Stat label="Avg resolution" value={avg((t) => t.resolvedOn)} /><Stat label="AMC annual value" value={inr(sum(db.amcs, (a) => a.value))} /></div>
      <Tabs tabs={['Tickets', 'AMC contracts', 'Maintenance schedule']}>{(t) => t === 'Tickets' ? (
        <Card flush><Table name="service tickets" rows={db.tickets} onRow={(k) => nav(`/service/${k.id}`)} filters={[{ label: 'Status', value: (k) => k.status }, { label: 'Severity', value: (k) => k.severity }, { label: 'Customer', value: (k) => cust(k.customerId) }]} cols={[{ label: 'Ticket', value: (k) => k.id }, { label: 'Issue', value: (k) => k.title }, { label: 'Customer', value: (k) => cust(k.customerId) }, { label: 'Equipment', value: (k) => k.equipmentId, render: (k) => <Ref id={k.equipmentId} /> }, { label: 'Severity', value: (k) => k.severity, render: (k) => <Badge>{k.severity}</Badge> }, { label: 'Cover', value: (k) => (k.warranty ? 'Warranty' : 'Chargeable / AMC') }, { label: 'SLA', value: (k) => k.slaDue, render: (k) => <span className={!['Closed', 'Resolved'].includes(k.status) && k.slaDue <= TODAY ? 'bad-text' : ''}>{fmtDate(k.slaDue)}</span> }, { label: 'Owner', value: (k) => k.owner }, { label: 'Status', value: (k) => k.status, render: (k) => <Badge>{k.status}</Badge> }]} /></Card>
      ) : t === 'AMC contracts' ? (
        <Card flush><Table name="AMC contracts" rows={db.amcs} onRow={(a) => setOpen(a.id)} cols={[{ label: 'Contract', value: (a) => a.id }, { label: 'Customer', value: (a) => cust(a.customerId) }, { label: 'Period', value: (a) => a.start, render: (a) => `${fmtDate(a.start)} – ${fmtDate(a.end)}` }, { label: 'Value', value: (a) => a.value, render: (a) => inr(a.value), num: true }, { label: 'Utilisation', value: (a) => `${a.schedule.filter((s) => s.done).length}/${a.visitsIncluded} visits` }, { label: 'Renewal', value: (a) => (a.renewalProposed ? 'Proposed' : diffDays(a.end, TODAY) <= 45 ? 'Due' : 'Active'), render: (a) => <Badge t={a.renewalProposed ? 'info' : diffDays(a.end, TODAY) <= 45 ? 'warn' : 'good'}>{a.renewalProposed ? 'Renewal proposed' : diffDays(a.end, TODAY) <= 45 ? `Due in ${diffDays(a.end, TODAY)} d` : 'Active'}</Badge> }]} /></Card>
      ) : <Card flush><Table name="maintenance schedule" rows={db.equipment.flatMap((e) => e.maintenance.map((m) => ({ id: e.id + m.task, e, m })))} cols={[{ label: 'Due', value: (r) => r.m.next, render: (r) => <Badge t={diffDays(r.m.next, TODAY) <= 14 ? 'warn' : 'good'}>{fmtDate(r.m.next)}</Badge> }, { label: 'Equipment', value: (r) => r.e.id, render: (r) => <Ref id={r.e.id} /> }, { label: 'Customer', value: (r) => cust(r.e.customerId) }, { label: 'Task', value: (r) => r.m.task }, { label: 'Interval', value: (r) => r.m.interval, num: true }]} /></Card>}</Tabs>
      {amc && <Drawer title={`AMC — ${cust(amc.customerId)}`} sub={amc.id} onClose={() => setOpen()}><KV items={[['Period', `${fmtDate(amc.start)} – ${fmtDate(amc.end)}`], ['Annual value', inr(amc.value)], ['Included visits', amc.visitsIncluded], ['Exclusions', amc.exclusions]]} /><h4>Covered equipment</h4>{amc.equipmentIds.map((x) => <p key={x}><Ref id={x} /></p>)}<h4>Preventive maintenance visits</h4>{amc.schedule.map((s, i) => <div key={s.date} className="punch"><Badge t={s.done ? 'good' : 'warn'}>{s.done ? 'Completed' : 'Planned'}</Badge><span>{fmtDate(s.date)}</span>{!s.done && <Btn size="sm" perm="ticket.edit" onClick={() => askConfirm({ title: 'Mark visit complete?', body: 'Maintenance dates on covered equipment will advance.', confirm: 'Complete visit', onConfirm: () => A.amcVisit(amc.id, i) })}>Complete</Btn>}</div>)}
        <div className="btn-row">{amc.renewalProposed ? <span className="stamp"><CheckCircle2 size={14} />Renewal proposal drafted</span> : <Btn kind="primary" perm="ticket.edit" onClick={() => A.proposeRenewal(amc.id)}>Prepare renewal proposal</Btn>}</div><History ids={[amc.id]} /></Drawer>}
    </Page>
  );
}

export function TicketDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const t = db.tickets.find((x) => x.id === id);
  const [show, setShow] = useState(false);
  if (!t) return <Page title="Ticket not found"><Empty title="No such ticket" /></Page>;
  const e = db.equipment.find((x) => x.id === t.equipmentId)!; const c = db.customers.find((x) => x.id === t.customerId)!;
  const kn = knowledge(db, `${e.category} ${t.title} ${t.description}`);
  const similar = db.tickets.filter((x) => x.id !== t.id && db.equipment.find((q) => q.id === x.equipmentId)?.category === e.category);
  const proc = db.procedures.find((p) => p.keywords.includes(e.category.toLowerCase()));
  const closed = ['Resolved', 'Closed'].includes(t.status);
  return (
    <Page crumbs={[['Service desk', '/service'], [t.id]]} title={t.title} sub={<><span className="mono">{t.id}</span> · {c.name} · <Ref id={e.id} label={`${e.tag} ${e.model}`} /></>}
      actions={<><Badge>{t.severity}</Badge><Badge>{t.status}</Badge>
        {!closed && <><FormBtn perm="ticket.edit" label="Remote update" title="Remote troubleshooting" fields={[{ name: 'owner', label: 'Technician / owner', type: 'select', options: ['Kavita Menon', 'Ajay Kadam', 'Pooja Sawant', 'Nilesh Gurav'], value: t.owner, required: true }, { name: 'text', label: 'Update', type: 'textarea', required: true }]} onSubmit={(v) => A.ticketUpdate(t.id, { status: 'In Progress', owner: v.owner, text: v.text })} />
          <FormBtn perm="ticket.edit" label="Schedule visit" title="Site visit" fields={[{ name: 'visit', label: 'Visit date', type: 'date', required: true, value: addDays(TODAY, 1) }, { name: 'owner', label: 'Technician', type: 'select', options: ['Ajay Kadam', 'Pooja Sawant', 'Nilesh Gurav'], required: true }]} onSubmit={(v) => A.ticketUpdate(t.id, { status: 'Visit Scheduled', visit: v.visit, owner: v.owner, text: `Site visit ${v.visit} assigned to ${v.owner}` })} />
          <FormBtn perm="ticket.edit" kind="good" label="Resolve" title="Resolution & service report" fields={[{ name: 'rootCause', label: 'Root cause', type: 'textarea', required: true }, { name: 'resolution', label: 'Resolution', type: 'textarea', required: true }]} onSubmit={(v) => A.ticketUpdate(t.id, { status: 'Resolved', rootCause: v.rootCause, resolution: v.resolution, text: 'Service report submitted' })} /></>}
        {t.status === 'Resolved' && <FormBtn kind="primary" label="Customer sign-off" title="Resolution sign-off" fields={[{ name: 'n', label: 'Signatory', required: true, value: c.contacts[0].name }, { name: 'r', label: 'Feedback rating', type: 'select', options: ['5', '4', '3', '2', '1'], required: true }]} onSubmit={(v) => A.signoffTicket(t.id, v.n, +v.r)} />}
        <Btn icon={<Printer size={14} />} onClick={() => printReport(`Service report ${t.id}`, `<p>${esc(c.name)} · ${esc(e.tag)} ${esc(e.serial)}</p>${htmlTable(['Field', 'Detail'], [['Issue', t.title], ['Description', t.description], ['Severity', t.severity], ['Cover', t.warranty ? 'Warranty' : 'Chargeable / AMC'], ['Root cause', t.rootCause ?? 'Pending'], ['Resolution', t.resolution ?? 'Pending'], ['Sign-off', t.signoff ?? 'Pending']])}`)}>Service report</Btn></>}>
      <div className="split wide-left"><div className="col">
        <Ai title="Service Knowledge Copilot" action={!show && <Btn size="sm" kind="primary" icon={<Sparkles size={13} />} onClick={() => setShow(true)}>Retrieve approved procedures</Btn>}>
          <p><b>Equipment:</b> {e.tag} · {e.model} · {e.serial}. <b>Reported symptoms:</b> {t.description}</p>
          {show && <>{proc ? <><p><b>Approved procedure:</b> <Ref id={proc.id} label={`${proc.id} Rev ${proc.revision}`} /> — {proc.title}</p>{proc.sections.map((s) => <blockquote key={s.title} className={`source ${/safety/i.test(s.title) ? 'safety' : ''}`}><header><b>§ {s.title}</b></header><p>{s.text}</p></blockquote>)}</> : <p>No approved procedure is mapped to {e.category}. Escalate to design engineering.</p>}
            {kn.hits.filter((h) => h.source !== proc?.id).slice(0, 1).map((h) => <blockquote key={h.source} className="source"><header><Ref id={h.source} /><b>§ {h.section}</b></header><p>{h.text}</p></blockquote>)}
            <p><b>Similar historical cases:</b> {similar.length ? similar.map((s) => <span key={s.id}><Ref id={s.id} /> {s.rootCause ? `(root cause: ${s.rootCause}) ` : ''}</span>) : 'none'}.</p>
            <p><b>Suggested escalation:</b> {t.owner} → Process engineering (Dr. Kiran Deshpande) if the procedure does not clear the fault.</p>
            <p className="small muted">The assistant does not issue operating instructions beyond approved documents and never changes plant settings.</p></>}
        </Ai>
        <Card title="Updates">{<ol className="timeline">{t.updates.map((u, i) => <li key={i}><i /><div><b>{u.text}</b><small>{u.by} · {fmtStamp(u.date)}</small></div></li>)}</ol>}</Card>
      </div><div className="col">
        <Card title="Ticket"><KV items={[['Raised', fmtDate(t.created)], ['Response SLA', fmtDate(t.slaDue)], ['First response', fmtDate(t.firstResponse)], ['Owner', t.owner], ['Cover', t.warranty ? 'Warranty' : `Chargeable (warranty ended ${fmtDate(e.warrantyEnd)})`], ['Site visit', fmtDate(t.visit)], ['Root cause', t.rootCause], ['Resolution', t.resolution], ['Customer sign-off', t.signoff], ['Feedback', t.rating ? `${t.rating}/5` : '—']]} /><p><Camera size={13} /> {t.description.match(/Photos: ([^\]]+)/)?.[1] ?? 'No photographs attached'}</p></Card>
        <Card title="Parts" action={!closed && <FormBtn size="sm" perm="spare.edit" label="Issue part" title="Issue spare to ticket" fields={[{ name: 'p', label: 'Part', type: 'select', options: db.spares.filter((s) => s.compatible.includes(e.category)).map((s) => [s.id, `${s.partNo} ${s.name} (stock ${s.stock})`]), required: true, full: true }, { name: 'q', label: 'Quantity', type: 'number', min: 1, required: true, value: '1' }]} onSubmit={(v) => A.issueSpare(t.id, v.p, +v.q)} />}>{t.parts.length ? t.parts.map((p, i) => <p key={i}><Ref id={p.partId} /> × {p.qty}{t.warranty ? ' · warranty replacement' : ''}</p>) : <p className="muted">No parts issued.</p>}</Card>
        <History ids={[t.id]} />{user.role === 'admin' && null}
      </div></div>
    </Page>
  );
}

export function Spares() {
  const db = useDb(); const [open, setOpen] = useDrawer();
  const s = db.spares.find((x) => x.id === open);
  const cust = (id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
  return (
    <Page title="Spare Parts Management" sub="Part master, compatibility, stock, quotations and dispatch">
      <div className="stats"><Stat label="Parts in master" value={db.spares.length} /><Stat label="Below reorder level" value={db.spares.filter((x) => x.stock < x.reorder).length} t="warn" /><Stat label="Stock value" value={inr(sum(db.spares, (x) => x.stock * x.price))} /><Stat label="Open customer orders" value={db.spareOrders.filter((o) => o.status !== 'Dispatched').length} /></div>
      <Tabs tabs={['Part master', 'Customer orders']}>{(t) => t === 'Part master' ? <Card flush><Table name="spare parts" rows={db.spares} onRow={(x) => setOpen(x.id)} filters={[{ label: 'Level', value: (x) => (x.stock < x.reorder ? 'Reorder' : 'OK') }]} cols={[{ label: 'Part number', value: (x) => x.partNo }, { label: 'Name', value: (x) => x.name }, { label: 'Specification', value: (x) => x.spec }, { label: 'Compatible', value: (x) => x.compatible.join(', ') }, { label: 'Stock', value: (x) => x.stock, num: true }, { label: 'Reorder at', value: (x) => x.reorder, num: true }, { label: 'List price', value: (x) => x.price, render: (x) => inr(x.price), num: true }, { label: 'Level', value: (x) => (x.stock < x.reorder ? 'Reorder' : 'OK'), render: (x) => <Badge t={x.stock < x.reorder ? 'warn' : 'good'}>{x.stock < x.reorder ? 'Reorder' : 'OK'}</Badge> }]} /></Card>
        : <Card flush title="Customer quotations & dispatch" action={<FormBtn size="sm" perm="spare.edit" label="New quotation" title="Spare part quotation" fields={[{ name: 'c', label: 'Customer', type: 'select', options: db.customers.filter((c) => db.equipment.some((e) => e.customerId === c.id)).map((c) => [c.id, c.name]), required: true }, { name: 'p', label: 'Part', type: 'select', options: db.spares.map((x) => [x.id, x.name]), required: true }, { name: 'q', label: 'Quantity', type: 'number', min: 1, required: true, value: '1' }]} onSubmit={(v) => A.spareOrder(v.c, v.p, +v.q)} />}><Table name="spare orders" rows={db.spareOrders} cols={[{ label: 'Order', value: (o) => o.id }, { label: 'Customer', value: (o) => cust(o.customerId) }, { label: 'Part', value: (o) => db.spares.find((x) => x.id === o.partId)?.name ?? '' }, { label: 'Qty', value: (o) => o.qty, num: true }, { label: 'Value', value: (o) => o.qty * (db.spares.find((x) => x.id === o.partId)?.price ?? 0), render: (o) => inr(o.qty * (db.spares.find((x) => x.id === o.partId)?.price ?? 0)), num: true }, { label: 'Cover', value: (o) => (o.warranty ? 'Warranty review' : 'Chargeable') }, { label: 'Status', value: (o) => o.status, render: (o) => <Badge>{o.status}</Badge> }, { label: '', value: () => '', render: (o) => o.status !== 'Dispatched' && <Btn size="sm" perm="spare.edit" onClick={() => A.advanceSpareOrder(o.id)}>{o.status === 'Quoted' ? 'Confirm order' : 'Dispatch'}</Btn> }]} /></Card>}</Tabs>
      {s && <Drawer title={s.name} sub={s.partNo} onClose={() => setOpen()}><KV items={[['Specification', s.spec], ['Compatible', s.compatible.join(', ')], ['Stock', s.stock], ['Reorder threshold', s.reorder], ['List price', inr(s.price)]]} /><FormBtn kind="primary" perm="spare.edit" label="Replenish stock" title="Replenish" fields={[{ name: 'q', label: 'Quantity received', type: 'number', min: 1, required: true, value: String(Math.max(1, s.reorder - s.stock + 2)) }]} onSubmit={(v) => A.replenishSpare(s.id, +v.q)} /><h4>Compatible equipment</h4>{db.equipment.filter((e) => s.compatible.includes(e.category)).map((e) => <p key={e.id}><Ref id={e.id} /> {e.tag}</p>)}<h4>Usage history</h4>{s.usage.length ? s.usage.map((u, i) => <p key={i}>{fmtDate(u.date)} · {u.qty} × <Ref id={u.ref} /></p>) : <p className="muted">No usage yet.</p>}</Drawer>}
    </Page>
  );
}

// ---------- Simulated telemetry ----------
interface Sensor { key: string; name: string; unit: string; base: number; amp: number; lo?: number; hi?: number; drift?: number; stale?: boolean }
const SENSORS: Sensor[] = [
  { key: 'temp', name: 'Heating jacket temperature', unit: '°C', base: 141, amp: 3.2, hi: 148, drift: 6 }, { key: 'torque', name: 'Rotor drive current', unit: 'A', base: 31, amp: 2.4, hi: 38, drift: 5 },
  { key: 'feed', name: 'Feed flow', unit: 'kg/h', base: 420, amp: 22, lo: 360, hi: 480 }, { key: 'energy', name: 'Steam per kg evaporated', unit: 'kg/kg', base: 1.28, amp: 0.05, hi: 1.42, drift: 0.12 },
  { key: 'vac', name: 'Vapour pressure transmitter', unit: 'bar(a)', base: 0.62, amp: 0.02, lo: 0.5, hi: 0.75, stale: true },
];
const noise = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const reading = (s: Sensor, k: number, i: number, offset: number) => +(s.base + noise(k * 7 + i * 31 + offset) * s.amp * 0.55 + Math.sin(k / 6 + i) * s.amp * 0.5 + (s.drift ? Math.max(0, (k - 34) / 14) * s.drift : 0)).toFixed(2);

export function Monitoring() {
  const db = useDb(); const [eqId, setEq] = useState(db.equipment[0]?.id); const [tick, setTick] = useState(0); const [live, setLive] = useState(true);
  const timer = useRef<number>(0);
  useEffect(() => { if (!live) return; timer.current = window.setInterval(() => setTick((t) => t + 1), 3000); return () => clearInterval(timer.current); }, [live]);
  const e = db.equipment.find((x) => x.id === eqId) ?? db.equipment[0];
  const offset = e ? db.equipment.indexOf(e) * 101 : 0;
  const series = useMemo(() => SENSORS.map((s, i) => Array.from({ length: 48 }, (_, k) => reading(s, k + (s.stale ? 0 : tick), i, offset))), [tick, offset]);
  if (!e) return <Page title="Plant monitoring"><Empty title="No installed equipment" /></Page>;
  const labels = Array.from({ length: 48 }, (_, k) => { const m = (47 - k) * 30; return m ? `${Math.floor(m / 60)}h ${m % 60}m ago` : 'now'; });
  const alarms = SENSORS.flatMap((s, i) => { const v = series[i]; const breaches = v.filter((x) => (s.hi !== undefined && x > s.hi) || (s.lo !== undefined && x < s.lo)).length; if (s.stale) return [{ key: `${e.id}:${s.key}:stale`, sensor: s, text: `${s.name} has stopped reporting (last value 3 h old)`, sev: 'High' }]; return breaches >= 3 ? [{ key: `${e.id}:${s.key}:limit`, sensor: s, text: `${s.name} outside configured range ${breaches} times in 24 h`, sev: breaches > 8 ? 'High' : 'Medium' }] : []; });
  const related = db.tickets.filter((t) => t.equipmentId === e.id);
  const downtime = [{ date: '2026-11-29', hours: 2.5, cause: 'High torque trip' }, { date: '2026-11-21', hours: 1.0, cause: 'Feed unavailable' }, { date: '2026-10-30', hours: 0.5, cause: 'Power interruption' }];
  return (
    <Page title="Plant Performance & Monitoring" sub={<><span className="sim">SIMULATED TELEMETRY</span> Read-only. No connection to any plant, PLC or customer system.</>}
      actions={<><label className="inline">Equipment<select value={e.id} onChange={(x) => setEq(x.target.value)}>{db.equipment.map((x) => <option key={x.id} value={x.id}>{x.tag} · {db.customers.find((c) => c.id === x.customerId)?.name}</option>)}</select></label><Btn icon={live ? <Pause size={14} /> : <Play size={14} />} onClick={() => setLive(!live)}>{live ? 'Pause' : 'Resume'}</Btn></>}>
      <div className="stats"><Stat label="Integration status" value="Simulator" note="No live source connected" /><Stat label="Operating hours (30 d)" value="642" note="simulated" /><Stat label="Downtime (30 d)" value={`${sum(downtime, (d) => d.hours)} h`} /><Stat label="Sensors healthy" value={`${SENSORS.filter((s) => !s.stale).length}/${SENSORS.length}`} t="warn" /><Stat label="Unacknowledged alarms" value={alarms.filter((a) => !db.alarmAcks[a.key]).length} t={alarms.some((a) => !db.alarmAcks[a.key]) ? 'bad' : 'good'} /></div>
      <div className="split">{SENSORS.map((s, i) => <Card key={s.key} title={s.name} sub={`${s.lo !== undefined ? `Low ${s.lo} · ` : ''}High ${s.hi} ${s.unit}`} action={s.stale ? <Badge t="bad">Not reporting</Badge> : <b className="reading">{series[i][47]} {s.unit}</b>}><Line points={series[i]} labels={labels} unit={s.unit} hi={s.hi} lo={s.lo} height={170} /></Card>)}
        <Card title="Alarm history & acknowledgement">{alarms.length ? alarms.map((a) => <div key={a.key} className="punch"><Badge>{a.sev}</Badge><span>{a.text}{db.alarmAcks[a.key] && <small className="muted"> · acknowledged by {db.alarmAcks[a.key].by}, {fmtStamp(db.alarmAcks[a.key].at)}</small>}</span>{!db.alarmAcks[a.key] && <Btn size="sm" perm="telemetry.ack" onClick={() => A.ackAlarm(a.key, e.id)}>Acknowledge</Btn>}</div>) : <Empty title="No active alarms" />}</Card></div>
      <Ai title="Operational Anomaly Assistant" action={<Btn size="sm" perm="task.edit" onClick={() => A.addTask({ title: `Investigate anomalies on ${e.tag}: ${alarms[0]?.sensor.name ?? 'trend review'}`, owner: 'Kavita Menon', due: addDays(TODAY, 2), priority: 'High', link: e.id, source: 'AI' })}>Create investigation task</Btn>}>
        {alarms.length ? <ul>{alarms.map((a) => <li key={a.key}><b>Evidence:</b> {a.text}. <b>Suggested investigation:</b> {a.sensor.key === 'torque' || a.sensor.key === 'temp' ? 'check heated-wall scaling and bottom bush per SOP-SVC-014' : a.sensor.key === 'energy' ? 'compare steam consumption against commissioning baseline; check vacuum and fouling' : a.sensor.stale ? 'verify transmitter power and signal loop' : 'verify feed stability'}.</li>)}</ul> : <p>No deviation from configured limits.</p>}
        {related.length > 0 && <p><b>Related service records:</b> {related.map((t) => <span key={t.id}><Ref id={t.id} /> </span>)}</p>}
        <p className="small muted">Deviation detection only. Predictive maintenance claims would require validated historical data.</p>
      </Ai>
      <div className="split"><Card title="Downtime log (simulated)" flush><Table name="downtime" search={false} rows={downtime.map((d) => ({ ...d, id: d.date }))} cols={[{ label: 'Date', value: (d) => d.date, render: (d) => fmtDate(d.date) }, { label: 'Hours', value: (d) => d.hours, num: true }, { label: 'Cause', value: (d) => d.cause }]} /></Card>
        <Card title="Daily operating report (simulated)"><KV items={[['Average feed', `${(sum(series[2], (x) => x) / 48).toFixed(0)} kg/h`], ['Average steam ratio', `${(sum(series[3], (x) => x) / 48).toFixed(2)} kg/kg`], ['Peak jacket temperature', `${Math.max(...series[0])} °C`], ['Maintenance correlation', related.length ? 'Torque excursions coincide with open vibration ticket' : 'No linked events']]} /><Link className="link" to={`/equipment/${e.id}`}>Open equipment passport →</Link></Card></div>
    </Page>
  );
}
