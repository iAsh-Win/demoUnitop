// Finance, reporting, automation centre, users, master data, audit and settings.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Pencil, Play, Plus, Printer, RotateCcw, Upload, X, Check } from 'lucide-react';
import { useDb, useStore, useUser, can, askConfirm, resetDemo, toast, PERMS, ROLE_NAMES } from '../store/store';
import * as A from '../store/actions';
import { quoteTotal } from '../store/actions';
import { completeness, dossier, finance, materialRadar, woState } from '../engine/analytics';
import { health, latestRev, poLateDays, poOpenQty, schedule } from '../engine/schedule';
import { addDays, diffDays, download, fmtDate, fmtStamp, htmlTable, inr, printReport, sum, toCsv, TODAY } from '../engine/core';
import { PRODUCTS, PRODUCT_KEYS } from '../engine/products';
import { info } from '../engine/records';
import type { RoleKey, Rule, TriggerKey } from '../data/types';
import { Badge, Btn, Card, Empty, FormBtn, KV, Page, Ref, Stat, Tabs, type FieldDef } from '../ui/kit';
import { Table } from '../ui/table';
import { HBars, Pairs } from '../ui/charts';
import { Restricted } from './commercial';
import { ProjectFinance } from './projects';

export function Finance() {
  const db = useDb(); const user = useUser(); const [pid, setPid] = useState('UA-DEMO-026');
  if (!can('finance.view', user)) return <Restricted title="Finance & Project Costing" />;
  const rows = db.projects.map((p) => ({ ...p, f: finance(db, p) }));
  const act = rows.filter((r) => !r.closed); const p = db.projects.find((x) => x.id === pid) ?? db.projects[0];
  const over = db.billing.filter((b) => b.status === 'Invoiced' && b.due < TODAY);
  return (
    <Page title="Finance & Project Profitability" sub="Budget, commitments, actuals, billing and margin early warning (references only — not a ledger)">
      <div className="stats"><Stat label="Active order value" value={inr(sum(act, (r) => r.value))} /><Stat label="Approved budget" value={inr(sum(act, (r) => r.budget))} /><Stat label="Actual + committed" value={inr(sum(act, (r) => r.f.actual + r.f.committed))} /><Stat label="Pending billing" value={inr(sum(db.billing.filter((b) => b.status === 'Pending'), (b) => b.amount))} /><Stat label="Overdue receivables" value={inr(sum(over, (b) => b.amount))} t={over.length ? 'bad' : 'good'} /><Stat label="Currency exposure" value="Nil" note="All demo orders in INR" /></div>
      <Tabs tabs={['Portfolio', 'Project costing', 'Receivables']}>{(t) => t === 'Portfolio' ? (<>
        <Card title="Margin: baseline vs current estimate" sub="Contribution margin %"><Pairs a="Baseline margin" b="Current estimate" max={36} data={act.map((r) => ({ label: r.id, a: r.f.baselineMarginPct, b: r.f.marginPct }))} /></Card>
        <Card flush><Table name="project profitability" rows={rows} onRow={(r) => { setPid(r.id); window.location.hash = '#/finance?tab=Project+costing'; }} cols={[{ label: 'Project', value: (r) => r.id, render: (r) => <Ref id={r.id} /> }, { label: 'Order value', value: (r) => r.value, render: (r) => inr(r.value), num: true }, { label: 'Budget', value: (r) => r.budget, render: (r) => inr(r.budget), num: true }, { label: 'Actual', value: (r) => r.f.actual, render: (r) => inr(r.f.actual), num: true }, { label: 'Committed', value: (r) => r.f.committed, render: (r) => inr(r.f.committed), num: true }, { label: 'EAC', value: (r) => r.f.eac, render: (r) => inr(r.f.eac), num: true }, { label: 'Variance %', value: (r) => r.f.variancePct, render: (r) => <span className={r.f.variancePct > db.settings.costVarianceThreshold ? 'bad-text' : ''}>{r.f.variancePct}%</span>, num: true }, { label: 'Margin %', value: (r) => r.f.marginPct, num: true }]} /></Card></>
      ) : t === 'Project costing' ? (<><div className="filterbar"><label>Project<select value={pid} onChange={(e) => setPid(e.target.value)}>{db.projects.map((x) => <option key={x.id}>{x.id}</option>)}</select></label></div><ProjectFinance p={p} /></>
      ) : <Card flush><Table name="receivables" rows={db.billing.filter((b) => b.status !== 'Paid')} filters={[{ label: 'State', value: (b) => (b.status === 'Invoiced' ? (b.due < TODAY ? 'Overdue' : 'Invoiced') : 'Pending') }]} cols={[{ label: 'Reference', value: (b) => b.id }, { label: 'Project', value: (b) => b.projectId, render: (b) => <Ref id={b.projectId} /> }, { label: 'Milestone', value: (b) => b.milestone }, { label: 'Amount', value: (b) => b.amount, render: (b) => inr(b.amount), num: true }, { label: 'Due', value: (b) => b.due, render: (b) => fmtDate(b.due) }, { label: 'Ageing (d)', value: (b) => Math.max(0, diffDays(TODAY, b.due)), num: true }, { label: 'State', value: (b) => b.status, render: (b) => <Badge>{b.status === 'Invoiced' && b.due < TODAY ? 'Overdue' : b.status}</Badge> }, { label: '', value: () => '', render: (b) => <Btn size="sm" perm="finance.edit" onClick={() => A.invoiceStep(b.id)}>{b.status === 'Pending' ? 'Invoice' : 'Receipt'}</Btn> }]} /></Card>}</Tabs>
    </Page>
  );
}

interface Report { title: string; head: string[]; rows: (string | number)[][]; chart?: [string, number][]; unit?: string }

export function Reports() {
  const db = useDb(); const user = useUser(); const nav = useNavigate();
  const [f, setF] = useState({ product: '', customer: '', factory: '', from: '2026-01-01', to: '2027-06-30' });
  const [drill, setDrill] = useState('');
  const money = can('finance.view', user);
  const projects = db.projects.filter((p) => (!f.product || p.product === f.product) && (!f.customer || p.customerId === f.customer) && (!f.factory || p.factory === f.factory));
  const pids = new Set(projects.map((p) => p.id));
  const within = (d: string) => d >= f.from && d <= f.to;
  const enq = db.enquiries.filter((e) => (!f.product || e.product === f.product) && (!f.customer || e.customerId === f.customer) && within(e.created));
  const quotes = db.quotes.filter((q) => (!f.product || q.product === f.product) && (!f.customer || q.customerId === f.customer) && within(q.revisions[0].date));
  const leads = db.leads.filter((l) => (!f.product || l.product === f.product) && (!f.customer || l.customerId === f.customer) && within(l.created));
  const cn = (id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
  const sn = (id: string) => db.suppliers.find((c) => c.id === id)?.name ?? id;
  const nodes = projects.flatMap((p) => schedule(db, p.id)).filter((n) => within(n.end));
  const pos = db.pos.filter((p) => pids.has(p.projectId) && within(p.date));
  const wos = db.workOrders.filter((w) => pids.has(w.projectId) && within(w.start));
  const insp = db.inspections.filter((i) => pids.has(i.projectId) && within(i.date));
  const tickets = db.tickets.filter((t) => (!f.customer || t.customerId === f.customer) && (!f.product || db.equipment.find((e) => e.id === t.equipmentId)?.category === f.product) && within(t.created));
  const count = <T,>(l: T[], k: (x: T) => string) => Object.entries(l.reduce((m, x) => { m[k(x)] = (m[k(x)] ?? 0) + 1; return m; }, {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);

  const REPORTS: Record<string, Report[]> = {
    Commercial: [
      { title: 'Enquiry conversion', head: ['Enquiry', 'Customer', 'Product', 'Status', 'Received'], rows: enq.map((e) => [e.id, cn(e.customerId), PRODUCTS[e.product].short, e.status, e.created]), chart: count(enq, (e) => e.status) },
      { title: 'Proposal win / loss', head: ['Quotation', 'Customer', 'Status', 'Value', 'Lost reason'], rows: quotes.map((q) => [q.id, cn(q.customerId), q.status, money ? quoteTotal(q.revisions[q.revisions.length - 1]) : 'Restricted', q.lostReason ?? '']), chart: count(quotes, (q) => q.status) },
      { title: 'Pipeline forecast by product', head: ['Lead', 'Company', 'Product', 'Status', 'Value'], rows: leads.map((l) => [l.id, l.company, PRODUCTS[l.product].short, l.status, money ? l.value : 'Restricted']), chart: Object.entries(leads.filter((l) => !['Lost', 'Converted'].includes(l.status)).reduce((m, l) => { const k = PRODUCTS[l.product].short; m[k] = (m[k] ?? 0) + (money ? l.value : 1); return m; }, {} as Record<string, number>)), unit: money ? 'inr' : undefined },
      { title: 'Sales by industry', head: ['Project', 'Customer', 'Industry', 'Value'], rows: projects.map((p) => [p.id, cn(p.customerId), db.customers.find((c) => c.id === p.customerId)?.industry ?? '', money ? p.value : 'Restricted']), chart: count(projects, (p) => db.customers.find((c) => c.id === p.customerId)?.industry ?? '') },
      { title: 'Follow-up performance', head: ['Lead', 'Next action', 'Due', 'State'], rows: leads.filter((l) => !['Lost', 'Converted'].includes(l.status)).map((l) => [l.id, l.nextAction, l.nextDue, l.nextDue < TODAY ? 'Overdue' : 'On time']) },
    ],
    Project: [
      { title: 'Schedule variance (days)', head: ['Activity', 'Project', 'Baseline', 'Forecast', 'Slip'], rows: nodes.filter((n) => n.slip > 0 && !n.doneOn).map((n) => [n.id, n.projectId, n.end, n.forecast, n.slip]), chart: projects.map((p) => [p.id, health(db, p).dispatchSlip] as [string, number]) },
      { title: 'Milestone adherence', head: ['Milestone', 'Project', 'Name', 'Status'], rows: nodes.filter((n) => n.milestone).map((n) => [n.id, n.projectId, n.name, n.status]), chart: count(nodes.filter((n) => n.milestone), (n) => n.status) },
      { title: 'Open risks', head: ['Risk', 'Project', 'Title', 'Probability', 'Impact', 'Owner'], rows: db.risks.filter((r) => pids.has(r.projectId) && r.status === 'Open').map((r) => [r.id, r.projectId, r.title, r.probability, r.impact, r.owner]) },
      { title: 'Customer approval delays', head: ['Document', 'Project', 'Submitted', 'Days waiting'], rows: db.docs.filter((d) => pids.has(d.projectId) && latestRev(d).status === 'Submitted to Customer').map((d) => [d.id, d.projectId, latestRev(d).submitted!, diffDays(TODAY, latestRev(d).submitted!)]) },
      { title: 'Change request impact', head: ['Change', 'Project', 'Title', 'Cost', 'Days', 'Status'], rows: db.changes.filter((c) => pids.has(c.projectId)).map((c) => [c.id, c.projectId, c.title, money ? c.cost : 'Restricted', c.days, c.status]) },
    ],
    Procurement: [
      { title: 'Supplier on-time delivery %', head: ['Supplier', 'Name', 'On-time %', 'Rejection %'], rows: db.suppliers.filter((s) => s.onTime).map((s) => [s.id, s.name, s.onTime, s.rejection]), chart: db.suppliers.filter((s) => s.onTime).map((s) => [s.name, s.onTime]) },
      { title: 'Purchase cost variance', head: ['PO', 'Item', 'Ordered rate', 'BOM rate', 'Variance'], rows: pos.flatMap((p) => p.lines.map((l) => { const b = db.bom.find((x) => x.id === l.bomId); return [p.id, l.description, l.price, b?.unitCost ?? l.price, (l.price - (b?.unitCost ?? l.price)) * l.qty]; })) },
      { title: 'Open purchase orders', head: ['PO', 'Supplier', 'Open qty', 'Promised', 'Days late'], rows: pos.filter((p) => poOpenQty(p)).map((p) => [p.id, sn(p.supplierId), poOpenQty(p), p.promised, poLateDays(p)]) },
      { title: 'Critical shortages', head: ['BOM item', 'Project', 'Material', 'Status'], rows: materialRadar(db).filter((m) => pids.has(m.projectId) && ['Shortage', 'Late Supply'].includes(m.status)).map((m) => [m.id, m.projectId, m.description, m.status]) },
      { title: 'Supplier rejection history', head: ['Lot', 'Supplier', 'Material', 'Status'], rows: db.batches.filter((b) => pids.has(b.projectId)).map((b) => [b.id, sn(b.supplierId), b.item, b.status]), chart: db.suppliers.filter((s) => s.rejection).map((s) => [s.name, s.rejection]) },
    ],
    Manufacturing: [
      { title: 'Work-order progress %', head: ['Work order', 'Equipment', 'Status', 'Done ops', 'Total ops'], rows: wos.map((w) => [w.id, w.equipment, woState(db, w).display, w.operations.filter((o) => o.status === 'Done').length, w.operations.length]), chart: wos.map((w) => [w.id, Math.round((w.operations.filter((o) => o.status === 'Done').length / w.operations.length) * 100)]) },
      { title: 'Work-in-progress ageing (days)', head: ['Work order', 'Started', 'Age'], rows: wos.filter((w) => w.status !== 'Complete' && w.start <= TODAY).map((w) => [w.id, w.start, diffDays(TODAY, w.start)]) },
      { title: 'Planned vs actual hours', head: ['Work order', 'Operation', 'Planned h', 'Actual h'], rows: wos.flatMap((w) => w.operations.filter((o) => o.actualHours).map((o) => [w.id, o.name, o.plannedHours, o.actualHours])) },
      { title: 'Rework and scrap', head: ['Work order', 'Scrap kg'], rows: wos.map((w) => [w.id, w.scrapKg]), chart: wos.map((w) => [w.id, w.scrapKg]) },
    ],
    Quality: [
      { title: 'Inspection pass / fail', head: ['Inspection', 'Project', 'Title', 'Status'], rows: insp.map((i) => [i.id, i.projectId, i.title, i.status]), chart: count(insp, (i) => i.status) },
      { title: 'Open NCRs & corrective action ageing', head: ['NCR', 'Project', 'Title', 'Status', 'Overdue days'], rows: db.ncrs.filter((n) => pids.has(n.projectId) && n.status !== 'Closed').map((n) => [n.id, n.projectId, n.title, n.status, Math.max(0, diffDays(TODAY, n.due))]) },
      { title: 'Dossier completeness %', head: ['Project', 'Complete', 'Total', 'Score'], rows: projects.map((p) => { const d = dossier(db, p.id); return [p.id, d.done, d.total, d.score]; }).filter((r) => r[2]), chart: projects.filter((p) => dossier(db, p.id).total).map((p) => [p.id, dossier(db, p.id).score]) },
      { title: 'Release readiness', head: ['Project', 'Quality release', 'Open dossier items'], rows: projects.filter((p) => !p.closed).map((p) => [p.id, p.qualityRelease ? 'Issued' : 'Pending', dossier(db, p.id).items.filter((i) => !i.ok).length]) },
    ],
    Service: [
      { title: 'Open cases', head: ['Ticket', 'Customer', 'Severity', 'Status'], rows: tickets.filter((t) => t.status !== 'Closed').map((t) => [t.id, cn(t.customerId), t.severity, t.status]), chart: count(tickets, (t) => t.severity) },
      { title: 'Response and resolution time (days)', head: ['Ticket', 'Response', 'Resolution'], rows: tickets.map((t) => [t.id, t.firstResponse ? diffDays(t.firstResponse, t.created) : '—', t.resolvedOn ? diffDays(t.resolvedOn, t.created) : '—']) },
      { title: 'Repeat breakdowns', head: ['Equipment', 'Tickets'], rows: count(tickets, (t) => t.equipmentId).filter(([, n]) => n > 1) },
      { title: 'Warranty parts cost', head: ['Ticket', 'Parts value'], rows: tickets.filter((t) => t.warranty).map((t) => [t.id, sum(t.parts, (p) => p.qty * (db.spares.find((s) => s.id === p.partId)?.price ?? 0))]) },
      { title: 'AMC renewal pipeline', head: ['Contract', 'Customer', 'Ends', 'Value'], rows: db.amcs.filter((a) => (!f.customer || a.customerId === f.customer) && a.end <= addDays(TODAY, 120)).map((a) => [a.id, cn(a.customerId), a.end, money ? a.value : 'Restricted']) },
    ],
  };
  const sel = (k: keyof typeof f, label: string, opts: [string, string][]) => <label>{label}<select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  return (
    <Page title="Reports & Analytics" sub="Every aggregate drills down to supporting records · exportable as CSV or print/PDF">
      <div className="filterbar">{sel('product', 'Product', PRODUCT_KEYS.map((k) => [k, PRODUCTS[k].short]))}{sel('customer', 'Customer', db.customers.filter((c) => !c.duplicateFlag).map((c) => [c.id, c.name]))}{sel('factory', 'Factory', db.master.Factories.map((x) => [x, x]))}<label>From<input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label><label>To<input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label><Btn kind="ghost" onClick={() => { setF({ product: '', customer: '', factory: '', from: '2026-01-01', to: '2027-06-30' }); setDrill(''); }}>Reset</Btn></div>
      <Tabs tabs={Object.keys(REPORTS)}>{(t) => <>{REPORTS[t].map((r) => { const picked = drill.startsWith(r.title + '|') ? drill.split('|')[1] : ''; const rows = picked ? r.rows.filter((row) => row.some((c) => String(c) === picked)) : r.rows; const shown = rows.length ? rows : r.rows; return (
        <Card key={r.title} title={r.title} sub={`${shown.length} supporting record(s)${picked ? ` · filtered by ${picked}` : ''}`} action={<>{picked && <Btn size="sm" kind="ghost" onClick={() => setDrill('')}>Clear drill-down</Btn>}<Btn size="sm" icon={<Download size={13} />} onClick={() => download(r.title.replace(/\W+/g, '-') + '-demo.csv', toCsv([r.head, ...shown]), 'text/csv')}>CSV</Btn><Btn size="sm" icon={<Printer size={13} />} onClick={() => printReport(r.title, htmlTable(r.head, shown))}>PDF</Btn></>}>
          <div className={r.chart ? 'split report' : ''}>{r.chart && (r.chart.length ? <HBars data={r.chart.map(([label, value]) => ({ label, value }))} format={r.unit === 'inr' ? inr : String} onPick={(k) => setDrill(`${r.title}|${k}`)} /> : <Empty title="No data" />)}
            <div className="mini-table">{!shown.length ? <Empty title="No records for these filters" /> : <table><thead><tr>{r.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{shown.slice(0, 12).map((row, i) => <tr key={i} className="click" onClick={() => { const x = row.map((c) => info(db, String(c))).find(Boolean); if (x) nav(x.to); }}>{row.map((c, k) => <td key={k}>{typeof c === 'number' && /value|rate|variance|cost/i.test(r.head[k]) ? inr(c) : /^\d{4}-\d\d-\d\d$/.test(String(c)) ? fmtDate(String(c)) : c}</td>)}</tr>)}</tbody></table>}{shown.length > 12 && <p className="muted small">First 12 shown — export for all {shown.length}.</p>}</div></div>
        </Card>); })}<p className="muted small">{t === 'Commercial' ? `Technical completeness across open enquiries: ${Math.round(sum(enq, (e) => completeness(e).score) / (enq.length || 1))}% average.` : ''}</p></>}</Tabs>
    </Page>
  );
}

const TRIGGERS: [TriggerKey, string][] = [['po_overdue', 'Purchase order overdue'], ['drawing_sla', 'Drawing approval beyond SLA'], ['cert_pending', 'Certificate pending beyond SLA'], ['material_shortage', 'Uncovered material demand'], ['dispatch_slip', 'Dispatch forecast beyond plan'], ['quote_expiry', 'Quotation near expiry'], ['lead_followup', 'Lead follow-up overdue'], ['enquiry_incomplete', 'Enquiry incomplete'], ['ncr_overdue', 'Corrective action overdue'], ['ticket_escalate', 'High severity ticket'], ['warranty_expiry', 'Warranty near expiry'], ['amc_renewal', 'AMC renewal due'], ['maintenance_due', 'Maintenance due'], ['low_spare', 'Spare below reorder level'], ['receivable', 'Receivable overdue'], ['cost_variance', 'Cost variance above threshold']];

export function Automation() {
  const db = useDb();
  const owners = db.users.filter((u) => u.active && !['customer', 'supplier'].includes(u.role)).map((u) => u.name);
  const cats = ['Sales', 'Engineering', 'Procurement', 'Manufacturing', 'Quality', 'Delivery and service'];
  const fields = (r?: Rule): FieldDef[] => [{ name: 'name', label: 'Rule name', required: true, full: true, value: r?.name },
    ...(!r ? [{ name: 'category', label: 'Category', type: 'select' as const, options: cats, required: true }, { name: 'trigger', label: 'Trigger', type: 'select' as const, options: TRIGGERS, required: true }] : []),
    { name: 'conditions', label: 'Conditions', type: 'textarea', required: true, value: r?.conditions }, { name: 'action', label: 'Action', type: 'textarea', required: true, value: r?.action }, { name: 'owner', label: 'Responsible owner', type: 'select', options: owners, required: true, value: r?.owner }, { name: 'escalationDays', label: 'Escalation interval (days)', type: 'number', min: 1, required: true, value: r ? String(r.escalationDays) : '3' }, { name: 'channel', label: 'Notification channel', type: 'select', options: ['In-app + email (simulated)', 'In-app only'], required: true, value: r?.channel ?? 'In-app only' }];
  const label = (t: TriggerKey) => TRIGGERS.find((x) => x[0] === t)?.[1] ?? `Event: ${t.replace('event_', '').replace('_', ' ')}`;
  return (
    <Page title="Workflow Automation Center" sub="Business rules with triggers, conditions, actions, owners, escalation and an execution log" actions={<FormBtn perm="rule.edit" kind="primary" icon={<Plus size={15} />} label="New rule" title="Create automation rule" wide fields={fields()} onSubmit={(v) => A.saveRule(null, v)} />}>
      <div className="stats"><Stat label="Rules" value={db.rules.length} /><Stat label="Enabled" value={db.rules.filter((r) => r.enabled).length} t="good" /><Stat label="Executions logged" value={db.ruleLog.length} /><Stat label="Automation tasks open" value={db.tasks.filter((t) => t.source === 'Automation' && t.status === 'Open').length} /></div>
      <Tabs tabs={['Rules', 'Execution log', 'Cross-module workflows']}>{(t) => t === 'Rules' ? <>{cats.map((c) => { const list = db.rules.filter((r) => r.category === c); return !!list.length && <section key={c} className="rule-group"><h2>{c}</h2>{list.map((r) => <details key={r.id} className={`rule ${r.enabled ? '' : 'off'}`}><summary><button role="switch" aria-checked={r.enabled} aria-label={`Enable ${r.name}`} className="switch" onClick={(e) => { e.preventDefault(); A.toggleRule(r.id); }}><i /></button><span><b>{r.name}</b><small>When {label(r.trigger).toLowerCase()} → {r.action}</small></span><em>{db.ruleLog.filter((l) => l.ruleId === r.id).length} run(s)</em></summary>
        <KV cols={3} items={[['Rule', r.id], ['Trigger', label(r.trigger)], ['Conditions', r.conditions], ['Action', r.action], ['Responsible owner', r.owner], ['Notification channel', r.channel], ['Escalation interval', `${r.escalationDays} day(s)`], ['Approval requirement', r.approval], ['Failure handling', r.failure]]} />
        <div className="btn-row"><Btn size="sm" perm="rule.edit" icon={<Play size={13} />} onClick={() => A.runNow(r.id)}>Run now</Btn><FormBtn size="sm" perm="rule.edit" icon={<Pencil size={13} />} label="Edit" title={`Edit ${r.id}`} wide fields={fields(r)} onSubmit={(v) => A.saveRule(r.id, v)} /></div></details>)}</section>; })}</>
        : t === 'Execution log' ? <Card flush><Table name="rule executions" page={15} rows={db.ruleLog} empty="No executions yet" filters={[{ label: 'Result', value: (l) => l.result }, { label: 'Rule', value: (l) => db.rules.find((r) => r.id === l.ruleId)?.name ?? l.ruleId }]} cols={[{ label: 'When', value: (l) => l.at, render: (l) => fmtStamp(l.at) }, { label: 'Rule', value: (l) => db.rules.find((r) => r.id === l.ruleId)?.name ?? l.ruleId }, { label: 'Affected records', value: (l) => l.records.join(' '), render: (l) => l.records.filter(Boolean).map((x) => <span key={x}><Ref id={x} /> </span>) }, { label: 'Detail', value: (l) => l.detail }, { label: 'Result', value: (l) => l.result, render: (l) => <Badge>{l.result}</Badge> }]} /></Card>
          : <div className="col">{([['A · Enquiry to quotation', ['Enquiry', 'CRM record', 'Product form', 'Extraction', 'Missing-data check', 'Engineering review', 'Feasibility', 'Quotation', 'Approval', 'Submission'], '/enquiries'], ['B · Order to manufacturing', ['Approved offer', 'PO review', 'Project', 'Milestones', 'Drawings', 'BOM', 'Material demand', 'Purchase orders', 'Receipt', 'Work orders'], '/proposals'], ['C · Manufacturing to dispatch', ['Work order', 'Material issue', 'Fabrication', 'Assembly', 'Inspections', 'Test records', 'Quality release', 'Packing', 'Authorisation', 'Delivery'], '/manufacturing'], ['D · Commissioning to service', ['Dispatch', 'Site readiness', 'Installation', 'Commissioning', 'Acceptance', 'Passport', 'Warranty', 'Maintenance', 'Ticket', 'History'], '/commissioning'], ['E · Risk to resolution', ['Trigger', 'Linked records', 'Owner', 'Notification', 'Corrective action', 'Management view', 'Resolution'], '/alerts']] as const).map(([name, steps, to]) => <Card key={name} title={`Workflow ${name}`} action={<a className="link" href={`#${to}`}>Open →</a>}><ol className="flow">{steps.map((s) => <li key={s}>{s}</li>)}</ol></Card>)}</div>}</Tabs>
    </Page>
  );
}

export function Users() {
  const db = useDb(); const roles = Object.keys(ROLE_NAMES) as RoleKey[];
  return (
    <Page title="Users & Permissions" sub="Role-based access, approval authority and data isolation" actions={<FormBtn perm="user.manage" kind="primary" icon={<Plus size={15} />} label="Add user" title="Add user" fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'role', label: 'Role', type: 'select', options: roles.filter((r) => !['customer', 'supplier'].includes(r)).map((r) => [r, ROLE_NAMES[r]]), required: true }, { name: 'title', label: 'Job title', required: true }]} onSubmit={(v) => A.addUser(v)} />}>
      <Tabs tabs={['Users', 'Permission matrix', 'Security controls']}>{(t) => t === 'Users' ? <Card flush><Table name="users" page={20} rows={db.users} filters={[{ label: 'Role', value: (u) => ROLE_NAMES[u.role] }]} cols={[{ label: 'User', value: (u) => u.name, render: (u) => <><b>{u.name}</b><br /><small className="muted">{u.email}</small></> }, { label: 'Title', value: (u) => u.title }, { label: 'Role', value: (u) => ROLE_NAMES[u.role] }, { label: 'Approval limit', value: (u) => u.approvalLimit ?? 0, render: (u) => u.approvalLimit ? inr(u.approvalLimit) : '—', num: true }, { label: 'Organisation scope', value: (u) => u.orgId ?? 'Internal', render: (u) => u.orgId ? <Ref id={u.orgId} /> : 'Internal' }, { label: 'State', value: (u) => (u.active ? 'Active' : 'Inactive'), render: (u) => <Badge t={u.active ? 'good' : 'mute'}>{u.active ? 'Active' : 'Inactive'}</Badge> }, { label: '', value: () => '', render: (u) => <Btn size="sm" perm="user.manage" onClick={() => askConfirm({ title: `${u.active ? 'Deactivate' : 'Activate'} ${u.name}?`, body: u.active ? 'The user loses all permissions immediately.' : 'Permissions are restored.', danger: u.active, confirm: u.active ? 'Deactivate' : 'Activate', onConfirm: () => A.toggleUser(u.id) })}>{u.active ? 'Deactivate' : 'Activate'}</Btn> }]} /></Card>
        : t === 'Permission matrix' ? <Card flush><div className="table-scroll"><table className="matrix"><thead><tr><th>Permission</th>{roles.map((r) => <th key={r}><span>{ROLE_NAMES[r]}</span></th>)}</tr></thead><tbody>{Object.entries(PERMS).map(([k, p]) => <tr key={k}><td>{p.label}</td>{roles.map((r) => <td key={r} className={p.roles.includes(r) ? 'yes' : ''}>{p.roles.includes(r) ? <Check size={14} aria-label="Allowed" /> : <span aria-label="Not allowed">·</span>}</td>)}</tr>)}</tbody></table></div></Card>
          : <div className="split">{[['Data isolation', 'Customer and supplier users see only their own organisation’s portal records. Cost sheets, competing quotations and other customers’ data are never rendered for them.'], ['Approval authority', `Quotations above ${inr(db.settings.quoteApprovalLimit)} route to the Director. Engineering, quality and dispatch approvals are role-bound and checked in the action layer.`], ['Restricted banking data', 'Supplier banking details are visible to finance authority only.'], ['Audit', 'Each change records user, action, time, record and before/after values where relevant.'], ['Production note', 'This frontend demo simulates sign-in. A production system needs server-side authentication, session management, authorisation, backups and restoration procedures.']].map(([h, b]) => <Card key={h} title={h}><p>{b}</p></Card>)}</div>}</Tabs>
    </Page>
  );
}

export function MasterData() {
  const db = useDb(); const [add, setAdd] = useState<Record<string, string>>({});
  const s = db.settings;
  return (
    <Page title="Master Data & Configuration" sub="Lists, thresholds and product templates used across the platform">
      <Tabs tabs={['Lists', 'Rules & thresholds', 'Product intake templates']}>{(t) => t === 'Lists' ? <div className="split">{Object.entries(db.master).map(([name, values]) => <Card key={name} title={name} sub={`${values.length} values`}><div className="chips">{values.map((v) => <span key={v} className="chip">{v}<button aria-label={`Remove ${v}`} onClick={() => askConfirm({ title: `Remove "${v}"?`, body: `It will no longer be selectable in ${name}. Existing records keep their value.`, danger: true, confirm: 'Remove', onConfirm: () => A.masterRemove(name, v) })}><X size={12} /></button></span>)}</div><form className="inline-add" onSubmit={(e) => { e.preventDefault(); if (A.masterAdd(name, add[name] ?? '')) setAdd({ ...add, [name]: '' }); }}><input aria-label={`New value for ${name}`} placeholder="Add value" value={add[name] ?? ''} onChange={(e) => setAdd({ ...add, [name]: e.target.value })} /><Btn type="submit" size="sm" perm="master.edit">Add</Btn></form></Card>)}</div>
        : t === 'Rules & thresholds' ? <Card title="Configurable thresholds" action={<FormBtn perm="master.edit" kind="primary" label="Edit settings" title="System thresholds" fields={[{ name: 'slaDrawingDays', label: 'Drawing approval SLA (days)', type: 'number', min: 1, required: true, value: String(s.slaDrawingDays) }, { name: 'slaCertDays', label: 'Certificate verification SLA (days)', type: 'number', min: 1, required: true, value: String(s.slaCertDays) }, { name: 'costVarianceThreshold', label: 'Cost variance threshold (%)', type: 'number', required: true, value: String(s.costVarianceThreshold) }, { name: 'quoteApprovalLimit', label: 'Director approval above (₹)', type: 'number', min: 1, required: true, value: String(s.quoteApprovalLimit) }, { name: 'leadSlaDays', label: 'Lead response SLA (days)', type: 'number', min: 1, required: true, value: String(s.leadSlaDays) }]} onSubmit={(v) => A.saveSettings(v)} />}><KV items={[['Drawing approval SLA', `${s.slaDrawingDays} days`], ['Certificate verification SLA', `${s.slaCertDays} days`], ['Cost variance threshold', `${s.costVarianceThreshold}%`], ['Director approval above', inr(s.quoteApprovalLimit)], ['Lead response SLA', `${s.leadSlaDays} days`], ['Demo reference date', fmtDate(TODAY)]]} /></Card>
          : <Card flush><Table name="product templates" rows={PRODUCT_KEYS.map((k) => ({ ...PRODUCTS[k], id: k }))} cols={[{ label: 'Product', value: (p) => p.name }, { label: 'Fields', value: (p) => p.fields.length, num: true }, { label: 'Mandatory', value: (p) => p.fields.filter((f) => f.req).length, num: true }, { label: 'Required documents', value: (p) => p.docs.join(', ') }, { label: 'Review queue', value: (p) => p.queue }, { label: '', value: () => '', render: (p) => <a className="link" href={`#/enquiries/new?product=${p.key}`}>Preview form →</a> }]} /></Card>}</Tabs>
    </Page>
  );
}

export function AuditPage() {
  const db = useDb(); const theme = useStore((s) => s.theme); const assist = useStore((s) => s.presenterAssist); const file = useRef<HTMLInputElement>(null);
  const restore = (f: File) => f.text().then((t) => { try { const d = JSON.parse(t); if (!d.projects || !d.audit || !d.users) throw 0; askConfirm({ title: 'Restore this backup?', body: 'All current demo records will be replaced by the backup file.', danger: true, confirm: 'Restore', onConfirm: () => { useStore.setState({ db: d }); toast('Backup restored'); } }); } catch { toast('That file is not a valid demo backup', 'error'); } });
  return (
    <Page title="Audit Trail & System Settings" sub="Who did what, when, on which record">
      <Tabs tabs={['Audit trail', 'System settings']}>{(t) => t === 'Audit trail' ? <Card flush><Table name="audit events" page={20} rows={[...db.audit].reverse()} filters={[{ label: 'User', value: (a) => a.user }]} cols={[{ label: 'Timestamp', value: (a) => a.at, render: (a) => fmtStamp(a.at) }, { label: 'User', value: (a) => a.user }, { label: 'Action', value: (a) => a.action }, { label: 'Record', value: (a) => a.record, render: (a) => <Ref id={a.record} /> }, { label: 'Before', value: (a) => (a.before ?? '').slice(0, 70) }, { label: 'After', value: (a) => (a.after ?? '').slice(0, 70) }]} /></Card>
        : <div className="split">
          <Card title="Appearance & presentation"><div className="seg">{(['light', 'dark'] as const).map((m) => <button key={m} className={theme === m ? 'on' : ''} onClick={() => useStore.setState({ theme: m })}>{m === 'light' ? 'Light' : 'Dark'}</button>)}</div>
            <label className="check-row"><input type="checkbox" checked={assist} onChange={() => useStore.setState({ presenterAssist: !assist })} /><span><b>Presenter assist</b><small>When an action is restricted, offer to switch to an authorised persona. Off = plain refusal.</small></span></label></Card>
          <Card title="Backup, restore and reset"><p>Demo records are saved in this browser only (local storage).</p><div className="btn-row"><Btn icon={<Download size={14} />} onClick={() => download('unitop-demo-backup.json', JSON.stringify(db), 'application/json')}>Download backup</Btn><input ref={file} type="file" hidden accept=".json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) restore(f); }} /><Btn icon={<Upload size={14} />} onClick={() => file.current?.click()}>Restore backup</Btn><Btn kind="danger" icon={<RotateCcw size={14} />} onClick={() => askConfirm({ title: 'Reset the demo scenario?', body: 'Every change made in this browser is discarded and the original illustrative data is restored.', danger: true, confirm: 'Reset demo', onConfirm: resetDemo })}>Reset demo data</Btn></div></Card>
          <Card title="Integrations (not connected)"><ul className="integrations">{['Email and calendar', 'Document storage', 'ERP / accounting', 'Inventory or manufacturing systems', 'Customer portal identity', 'Authorised plant data sources', 'Communication channels'].map((x) => <li key={x}><span>{x}</span><Badge t="mute">Not connected — design stage</Badge></li>)}</ul></Card>
          <Card title="Session"><KV items={[['Session type', 'Simulated sign-in'], ['Storage', 'Browser local storage'], ['Audit events', db.audit.length], ['Data classification', 'Synthetic demo data']]} /></Card></div>}</Tabs>
    </Page>
  );
}
