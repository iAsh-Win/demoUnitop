import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Sparkles, Printer, AlertTriangle } from 'lucide-react';
import { useDb, useUser, can, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { PRODUCTS, PRODUCT_KEYS } from '../engine/products';
import { activeExceptions } from '../engine/analytics';
import { latestRev, health } from '../engine/schedule';
import { addDays, esc, fmtDate, fmtStamp, inr, printReport, sum, TODAY } from '../engine/core';
import { Ai, Badge, Btn, Card, Drawer, Empty, FormBtn, History, KV, Page, Ref, Spinner, Stat, Steps, Tabs, useDrawer, useSteps, type FieldDef } from '../ui/kit';
import { Table } from '../ui/table';

export const productOptions = PRODUCT_KEYS.map((k) => [k, PRODUCTS[k].name] as [string, string]);

export function Crm() {
  const db = useDb(); const nav = useNavigate(); const user = useUser(); const [open, setOpen] = useDrawer();
  const money = can('finance.view', user);
  const leadFields: FieldDef[] = [
    { name: 'company', label: 'Company', required: true, hint: 'Duplicate accounts are detected automatically' }, { name: 'contact', label: 'Contact person', required: true },
    { name: 'source', label: 'Lead source', type: 'select', options: db.master['Lead sources'], required: true }, { name: 'product', label: 'Product interest', type: 'select', options: productOptions, required: true },
    { name: 'application', label: 'Application', required: true }, { name: 'value', label: 'Estimated value (₹)', type: 'number' },
    { name: 'decisionDate', label: 'Expected decision date', type: 'date', value: addDays(TODAY, 60), required: true }, { name: 'nextDue', label: 'First follow-up due', type: 'date', value: addDays(TODAY, 2) },
    { name: 'requirements', label: 'Technical requirements summary', type: 'textarea' },
  ];
  const accountFields: FieldDef[] = [
    { name: 'name', label: 'Company name', required: true }, { name: 'industry', label: 'Industry', type: 'select', options: db.master.Industries, required: true }, { name: 'type', label: 'Customer type', type: 'select', options: ['End user', 'Consultant', 'EPC', 'OEM', 'Other'], required: true },
    { name: 'city', label: 'City', required: true }, { name: 'region', label: 'Region', type: 'select', options: ['North', 'South', 'East', 'West', 'Export'], required: true }, { name: 'plant', label: 'Plant name' },
    { name: 'gstin', label: 'GSTIN', pattern: [/^[0-9A-Z]{15}$/i, 'GSTIN has 15 characters'] }, { name: 'website', label: 'Website' }, { name: 'contact', label: 'Primary contact', required: true }, { name: 'role', label: 'Responsibility' }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone', type: 'tel', required: true },
  ];
  const lead = db.leads.find((l) => l.id === open);
  const dups = db.customers.filter((c) => c.duplicateFlag);
  return (
    <Page title="CRM & Accounts" sub="Industrial customers, consultants, EPC relationships and opportunities"
      actions={<><FormBtn perm="lead.edit" label="New account" title="New customer account" wide fields={accountFields} onSubmit={(v) => { const id = A.createCustomer(v); if (id) nav(`/crm/${id}`); return id; }} />
        <FormBtn perm="lead.edit" kind="primary" icon={<Plus size={15} />} label="Capture lead" title="Capture lead" wide fields={leadFields} onSubmit={(v) => A.createLead(v)} /></>}>
      {dups.map((d) => <div key={d.id} className="banner warn"><AlertTriangle size={16} /><span>Possible duplicate account: <Ref id={d.id} label={d.name} /> resembles <Ref id={d.duplicateFlag} label={db.customers.find((c) => c.id === d.duplicateFlag)?.name} />.</span>
        <Btn size="sm" perm="lead.edit" onClick={() => askConfirm({ title: 'Merge duplicate accounts?', body: `Contacts and leads of ${d.name} move to the existing account and ${d.id} is removed.`, confirm: 'Merge', danger: true, onConfirm: () => A.resolveDuplicate(d.id, true) })}>Merge</Btn>
        <Btn size="sm" kind="ghost" perm="lead.edit" onClick={() => A.resolveDuplicate(d.id, false)}>Keep separate</Btn></div>)}
      <Tabs tabs={['Accounts', 'Leads', 'Pipeline']} counts={{ Accounts: db.customers.length, Leads: db.leads.length }}>{(t) => t === 'Accounts' ? (
        <Card flush><Table name="accounts" rows={db.customers} onRow={(c) => nav(`/crm/${c.id}`)} filters={[{ label: 'Industry', value: (c) => c.industry }, { label: 'Type', value: (c) => c.type }, { label: 'Region', value: (c) => c.region }]}
          cols={[{ label: 'Account', value: (c) => c.name, render: (c) => <><b>{c.name}</b><br /><small className="muted">{c.id} · {c.city}</small></> }, { label: 'Industry', value: (c) => c.industry }, { label: 'Type', value: (c) => c.type }, { label: 'Owner', value: (c) => c.owner },
            { label: 'Projects', value: (c) => db.projects.filter((p) => p.customerId === c.id).length, num: true }, { label: 'Open enquiries', value: (c) => db.enquiries.filter((e) => e.customerId === c.id && !['Won', 'Lost'].includes(e.status)).length, num: true },
            ...(money ? [{ label: 'Order value', value: (c: typeof db.customers[number]) => sum(db.projects.filter((p) => p.customerId === c.id), (p) => p.value), render: (c: typeof db.customers[number]) => inr(sum(db.projects.filter((p) => p.customerId === c.id), (p) => p.value)), num: true }] : [])]} /></Card>
      ) : t === 'Leads' ? (
        <Card flush><Table name="leads" rows={db.leads} onRow={(l) => setOpen(l.id)} filters={[{ label: 'Status', value: (l) => l.status }, { label: 'Source', value: (l) => l.source }, { label: 'Product', value: (l) => PRODUCTS[l.product].short }]}
          cols={[{ label: 'Lead', value: (l) => l.company, render: (l) => <><b>{l.company}</b><br /><small className="muted">{l.id} · {l.application}</small></> }, { label: 'Product', value: (l) => PRODUCTS[l.product].short }, ...(money ? [{ label: 'Value', value: (l: typeof db.leads[number]) => l.value, render: (l: typeof db.leads[number]) => inr(l.value), num: true }] : []),
            { label: 'Next action', value: (l) => l.nextAction }, { label: 'Due', value: (l) => l.nextDue, render: (l) => <span className={l.nextDue < TODAY && !['Lost', 'Converted'].includes(l.status) ? 'bad-text' : ''}>{fmtDate(l.nextDue)}</span> }, { label: 'Status', value: (l) => l.status, render: (l) => <Badge>{l.status}</Badge> }]} /></Card>
      ) : (
        <div className="kanban">{(['New', 'Contacted', 'Qualified', 'Converted', 'Lost'] as const).map((s) => { const list = db.leads.filter((l) => l.status === s); return (
          <div key={s}><header><b>{s}</b><span>{list.length}{money && ` · ${inr(sum(list, (l) => l.value))}`}</span></header>
            {list.map((l) => <button key={l.id} onClick={() => setOpen(l.id)}><b>{l.company}</b><small>{PRODUCTS[l.product].short} · {l.application}</small><small>{money ? inr(l.value) + ' · ' : ''}decision {fmtDate(l.decisionDate)}</small></button>)}
            {!list.length && <p className="muted small">None</p>}</div>); })}</div>
      )}</Tabs>
      {lead && <Drawer title={lead.company} sub={`${lead.id} · ${lead.source}`} onClose={() => setOpen()}>
        <div className="btn-row"><Badge>{lead.status}</Badge>{lead.duplicateOf && <Badge t="warn">Possible duplicate of {lead.duplicateOf}</Badge>}</div>
        <KV items={[['Contact', lead.contact], ['Product', PRODUCTS[lead.product].name], ['Application', lead.application], ['Estimated value', money ? inr(lead.value) : 'Restricted'], ['Expected decision', fmtDate(lead.decisionDate)], ['Sales owner', lead.owner], ['Next action', lead.nextAction], ['Due', fmtDate(lead.nextDue)], ['Account', lead.customerId ? <Ref id={lead.customerId} /> : 'Not linked'], ['Enquiry', lead.enquiryId ? <Ref id={lead.enquiryId} /> : '—'], ...(lead.lostReason ? [['Lost reason', lead.lostReason] as [string, string]] : [])]} />
        <p>{lead.requirements}</p>
        <div className="btn-row">
          {lead.status === 'New' && <Btn perm="lead.edit" onClick={() => A.setLeadStatus(lead.id, 'Contacted')}>Mark contacted</Btn>}
          {['New', 'Contacted'].includes(lead.status) && <Btn perm="lead.edit" kind="primary" onClick={() => A.setLeadStatus(lead.id, 'Qualified')}>Qualify</Btn>}
          {lead.status === 'Qualified' && !lead.enquiryId && <Link className="btn primary" to={`/enquiries/new?customer=${lead.customerId ?? ''}&product=${lead.product}`}>Convert to technical enquiry</Link>}
          {!['Lost', 'Converted'].includes(lead.status) && <>
            <FormBtn perm="lead.edit" label="Log interaction" title="Log interaction" fields={[{ name: 'text', label: 'What happened', type: 'textarea', required: true }, { name: 'nextAction', label: 'Next action', required: true, value: lead.nextAction }, { name: 'nextDue', label: 'Due', type: 'date', required: true, value: addDays(TODAY, 4) }]} onSubmit={(v) => A.addInteraction(lead.id, v.text, v.nextAction, v.nextDue)} />
            <FormBtn perm="lead.edit" kind="danger" label="Mark lost" title="Close as lost" submit="Mark lost" fields={[{ name: 'reason', label: 'Lost-deal reason', type: 'select', options: db.master['Lost reasons'], required: true, full: true }]} onSubmit={(v) => A.setLeadStatus(lead.id, 'Lost', v.reason)} /></>}
        </div>
        <h4>Interaction history</h4>
        {lead.interactions.length ? <ol className="timeline">{lead.interactions.map((n) => <li key={n.text}><i /><div><b>{n.text}</b><small>{n.by} · {fmtDate(n.date)}</small></div></li>)}</ol> : <Empty title="No interactions logged" />}
      </Drawer>}
    </Page>
  );
}

export function Account() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const c = db.customers.find((x) => x.id === id);
  const brief = useSteps(['Reading authorised account records', 'Collecting open enquiries and proposals', 'Checking service and project status', 'Composing brief']);
  if (!c) return <Page title="Account not found"><Empty title="This account no longer exists" action={<Link className="btn" to="/crm">Back to CRM</Link>} /></Page>;
  const projects = db.projects.filter((p) => p.customerId === id), enquiries = db.enquiries.filter((e) => e.customerId === id), quotes = db.quotes.filter((q) => q.customerId === id), tickets = db.tickets.filter((t) => t.customerId === id), equip = db.equipment.filter((e) => e.customerId === id);
  const money = can('finance.view', user);
  const events = [
    ...enquiries.map((e) => ({ date: e.created, kind: 'Enquiry', text: e.application, ref: e.id })),
    ...enquiries.flatMap((e) => e.clarifications.map((q) => ({ date: q.date, kind: 'Clarification', text: q.text, ref: e.id }))),
    ...quotes.flatMap((q) => q.revisions.map((r) => ({ date: r.date, kind: 'Quotation revision', text: `Rev ${r.rev} — ${r.note}`, ref: q.id }))),
    ...quotes.filter((q) => q.po).map((q) => ({ date: q.po!.date, kind: 'Purchase order', text: q.po!.no, ref: q.id })),
    ...projects.flatMap((p) => db.activities.filter((a) => a.projectId === p.id && a.done).map((a) => ({ date: a.done!, kind: 'Project milestone', text: a.name, ref: a.id }))),
    ...projects.flatMap((p) => db.transmittals.filter((t) => t.projectId === p.id).map((t) => ({ date: t.date, kind: 'Document submission', text: t.docs.join(', '), ref: t.docs[0] }))),
    ...projects.flatMap((p) => p.notes.map((n) => ({ date: n.date, kind: n.kind, text: n.text, ref: p.id }))),
    ...db.shipments.filter((s) => s.dispatched && projects.some((p) => p.id === s.projectId)).map((s) => ({ date: s.dispatched!, kind: 'Dispatch', text: s.id, ref: s.id })),
    ...tickets.map((t) => ({ date: t.created, kind: 'Service case', text: t.title, ref: t.id })),
    ...equip.map((e) => ({ date: e.warrantyStart, kind: 'Warranty started', text: `${e.tag} until ${fmtDate(e.warrantyEnd)}`, ref: e.id })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const openEnq = enquiries.filter((e) => !['Won', 'Lost'].includes(e.status));
  const pending = projects.flatMap((p) => db.docs.filter((d) => d.projectId === p.id && latestRev(d).status === 'Submitted to Customer'));
  const openT = tickets.filter((t) => !['Closed', 'Resolved'].includes(t.status));
  const agenda = [...pending.map((d) => `Obtain decision on ${d.id} Rev ${latestRev(d).rev}`), ...projects.filter((p) => !p.closed && health(db, p).status !== 'On Track').map((p) => `Schedule recovery review for ${p.id}`), ...openEnq.map((e) => `Close technical inputs for ${e.id}`), ...quotes.filter((q) => q.status === 'Submitted').map((q) => `Commercial decision on ${q.id}`), ...openT.map((t) => `Update on service case ${t.id}`), ...(equip.length ? ['Review maintenance plan and spare requirements'] : [])];
  const briefSections: [string, string[]][] = [
    ['Customer and industry (from records)', [`${c.name} — ${c.industry}, ${c.type}, ${c.city}.`, `Contacts: ${c.contacts.map((k) => `${k.name} (${k.role})`).join(', ')}.`]],
    ['Previous and current projects in the demo database', projects.length ? projects.map((p) => `${p.id} ${p.name} — ${health(db, p).status}`) : ['None recorded.']],
    ['Open enquiries and proposals', [...openEnq.map((e) => `${e.id} ${e.application} — ${e.status}`), ...quotes.filter((q) => q.status === 'Submitted').map((q) => `${q.id} submitted ${fmtDate(q.submitted)}`)]],
    ['Pending customer decisions', pending.map((d) => `${d.id} Rev ${latestRev(d).rev} awaiting approval`)],
    ['Unresolved service matters', openT.map((t) => `${t.id} ${t.title} (${t.severity})`)],
    ['Suggested meeting agenda', agenda],
    ['Assumptions (not confirmed facts)', ['Customer priorities and budget cycle are not recorded and should be confirmed in the meeting.', ...(equip.some((e) => e.warrantyEnd < TODAY) ? ['An AMC or modernisation discussion may be welcome — inferred from expired warranty.'] : [])]],
  ];
  return (
    <Page crumbs={[['CRM', '/crm'], [c.name]]} title={c.name} sub={`${c.id} · ${c.industry} · ${c.city}, ${c.country}`}
      actions={<><FormBtn perm="lead.edit" label="Add task" title="Account follow-up" fields={[{ name: 'title', label: 'Action', required: true, full: true }, { name: 'due', label: 'Due', type: 'date', required: true, value: addDays(TODAY, 3) }]} onSubmit={(v) => A.addTask({ title: `${c.name}: ${v.title}`, owner: c.owner, due: v.due, priority: 'Medium', link: c.id })} /><Link className="btn primary" to={`/enquiries/new?customer=${c.id}`}><Plus size={15} />New enquiry</Link></>}>
      <div className="stats"><Stat label="Projects" value={projects.length} note={money ? inr(sum(projects, (p) => p.value)) : undefined} /><Stat label="Open enquiries" value={openEnq.length} /><Stat label="Pending decisions" value={pending.length} t={pending.length ? 'warn' : undefined} /><Stat label="Open service cases" value={openT.length} t={openT.length ? 'warn' : undefined} /><Stat label="Installed equipment" value={equip.length} /></div>
      <Tabs tabs={['Timeline', 'Profile', 'Records', 'Account brief']}>{(t) => t === 'Timeline' ? (
        <div className="split wide-left"><Card title="Unified account timeline">{events.length ? <ol className="timeline">{events.map((e, i) => <li key={i}><i /><div><b>{e.kind}: {e.text}</b><small>{fmtDate(e.date)} · <Ref id={e.ref} /></small></div></li>)}</ol> : <Empty title="No history yet" />}</Card><History ids={[c.id]} /></div>
      ) : t === 'Profile' ? (
        <div className="split"><Card title="Company"><KV items={[['Address', c.address], ['Territory', c.territory], ['GSTIN', c.gstin], ['Website', c.website], ['Account owner', c.owner], ['Customer type', c.type]]} /><p className="muted">{c.profile}</p><h4>Plant locations</h4>{c.plants.map((p) => <p key={p.id}><b>{p.name}</b> — {p.location}</p>)}</Card>
          <Card title="Contacts and responsibilities" flush><Table name="contacts" search={false} rows={c.contacts} cols={[{ label: 'Name', value: (k) => k.name }, { label: 'Responsibility', value: (k) => k.role }, { label: 'Email', value: (k) => k.email }, { label: 'Phone', value: (k) => k.phone }, { label: 'Prefers', value: (k) => k.pref }]} /></Card></div>
      ) : t === 'Records' ? (
        <Card flush><Table name="related records" rows={[...projects, ...enquiries, ...quotes, ...tickets, ...equip].map((r) => ({ id: r.id }))} cols={[{ label: 'Record', value: (r) => r.id, render: (r) => <Ref id={r.id} /> }, { label: 'Description', value: (r) => { const x: any = projects.find((k) => k.id === r.id) ?? enquiries.find((k) => k.id === r.id) ?? quotes.find((k) => k.id === r.id) ?? tickets.find((k) => k.id === r.id) ?? equip.find((k) => k.id === r.id); return x.name ?? x.application ?? x.title ?? x.model; } }]} /></Card>
      ) : (
        <Card title="Account Brief Generator" action={brief.done && <><Btn size="sm" icon={<Printer size={14} />} onClick={() => printReport(`Account brief — ${c.name}`, briefSections.map(([h, l]) => `<h2>${esc(h)}</h2><ul>${(l.length ? l : ['None recorded.']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join(''))}>Print</Btn><Btn size="sm" onClick={brief.reset}>Regenerate</Btn></>}>
          {brief.index < 0 && <Empty title="Prepare for a sales meeting" hint="Builds a concise brief from records you are authorised to see." action={<Btn kind="primary" icon={<Sparkles size={15} />} onClick={brief.start}>Generate account brief</Btn>} />}
          {brief.running && <><Steps s={brief} /><Spinner /></>}
          {brief.done && <Ai title={`Account brief · ${fmtStamp(TODAY)}`}>{briefSections.map(([h, l]) => <div key={h}><h5>{h}</h5>{l.length ? <ul>{l.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted">None recorded.</p>}</div>)}
            <p className="small muted">Open exceptions linked to this account: {activeExceptions(db).filter((e) => projects.some((p) => p.id === e.projectId)).length}</p></Ai>}
        </Card>
      )}</Tabs>
    </Page>
  );
}
