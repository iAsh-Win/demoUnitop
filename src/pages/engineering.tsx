// Engineering document control, procurement and supplier intelligence.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FileDown, Plus, Send, Sparkles, AlertTriangle } from 'lucide-react';
import { useDb, useUser, can, useStore } from '../store/store';
import * as A from '../store/actions';
import { dossier } from '../engine/analytics';
import { downstream, latestRev, poEta, poLateDays, poOpenQty, schedule } from '../engine/schedule';
import { addDays, diffDays, fmtDate, fmtStamp, inr, sum, TODAY, printReport, htmlTable } from '../engine/core';
import type { Doc, SupplierQuote } from '../data/types';
import { Ai, Badge, Btn, Card, Empty, FormBtn, History, KV, Page, Progress, Ref, Stat, Tabs } from '../ui/kit';
import { Table } from '../ui/table';
import { MaterialRadar } from './projects';

export function Documents() {
  const db = useDb(); const nav = useNavigate();
  const pending = db.docs.filter((d) => latestRev(d).status === 'Submitted to Customer');
  return (
    <Page title="Engineering & Document Control" sub="Controlled register with revision history, approvals, transmittals and manufacturing gates"
      actions={<FormBtn perm="doc.edit" kind="primary" icon={<Plus size={15} />} label="Register document" title="Register controlled document" fields={[{ name: 'projectId', label: 'Project', type: 'select', options: db.projects.map((p) => p.id), required: true }, { name: 'type', label: 'Type', type: 'select', options: ['GA Drawing', 'P&ID', 'Datasheet', 'Specification', 'Calculation', 'Manual'], required: true }, { name: 'title', label: 'Title', required: true, full: true }, { name: 'tag', label: 'Equipment tag', required: true }, { name: 'discipline', label: 'Discipline', type: 'select', options: ['Process', 'Mechanical', 'Electrical & Instrumentation', 'Quality', 'Service'], required: true }]} onSubmit={(v) => { const id = A.createDoc(v); if (id) nav(`/documents/${id}`); return id; }} />}>
      <div className="stats"><Stat label="Controlled documents" value={db.docs.length} /><Stat label="Awaiting customer approval" value={pending.length} t={pending.length ? 'warn' : undefined} /><Stat label="Overdue against SLA" value={pending.filter((d) => diffDays(TODAY, latestRev(d).submitted!) > db.settings.slaDrawingDays).length} t="bad" /><Stat label="Approved for manufacture" value={db.docs.filter((d) => latestRev(d).status === 'Approved for Manufacture').length} t="good" /></div>
      <Tabs tabs={['Register', 'Pending approvals', 'Transmittals', 'Final dossier']}>{(t) => t === 'Transmittals' ? (
        <Card flush><Table name="transmittals" rows={db.transmittals} cols={[{ label: 'Transmittal', value: (x) => x.id }, { label: 'Project', value: (x) => x.projectId, render: (x) => <Ref id={x.projectId} /> }, { label: 'Documents', value: (x) => x.docs.join(' '), render: (x) => x.docs.map((d) => <Ref key={d} id={d} />) }, { label: 'To', value: (x) => x.to }, { label: 'By', value: (x) => x.by }, { label: 'Date', value: (x) => x.date, render: (x) => fmtDate(x.date) }]} /></Card>
      ) : t === 'Final dossier' ? (<>{db.projects.filter((p) => !p.closed && db.docs.some((d) => d.projectId === p.id && d.dossier)).map((p) => { const items = dossier(db, p.id).items.filter((i) => i.category === 'Approved document'); return <Card key={p.id} title={<><Ref id={p.id} /> · mandatory documents</>} sub={`${items.filter((i) => i.ok).length} of ${items.length} approved`}><Progress value={Math.round((items.filter((i) => i.ok).length / (items.length || 1)) * 100)} label />{items.filter((i) => !i.ok).map((i) => <p key={i.id} className="warn-text">Missing approval: <Ref id={i.id} /> — {i.issue}</p>)}</Card>; })}</>
      ) : (
        <Card flush><Table name="documents" rows={t === 'Pending approvals' ? pending : db.docs} onRow={(d) => nav(`/documents/${d.id}`)} empty="Nothing awaiting approval" filters={[{ label: 'Project', value: (d) => d.projectId }, { label: 'Type', value: (d) => d.type }, { label: 'Status', value: (d) => latestRev(d).status }, { label: 'Discipline', value: (d) => d.discipline }]}
          cols={[{ label: 'Document no.', value: (d) => d.id, render: (d) => <b className="mono">{d.id}</b> }, { label: 'Title', value: (d) => d.title }, { label: 'Project', value: (d) => d.projectId, render: (d) => <Ref id={d.projectId} /> }, { label: 'Tag', value: (d) => d.tag }, { label: 'Rev', value: (d) => latestRev(d).rev }, { label: 'Dated', value: (d) => latestRev(d).date, render: (d) => fmtDate(latestRev(d).date) }, { label: 'Mfg gate', value: (d) => (d.mfgGate ? 'Yes' : 'No') }, { label: 'Status', value: (d) => latestRev(d).status, render: (d) => <Badge>{latestRev(d).status}</Badge> }]} /></Card>)}</Tabs>
    </Page>
  );
}

/** Illustrative drawing sheet with title block; superseded and unapproved revisions are watermarked. */
function Sheet({ d, revIndex }: { d: Doc; revIndex: number }) {
  const r = d.revisions[revIndex];
  const approved = r.status.startsWith('Approved'); const c = d.id === 'UA026-GA-201';
  const ang = c && r.rev !== 'C' ? 90 : 135; const rad = (ang * Math.PI) / 180;
  return (
    <svg viewBox="0 0 640 420" className="sheet" role="img" aria-label={`Illustrative sheet ${d.id} revision ${r.rev}`}>
      <rect x="6" y="6" width="628" height="408" className="frame" />
      {/(GA|P&ID)/.test(d.type) ? <>
        <g className="dwg"><path d="M150 100 Q150 62 220 62 Q290 62 290 100 L290 270 Q290 310 220 330 Q150 310 150 270 Z" /><line x1="150" y1="100" x2="290" y2="100" /><line x1="150" y1="270" x2="290" y2="270" /><line x1="220" y1="30" x2="220" y2="355" className="axis" />
          <rect x="160" y="140" width="120" height="16" /><path d="M160 156 l12 -16 l12 16 l12 -16 l12 16 l12 -16 l12 16 l12 -16 l12 16 l12 -16 l12 16" />
          <rect x="209" y="40" width="22" height="22" /><rect x="290" y="115" width="26" height="18" /><rect x="209" y="330" width="22" height="26" /><line x1="170" y1="318" x2="160" y2="372" /><line x1="270" y1="318" x2="280" y2="372" /></g>
        <text x="238" y="42">N1</text><text x="322" y="128">N2</text><text x="238" y="362">N5</text>
        <g transform="translate(470 150)"><text x="0" y="-88" textAnchor="middle">PLAN — NOZZLE ORIENTATION</text><circle r="66" className="dwg" /><line x1="-80" x2="80" className="axis" /><line y1="-80" y2="80" className="axis" />
          <line x2={86 * Math.sin(rad)} y2={-86 * Math.cos(rad)} className="nozzle" /><text x={96 * Math.sin(rad)} y={-96 * Math.cos(rad) + 4} textAnchor="middle" className="nz">N3 @ {ang}°</text>
          {c && r.rev === 'C' && <path className="cloud" d="M30 40 q14 -14 28 0 q20 0 16 20 q14 16 -4 28 q0 18 -22 14 q-14 14 -28 0 q-20 0 -16 -18 q-12 -16 6 -26 q0 -18 20 -18z" />}</g>
      </> : <g className="textlines">{(d.sections.length ? d.sections : [{ title: 'Illustrative content', text: 'No searchable content in demo.' }]).map((s, i) => <foreignObject key={s.title} x="30" y={30 + i * 100} width="580" height="96"><div><b>{i + 1}. {s.title}</b><p>{s.text}</p></div></foreignObject>)}</g>}
      <g className="tblock"><rect x="364" y="330" width="270" height="84" /><line x1="364" y1="358" x2="634" y2="358" /><line x1="364" y1="386" x2="634" y2="386" /><line x1="540" y1="358" x2="540" y2="414" />
        <text x="374" y="348" className="b">UNITOP AQUACARE · DEMO SHEET</text><text x="374" y="376">{d.id}</text><text x="550" y="376" className="b">REV {r.rev}</text><text x="374" y="404">{d.title.length > 24 ? d.title.slice(0, 23) + '…' : d.title}</text><text x="550" y="404">{fmtDate(r.date)}</text></g>
      <text x="320" y="230" textAnchor="middle" transform="rotate(-24 320 230)" className={`wm ${approved ? 'ok' : ''}`}>{approved ? r.status.toUpperCase() : r.status === 'Superseded' ? 'SUPERSEDED' : 'NOT APPROVED'}</text>
    </svg>
  );
}

export function DocDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const d = db.docs.find((x) => x.id === id);
  const [view, setView] = useState<number | null>(null);
  if (!d) return <Page title="Document not found"><Empty title="No such document" action={<Link to="/documents" className="btn">Register</Link>} /></Page>;
  const r = latestRev(d); const vi = view ?? d.revisions.length - 1; const prev = d.revisions[d.revisions.length - 2];
  const gated = db.workOrders.flatMap((w) => w.operations.filter((o) => o.docGate === d.id).map((o) => ({ w, o })));
  const internalOnly = !d.customerVisible || !d.mfgGate;
  return (
    <Page crumbs={[['Documents', '/documents'], [d.id]]} title={d.title} sub={<><span className="mono">{d.id}</span> · {d.type} · tag {d.tag} · <Ref id={d.projectId} /></>}
      actions={<><Badge>{r.status}</Badge>
        {['Draft', 'Rejected'].includes(r.status) && <Btn kind="primary" perm="doc.edit" onClick={() => A.docStep(d.id, 'internal')}>Send to internal review</Btn>}
        {r.status === 'Internal Review' && d.customerVisible && <Btn kind={internalOnly ? 'default' : 'primary'} perm="doc.edit" icon={<Send size={14} />} onClick={() => A.docStep(d.id, 'submit')}>Submit to customer</Btn>}
        {r.status === 'Internal Review' && internalOnly && <Btn kind="good" perm="doc.approve.internal" onClick={() => A.docStep(d.id, 'approve')}>Approve</Btn>}
        {r.status === 'Submitted to Customer' && <><Btn kind="good" perm="doc.approve.customer" icon={<CheckCircle2 size={14} />} onClick={() => A.docStep(d.id, 'approve', 'Approval received from customer')}>Record customer approval</Btn><FormBtn perm="doc.approve.customer" kind="danger" label="Reject" title="Reject revision" fields={[{ name: 'c', label: 'Customer comments', type: 'textarea', required: true }]} onSubmit={(v) => A.docStep(d.id, 'reject', v.c)} /></>}
        <FormBtn perm="doc.edit" label="New revision" title="Create new revision" intro={<p className="muted">The current revision will be marked Superseded. Manufacturing gates re-evaluate immediately.</p>} fields={[{ name: 'c', label: 'Change description', type: 'textarea', required: true }]} onSubmit={(v) => A.newDocRevision(d.id, v.c)} /></>}>
      {r.status === 'Superseded' && <div className="banner warn">This revision is superseded.</div>}
      {gated.some((g) => g.o.status !== 'Done') && !r.status.startsWith('Approved') && <div className="banner bad"><AlertTriangle size={16} /><span><b>Manufacturing gate active:</b> {gated.filter((g) => g.o.status !== 'Done').map((g) => <span key={g.w.id + g.o.id}><Ref id={g.w.id} /> {g.o.name}; </span>)} cannot proceed without an approved revision.</span></div>}
      <div className="split wide-left">
        <div className="col">
          <Card title={`Preview — Rev ${d.revisions[vi].rev}`} action={<><select aria-label="Revision" value={vi} onChange={(e) => setView(+e.target.value)}>{d.revisions.map((x, i) => <option key={x.rev} value={i}>Rev {x.rev} · {x.status}</option>)}</select><Btn size="sm" icon={<FileDown size={14} />} onClick={() => printReport(`${d.id} Rev ${d.revisions[vi].rev}`, `<p>${d.title}</p>${d.sections.map((s) => `<h2>${s.title}</h2><p>${s.text}</p>`).join('')}${htmlTable(['Rev', 'Date', 'Status', 'Changes'], d.revisions.map((x) => [x.rev, fmtDate(x.date), x.status, x.changes]))}`)}>Print</Btn></>}><Sheet d={d} revIndex={vi} /></Card>
          <Ai title="Engineering Document Copilot">
            <p><b>Latest approved revision:</b> {(() => { const a = [...d.revisions].reverse().find((x) => x.status.startsWith('Approved')); return a ? `Rev ${a.rev}, approved ${fmtDate(a.approvedAt)} by ${a.approvedBy}` : 'none currently in force'; })()}. <small>Source: {d.id} revision register.</small></p>
            {prev && <p><b>What changed between {prev.rev} and {r.rev}:</b> {r.changes}. <small>Source: Rev {r.rev} change description.</small></p>}
            {d.sections[0] && <p><b>Summary:</b> {d.sections[0].text} <small>Source: {d.id} § {d.sections[0].title}.</small></p>}
          </Ai>
          <Card title="Revision history" flush><Table name="revisions" search={false} rows={d.revisions.map((x) => ({ ...x, id: x.rev }))} cols={[{ label: 'Rev', value: (x) => x.rev }, { label: 'Date', value: (x) => x.date, render: (x) => fmtDate(x.date) }, { label: 'Changes', value: (x) => x.changes }, { label: 'By', value: (x) => x.by }, { label: 'Approval', value: (x) => x.approvedBy ?? '', render: (x) => x.approvedBy ? `${x.approvedBy}, ${fmtDate(x.approvedAt)}` : x.submitted ? `Submitted ${fmtDate(x.submitted)}` : '—' }, { label: 'Status', value: (x) => x.status, render: (x) => <Badge>{x.status}</Badge> }]} /></Card>
        </div>
        <div className="col">
          <Card title="Control information"><KV cols={1} items={[['Discipline', d.discipline], ['Equipment tag', d.tag], ['Approved-for-manufacture gate', d.mfgGate ? 'Required' : 'Not required'], ['Customer access', d.customerVisible ? 'Visible in customer portal' : 'Internal only'], ['Final dossier', d.dossier ? 'Mandatory' : 'Optional'], ['Expected approval', r.status === 'Submitted to Customer' ? fmtDate(r.expected) : '—']]} /></Card>
          <Card title="Comments & markups" action={<FormBtn size="sm" label="Comment" title="Add comment" fields={[{ name: 't', label: 'Comment', type: 'textarea', required: true }]} onSubmit={(v) => A.addDocComment(d.id, v.t)} />}>{d.comments.length ? d.comments.map((c, i) => <p key={i}>{c.text}<br /><small className="muted">{c.by} · {fmtStamp(c.date)}</small></p>) : <p className="muted">No comments.</p>}</Card>
          <History ids={[d.id]} />{user.role === 'customer' && null}
        </div>
      </div>
    </Page>
  );
}

export function Procurement() {
  const db = useDb(); const nav = useNavigate(); const user = useUser(); const money = can('finance.view', user) || ['procurement', 'design', 'stores'].includes(user.role);
  const sname = (id: string) => db.suppliers.find((s) => s.id === id)?.name ?? id;
  const regFields = [{ name: 'name', label: 'Company name', required: true }, { name: 'category', label: 'Supplier category', type: 'select' as const, options: ['Raw material', 'Rotating equipment', 'Instrumentation', 'Fabrication subcontract', 'Bought-out equipment', 'Electrical', 'Services'], required: true }, { name: 'city', label: 'City', required: true }, { name: 'contact', label: 'Contact person', required: true }, { name: 'email', label: 'Email', type: 'email' as const, required: true }, { name: 'phone', label: 'Phone', type: 'tel' as const, required: true }, { name: 'gstin', label: 'GSTIN', required: true, pattern: [/^[0-9A-Z]{15}$/i, 'GSTIN has 15 characters'] as [RegExp, string], placeholder: '27ABCDE1234F1Z5' }, { name: 'pan', label: 'PAN', required: true, pattern: [/^[0-9A-Z]{10}$/i, 'PAN has 10 characters'] as [RegExp, string] }, { name: 'docGst', label: 'GST certificate attached', type: 'checkbox' as const }, { name: 'docPan', label: 'PAN copy attached', type: 'checkbox' as const }, { name: 'docIso', label: 'ISO / quality certificate attached', type: 'checkbox' as const }, { name: 'docCheque', label: 'Cancelled cheque attached', type: 'checkbox' as const }, { name: 'declare', label: 'I declare the information is correct', type: 'checkbox' as const, required: true }];
  return (
    <Page title="Procurement & Supplier Intelligence" sub="BOM → requisition → approval → RFQ → comparison → order → delivery → receipt">
      <div className="stats"><Stat label="Open purchase orders" value={db.pos.filter((p) => poOpenQty(p)).length} /><Stat label="Overdue deliveries" value={db.pos.filter((p) => poLateDays(p)).length} t={db.pos.some((p) => poLateDays(p)) ? 'bad' : 'good'} /><Stat label="Requisitions awaiting approval" value={db.requisitions.filter((r) => r.status === 'Pending Approval').length} t="warn" /><Stat label="Open RFQs" value={db.rfqs.filter((r) => r.status !== 'Awarded').length} /><Stat label="Suppliers pending verification" value={db.suppliers.filter((s) => s.status === 'Pending Verification').length} /></div>
      <Tabs tabs={['Purchase orders', 'Requisitions', 'RFQs', 'Suppliers', 'Shortage radar', 'Vendor registration']}>{(t) => t === 'Purchase orders' ? (
        <Card flush><Table name="purchase orders" rows={db.pos} onRow={(p) => nav(`/procurement/po/${p.id}`)} filters={[{ label: 'Delivery', value: (p) => (poLateDays(p) ? 'Overdue' : poOpenQty(p) ? 'Open' : 'Received') }, { label: 'Project', value: (p) => p.projectId }, { label: 'Supplier', value: (p) => sname(p.supplierId) }]}
          cols={[{ label: 'PO', value: (p) => p.id, render: (p) => <><b className="mono">{p.id}</b>{p.critical && <> <span className="tag">Critical</span></>}</> }, { label: 'Item', value: (p) => p.lines[0].description }, { label: 'Supplier', value: (p) => sname(p.supplierId) }, { label: 'Project', value: (p) => p.projectId, render: (p) => <Ref id={p.projectId} /> }, ...(money ? [{ label: 'Value', value: (p: typeof db.pos[number]) => sum(p.lines, (l) => l.qty * l.price), render: (p: typeof db.pos[number]) => inr(sum(p.lines, (l) => l.qty * l.price)), num: true }] : []), { label: 'Promised', value: (p) => p.promised, render: (p) => <>{fmtDate(p.promised)}{p.revised && <><br /><small>Revised {fmtDate(p.revised)}</small></>}</> }, { label: 'Open', value: (p) => poOpenQty(p), num: true }, { label: 'Status', value: (p) => (poLateDays(p) ? `${poLateDays(p)} days late` : p.status), render: (p) => <Badge t={poLateDays(p) ? 'bad' : undefined}>{poLateDays(p) ? `${poLateDays(p)} days late` : p.status}</Badge> }]} /></Card>
      ) : t === 'Requisitions' ? (
        <Card flush title="Purchase requisitions" action={<FormBtn size="sm" perm="req.create" icon={<Plus size={13} />} label="Raise requisition" title="Raise requisition from BOM" fields={[{ name: 'b', label: 'BOM item', type: 'select', options: db.bom.map((b) => [b.id, `${b.projectId} · ${b.description}`]), required: true, full: true }]} onSubmit={(v) => A.createRequisition(v.b)} />}>
          <Table name="requisitions" rows={db.requisitions} filters={[{ label: 'Status', value: (r) => r.status }]} cols={[{ label: 'PR', value: (r) => r.id }, { label: 'Project', value: (r) => r.projectId, render: (r) => <Ref id={r.projectId} /> }, { label: 'Items', value: (r) => r.bomIds.map((b) => db.bom.find((x) => x.id === b)?.description).join(', ') }, { label: 'Raised', value: (r) => r.date, render: (r) => <>{fmtDate(r.date)}<br /><small className="muted">{r.by}</small></> }, { label: 'Approval', value: (r) => r.approval?.by ?? '', render: (r) => r.approval ? <>{r.approval.by}<br /><small className="muted">{fmtStamp(r.approval.date)}</small></> : '—' }, { label: 'Status', value: (r) => r.status, render: (r) => <Badge>{r.status}</Badge> },
            { label: 'Action', value: () => '', render: (r) => r.status === 'Pending Approval' ? <div className="btn-row"><Btn size="sm" kind="good" perm="po.approve" onClick={() => A.decideRequisition(r.id, true)}>Approve</Btn><Btn size="sm" perm="po.approve" onClick={() => A.decideRequisition(r.id, false)}>Reject</Btn></div>
              : r.status === 'Approved' ? <FormBtn size="sm" kind="primary" perm="req.create" label="Create RFQ" title={`RFQ for ${r.id}`} fields={[...db.suppliers.filter((s) => s.status !== 'Pending Verification' && s.status !== 'Rejected').map((s) => ({ name: s.id, label: `${s.name} (${s.category}, ${s.onTime}% on time)`, type: 'checkbox' as const })), { name: 'deadline', label: 'Quotation deadline', type: 'date' as const, required: true, value: addDays(TODAY, 7) }]} onSubmit={(v) => { const id = A.createRfq(r.id, db.suppliers.filter((s) => v[s.id]).map((s) => s.id), v.deadline); if (id) nav(`/procurement/rfq/${id}`); return id; }} /> : '—' }]} /></Card>
      ) : t === 'RFQs' ? (
        <Card flush><Table name="RFQs" rows={db.rfqs} onRow={(r) => nav(`/procurement/rfq/${r.id}`)} filters={[{ label: 'Status', value: (r) => r.status }]} cols={[{ label: 'RFQ', value: (r) => r.id }, { label: 'Title', value: (r) => r.title }, { label: 'Project', value: (r) => r.projectId, render: (r) => <Ref id={r.projectId} /> }, { label: 'Invited', value: (r) => r.supplierIds.length, num: true }, { label: 'Quotes', value: (r) => r.quotes.length, num: true }, { label: 'Deadline', value: (r) => r.deadline, render: (r) => fmtDate(r.deadline) }, { label: 'Status', value: (r) => r.status, render: (r) => <Badge>{r.status}</Badge> }]} /></Card>
      ) : t === 'Suppliers' ? (
        <Card flush><Table name="suppliers" rows={db.suppliers} onRow={(s) => nav(`/procurement/supplier/${s.id}`)} filters={[{ label: 'Status', value: (s) => s.status }, { label: 'Category', value: (s) => s.category }]} cols={[{ label: 'Supplier', value: (s) => s.name, render: (s) => <><b>{s.name}</b><br /><small className="muted">{s.id} · {s.city}</small></> }, { label: 'Category', value: (s) => s.category }, { label: 'On-time %', value: (s) => s.onTime, render: (s) => s.onTime ? <Progress value={s.onTime} label /> : '—' }, { label: 'Rejection %', value: (s) => s.rejection, num: true }, { label: 'Certificates', value: (s) => s.certs.join(', ') || '—' }, { label: 'Status', value: (s) => s.status, render: (s) => <Badge>{s.status}</Badge> }]} /></Card>
      ) : t === 'Shortage radar' ? <MaterialRadar /> : (
        <Card title="Supplier registration portal" sub="Mirrors a public vendor registration form, with internal verification, duplicate checks and approval">
          <p>Registrations are checked for duplicate GSTIN or company name, routed to Procurement for document verification, then approved or rejected with a recorded reason.</p>
          <FormBtn kind="primary" wide label="Open vendor registration form" title="Vendor registration" submit="Submit registration" fields={regFields} onSubmit={(v) => { const id = A.registerSupplier(v); if (id) nav(`/procurement/supplier/${id}`); return id; }} /></Card>)}</Tabs>
    </Page>
  );
}

export function PoDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser(); const nav = useNavigate();
  const p = db.pos.find((x) => x.id === id);
  const [date, setDate] = useState(''); const [note, setNote] = useState('');
  if (!p) return <Page title="Purchase order not found"><Empty title="No such purchase order" /></Page>;
  const s = db.suppliers.find((x) => x.id === p.supplierId)!; const late = poLateDays(p); const open = poOpenQty(p);
  const wos = db.workOrders.filter((w) => p.lines.some((l) => db.bom.find((b) => b.id === l.bomId)?.woIds.includes(w.id)));
  const nodes = schedule(db, p.projectId); const node = nodes.find((n) => n.ref === p.id);
  // What-if: run the same dependency engine on a copy of the records with the proposed date.
  const sim = date && date >= TODAY ? schedule({ ...db, pos: db.pos.map((x) => (x.id === p.id ? { ...x, revised: date } : x)) }, p.projectId) : null;
  const rows = sim && node ? [sim.find((n) => n.id === node.id)!, ...downstream(sim, node.id)] : [];
  const alt = db.rfqs.find((r) => r.id === p.rfqId)?.quotes.filter((q) => q.supplierId !== p.supplierId) ?? [];
  const money = can('finance.view', user) || ['procurement'].includes(user.role);
  return (
    <Page crumbs={[['Procurement', '/procurement'], [p.id]]} title={`${p.id} · ${p.lines[0].description}`} sub={<><Ref id={s.id} label={s.name} /> · project <Ref id={p.projectId} /> · issued {fmtDate(p.date)} · revision {p.revision}</>}
      actions={<><Badge t={late ? 'bad' : undefined}>{late ? `${late} days late` : p.status}</Badge>
        {p.status === 'Pending Approval' && <Btn kind="good" perm="po.approve" onClick={() => A.approvePo(p.id)}>Approve & issue</Btn>}
        {p.status === 'Issued' && <Btn perm="supplier.portal" onClick={() => A.acknowledgePo(p.id)}>Record acknowledgement</Btn>}
        {open > 0 && p.status !== 'Pending Approval' && <><Btn perm="po.update" onClick={() => A.remindSupplier(p.id)}>Send follow-up</Btn>
          <FormBtn perm="stock.edit" kind="primary" label="Receive material" title={`Goods receipt — ${p.id}`} intro={<p className="muted">Received material is held in quarantine until incoming inspection passes.</p>} fields={[{ name: 'bom', label: 'Line', type: 'select', options: p.lines.filter((l) => l.qty > l.received).map((l) => [l.bomId, `${l.description} (open ${l.qty - l.received})`]), required: true, full: true, value: p.lines.find((l) => l.qty > l.received)?.bomId }, { name: 'qty', label: 'Quantity received', type: 'number', min: 1, required: true, value: String(p.lines.find((l) => l.qty > l.received)!.qty - p.lines.find((l) => l.qty > l.received)!.received), hint: 'Partial delivery is allowed' }, { name: 'heat', label: 'Batch / heat / serial no.', required: true }]} onSubmit={(v) => A.receivePo(p.id, v.bom, +v.qty, v.heat)} /></>}</>}>
      {p.supplierNote && open > 0 && <div className="banner warn"><AlertTriangle size={16} /><span><b>Supplier update:</b> {p.supplierNote}</span></div>}
      <div className="split wide-left"><div className="col">
        <Card title="Order lines" flush><div className="table-scroll"><table><thead><tr><th>Item</th><th className="num">Ordered</th><th className="num">Received</th><th className="num">Open</th>{money && <th className="num">Unit price</th>}</tr></thead><tbody>{p.lines.map((l) => <tr key={l.bomId}><td>{l.description}<br /><Ref id={l.bomId} /></td><td className="num">{l.qty}</td><td className="num">{l.received}</td><td className="num">{l.qty - l.received}</td>{money && <td className="num">{inr(l.price)}</td>}</tr>)}</tbody></table></div></Card>
        {open > 0 && <Card title="Delivery commitment — impact preview" sub="Try a date to see the consequence before saving it">
          <div className="form-grid"><label className="field"><span>Revised supplier commitment</span><input type="date" min={TODAY} value={date} onChange={(e) => setDate(e.target.value)} /><small>Original {fmtDate(p.promised)} · current planning date {fmtDate(poEta(p))}</small></label>
            <label className="field"><span>Confirmation note</span><input value={note} placeholder="e.g. Written confirmation from Farhan, 30 Nov" onChange={(e) => setNote(e.target.value)} /></label></div>
          {sim && <div className="table-scroll"><table><thead><tr><th>Affected activity</th><th>Current forecast</th><th>With {fmtDate(date)}</th><th>Change vs baseline</th></tr></thead><tbody>{rows.map((n) => { const c = nodes.find((x) => x.id === n.id)!; return <tr key={n.id} className={n.forecast !== c.forecast ? 'diff' : ''}><td>{n.name}</td><td>{fmtDate(c.forecast)}</td><td><b>{fmtDate(n.forecast)}</b></td><td>{n.slip ? <span className="bad-text">+{n.slip} days</span> : <span className="good-text">on baseline</span>}</td></tr>; })}</tbody></table></div>}
          <div className="btn-row"><Btn kind="primary" perm="po.update" disabled={!date} onClick={() => { if (A.updatePoDate(p.id, date, note)) { setDate(''); setNote(''); } }}>Apply commitment</Btn></div></Card>}
        <Card title="Impact on production">{wos.length ? wos.map((w) => <p key={w.id}><Ref id={w.id} /> {w.equipment} — <Badge>{w.status}</Badge></p>) : <p className="muted">No work order consumes these lines.</p>}{node && downstream(nodes, node.id).length > 0 && <p><b>Downstream:</b> {downstream(nodes, node.id).map((n) => n.name).join(' → ')}</p>}<Link className="link" to={`/projects/${p.projectId}?tab=Milestones&node=${node?.id ?? ''}`}>Open dependency view →</Link></Card>
      </div><div className="col">
        {alt.length > 0 && open > 0 && <Ai title="Approved alternative suppliers">{alt.map((q) => <p key={q.id}><Ref id={q.supplierId} label={db.suppliers.find((x) => x.id === q.supplierId)?.name} />: quoted {q.deliveryWeeks} weeks, {db.suppliers.find((x) => x.id === q.supplierId)?.onTime}% on time. {q.exceptions.length ? `Exceptions: ${q.exceptions.join('; ')}.` : ''}</p>)}<p className="small muted">Substitution needs engineering acceptance and commercial approval (SOP-PRC-003). <button className="link" onClick={() => nav(`/procurement/rfq/${p.rfqId}`)}>Open comparison</button></p></Ai>}
        <Card title="Supplier & approval"><KV cols={1} items={[['Contact', `${s.contact} · ${s.email}`], ['On-time performance', `${s.onTime}%`], ['Approval', p.approval ? `${p.approval.by}, ${fmtStamp(p.approval.date)}` : '—']]} /></Card>
        <Card title="Order history"><ol className="timeline">{p.history.map((h, i) => <li key={i}><i /><div><b>{h.text}</b><small>{h.by} · {fmtDate(h.date)}</small></div></li>)}</ol></Card>
        <History ids={[p.id]} />
      </div></div>
    </Page>
  );
}

export function RfqDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const r = db.rfqs.find((x) => x.id === id);
  const [analysed, setAnalysed] = useState(false); const [busy, setBusy] = useState(false);
  if (!r) return <Page title="RFQ not found"><Empty title="No such RFQ" /></Page>;
  if (user.role === 'supplier') return <Page title="Restricted"><Card><Empty title="Competing quotations are confidential" /></Card></Page>;
  const items = r.bomIds.map((b) => db.bom.find((x) => x.id === b)!);
  const sn = (sid: string) => db.suppliers.find((s) => s.id === sid)!;
  const landed = (q: SupplierQuote) => q.qty * q.unitPrice * (1 + q.taxPct / 100);
  const low = Math.min(...r.quotes.map(landed));
  const rows: [string, (q: SupplierQuote) => React.ReactNode][] = [['Item', (q) => q.item], ['Offered specification', (q) => q.spec], ['Quantity', (q) => <span className={q.qty !== items[0].qty ? 'bad-text' : ''}>{q.qty} (BOM {items[0].qty})</span>], ['Unit price', (q) => inr(q.unitPrice)], ['Tax', (q) => `${q.taxPct}%`], ['Landed total', (q) => <b>{inr(landed(q))}{landed(q) === low ? ' · lowest' : ''}</b>], ['Delivery', (q) => `${q.deliveryWeeks} weeks → ${fmtDate(addDays(q.date, q.deliveryWeeks * 7))}`], ['Payment terms', (q) => q.payment], ['Warranty', (q) => q.warranty], ['Technical exceptions', (q) => q.exceptions.length ? <ul>{q.exceptions.map((x) => <li key={x} className="warn-text">{x}</li>)}</ul> : <span className="good-text">None stated</span>], ['On-time history', (q) => `${sn(q.supplierId).onTime}%`]];
  const flags = r.quotes.length > 1 ? [new Set(r.quotes.map((q) => q.warranty)).size > 1 && 'Warranty basis differs', new Set(r.quotes.map((q) => q.payment)).size > 1 && 'Payment terms differ', r.quotes.some((q) => q.exceptions.length) && 'Technical exceptions present', r.quotes.some((q) => q.qty !== items[0].qty) && 'Quantity differs from BOM', new Set(r.quotes.map((q) => q.taxPct)).size > 1 && 'Tax rate differs'].filter(Boolean) as string[] : [];
  return (
    <Page crumbs={[['Procurement', '/procurement?tab=RFQs'], [r.id]]} title={`${r.id} · ${r.title}`} sub={<><Ref id={r.projectId} /> · deadline {fmtDate(r.deadline)} · invited {r.supplierIds.map((s) => sn(s).name).join(', ')}</>} actions={<><Badge>{r.status}</Badge>{r.status !== 'Awarded' && <Link className="btn" to="/supplier-portal?tab=RFQs">Supplier portal</Link>}</>}>
      {!r.quotes.length ? <Card><Empty title="Awaiting supplier quotations" hint="Upload a quotation from the supplier portal (Procurement may record one on the supplier’s behalf)." action={<>{r.supplierIds.map((sid) => <FormBtn key={sid} perm="supplier.portal" label={`Record ${sn(sid).name} offer`} title={`Quotation from ${sn(sid).name}`} wide fields={[{ name: 'unitPrice', label: 'Unit price (₹)', type: 'number', min: 1, required: true }, { name: 'qty', label: 'Quantity', type: 'number', min: 1, required: true, value: String(items[0].qty) }, { name: 'taxPct', label: 'Tax %', type: 'number', required: true, value: '18' }, { name: 'deliveryWeeks', label: 'Delivery weeks', type: 'number', min: 1, required: true }, { name: 'spec', label: 'Specification', required: true, full: true, value: items[0].spec }, { name: 'payment', label: 'Payment terms', required: true }, { name: 'warranty', label: 'Warranty', required: true }, { name: 'exceptions', label: 'Exceptions (;)', type: 'textarea' }]} onSubmit={(v) => A.addSupplierQuote(r.id, sid, v)} />)}</>} /></Card> : <>
        {!analysed ? <Card><div className="center"><Btn kind="primary" icon={<Sparkles size={15} />} disabled={busy} onClick={() => { setBusy(true); setTimeout(() => { setBusy(false); setAnalysed(true); }, 1100); }}>{busy ? 'Reading quotation documents…' : 'Run Procurement Copilot comparison'}</Btn></div></Card>
          : <Ai title="Procurement Copilot"><p>{flags.length ? <><b>Not like-for-like:</b> {flags.join('; ')}.</> : 'Offers are comparable on the recorded fields.'}</p><p>Lowest landed price: {sn(r.quotes.find((q) => landed(q) === low)!.supplierId).name}. Fastest delivery: {sn([...r.quotes].sort((a, b) => a.deliveryWeeks - b.deliveryWeeks)[0].supplierId).name}. Price alone should not decide where specification differs.</p><p className="small muted">Extraction is simulated for demo quotation records; values require buyer verification.</p></Ai>}
        <Card title="Technical & commercial comparison" flush><div className="table-scroll"><table className="compare"><thead><tr><th>Criterion</th>{r.quotes.map((q) => <th key={q.id}><Ref id={q.supplierId} label={sn(q.supplierId).name} /><br /><small>{q.id} · {fmtDate(q.date)}</small></th>)}</tr></thead><tbody>
          {rows.map(([label, fn]) => <tr key={label}><td>{label}</td>{r.quotes.map((q) => <td key={q.id}>{fn(q)}</td>)}</tr>)}
          <tr><td>Award</td>{r.quotes.map((q) => <td key={q.id}>{r.awardedTo === q.supplierId ? <Badge>Awarded</Badge> : r.status !== 'Awarded' ? <FormBtn size="sm" kind="primary" perm="po.update" label="Award & draft PO" title={`Award to ${sn(q.supplierId).name}`} submit="Draft purchase order" fields={[{ name: 'reason', label: q.exceptions.length ? 'Acceptance basis for exceptions (required)' : 'Selection note', type: 'textarea', required: !!q.exceptions.length }]} onSubmit={(v) => A.awardRfq(r.id, q.id, v.reason)} /> : '—'}</td>)}</tr></tbody></table></div></Card></>}
      <History ids={[r.id]} />
    </Page>
  );
}

export function SupplierDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser(); const reveal = can('bank.view', user);
  const s = db.suppliers.find((x) => x.id === id);
  const show = useStore((st) => st.userId);
  if (!s) return <Page title="Supplier not found"><Empty title="No such supplier" /></Page>;
  return (
    <Page crumbs={[['Procurement', '/procurement?tab=Suppliers'], [s.name]]} title={s.name} sub={`${s.id} · ${s.category} · ${s.city}`} actions={<><Badge>{s.status}</Badge>
      {s.status !== 'Approved' && <FormBtn perm="supplier.approve" kind="good" label="Approve" title="Approve supplier" fields={[{ name: 'n', label: 'Approval note', type: 'textarea', required: true }]} onSubmit={(v) => A.supplierStatus(s.id, 'Approved', v.n)} />}
      {s.status !== 'Rejected' && <FormBtn perm="supplier.approve" kind="danger" label="Reject" title="Reject supplier" submit="Confirm rejection" fields={[{ name: 'n', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.supplierStatus(s.id, 'Rejected', v.n)} />}</>}>
      <div className="stats" key={show}><Stat label="On-time delivery" value={s.onTime ? `${s.onTime}%` : '—'} t={s.onTime && s.onTime < 80 ? 'warn' : undefined} /><Stat label="Rejection rate" value={`${s.rejection}%`} /><Stat label="Open orders" value={db.pos.filter((p) => p.supplierId === s.id && poOpenQty(p)).length} /><Stat label="Overdue orders" value={db.pos.filter((p) => p.supplierId === s.id && poLateDays(p)).length} t="bad" /></div>
      <div className="split">
        <Card title="Company"><KV items={[['Contact', s.contact], ['Email', s.email], ['Phone', s.phone], ['GSTIN', s.gstin], ['PAN', s.pan], ['Quality certifications', s.certs.join(', ') || 'None'], ['Approved categories', s.approvedFor.join(', ') || 'Not assigned'], ['Banking details', reveal ? s.bank : '🔒 Restricted — finance authority only']]} /></Card>
        <Card title="Registration documents" flush><Table name="documents" search={false} rows={s.documents} cols={[{ label: 'Document', value: (d) => d.name }, { label: 'Status', value: (d) => d.status, render: (d) => <><Badge>{d.status}</Badge>{d.reason && <><br /><small>{d.reason}</small></>}</> }, { label: 'Verification', value: () => '', render: (d) => d.status === 'Pending' ? <div className="btn-row"><Btn size="sm" kind="good" perm="supplier.approve" onClick={() => A.supplierDoc(s.id, d.name, 'Verified')}>Verify</Btn><FormBtn size="sm" perm="supplier.approve" label="Reject" title={`Reject ${d.name}`} fields={[{ name: 'r', label: 'Reason shown to supplier', type: 'textarea', required: true }]} onSubmit={(v) => A.supplierDoc(s.id, d.name, 'Rejected', v.r)} /></div> : '—' }]} /></Card>
        <Card title="Purchase orders" flush><Table name="orders" search={false} rows={db.pos.filter((p) => p.supplierId === s.id)} empty="No orders" cols={[{ label: 'PO', value: (p) => p.id, render: (p) => <Ref id={p.id} /> }, { label: 'Item', value: (p) => p.lines[0].description }, { label: 'Status', value: (p) => p.status, render: (p) => <Badge>{poLateDays(p) ? 'Overdue' : p.status}</Badge> }]} /></Card>
        <Card title="Performance & qualification history">{s.history.length ? <ol className="timeline">{s.history.map((h, i) => <li key={i}><i /><div><b>{h.text}</b><small>{h.by} · {fmtDate(h.date)}</small></div></li>)}</ol> : <Empty title="No history yet" />}</Card>
      </div>
    </Page>
  );
}
