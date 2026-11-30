import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, UserPlus, Check, ChevronDown, FileText, Sparkles, Briefcase, HeartPulse, TriangleAlert, Siren, ArrowUpRight,
  Inbox, Microscope, FileSignature, Percent, IndianRupee, TrendingUp, PhoneMissed, CircleCheck, CircleAlert, CalendarClock, UserCheck, PackageX, DraftingCompass,
  Hammer, Boxes, Truck, ShieldAlert, ClipboardCheck, PackageCheck, Send, HardHat, ListChecks, Headset, ShieldCheck, Wallet, Layers, Receipt, Clock4, Scale,
  type LucideIcon } from 'lucide-react';
import { useDb, useUser, can, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { activeExceptions, exceptions, finance, dispatchChecks, materialRadar, woState, type Exception } from '../engine/analytics';
import { health, latestRev, poLateDays, poOpenQty, schedule } from '../engine/schedule';
import { addDays, diffDays, download, esc, fmtDate, fmtStamp, htmlTable, inr, printReport, sum, toCsv, TODAY } from '../engine/core';
import { info } from '../engine/records';
import { PRODUCTS, PRODUCT_KEYS } from '../engine/products';
import { Badge, Btn, Card, Drawer, Empty, FormBtn, Page, Progress, Ref, Tabs, useDrawer } from '../ui/kit';
import { Table } from '../ui/table';
import { Solar } from '../ui/solar';
import { HBars, Pairs, StackBar } from '../ui/charts';

const sevIcon = (sev: string) => (sev === 'High' ? 'siren' : sev === 'Medium' ? 'warning' : 'alerts');

/** What an exception says and what can be done about it — shared by the expandable row and the inbox detail pane. */
function ExceptionBody({ e }: { e: Exception }) {
  const db = useDb();
  const meta = db.alerts.find((a) => a.key === e.key);
  const owners = db.users.filter((u) => u.active && !['customer', 'supplier'].includes(u.role)).map((u) => u.name);
  return (<>
    <p>{e.detail}</p>
    {e.impact && <p className="impact"><b>Impact:</b> {e.impact}</p>}
    <p className="muted small">Evidence: <Ref id={e.ref} label={e.ref.replace('FIN-', 'Finance ')} />{e.projectId && <> · <Ref id={e.projectId} /></>} · open since {fmtDate(e.since)}</p>
    <h5>Recommended actions</h5>
    <ol className="actions-list">{e.actions.map((a) => { const r = info(db, a.ref); return <li key={a.label}>{r ? <Link to={r.to}>{a.label} <ArrowRight size={13} /></Link> : a.label}</li>; })}</ol>
    <div className="btn-row">
      {meta?.acknowledged ? <span className="stamp"><CheckCircle2 size={14} />Acknowledged by {meta.acknowledged.by}, {fmtStamp(meta.acknowledged.at)}</span> : <Btn size="sm" perm="alert.manage" icon={<Check size={14} />} onClick={() => A.ackAlert(e.key)}>Acknowledge</Btn>}
      <FormBtn size="sm" perm="alert.manage" icon={<UserPlus size={14} />} label="Assign owner" title="Assign exception owner" submit="Assign and create task" fields={[{ name: 'owner', label: 'Owner', type: 'select', options: owners, required: true, value: meta?.owner ?? e.owner, full: true }]} onSubmit={(v) => A.assignAlert(e.key, v.owner)} />
      <FormBtn size="sm" perm="alert.manage" label="Resolve" title="Resolve exception" submit="Resolve" fields={[{ name: 'note', label: 'Resolution note', type: 'textarea', required: true }]} intro={<p className="muted">The alert leaves the active queue and stays in history with your name and timestamp.</p>} onSubmit={(v) => A.resolveAlert(e.key, v.note)} />
    </div>
  </>);
}

/** Overview inbox: the same feed as a list on the left and the selected exception open on the right. */
export function ExceptionInbox({ limit = 6 }: { limit?: number }) {
  const db = useDb();
  const [sev, setSev] = useState('All'); const [area, setArea] = useState('All'); const [all, setAll] = useState(false); const [sel, setSel] = useState<string>();
  const base = activeExceptions(db);
  const list = base.filter((e) => (sev === 'All' || e.severity === sev) && (area === 'All' || e.area === area));
  const shown = all ? list : list.slice(0, limit);
  const cur = list.find((e) => e.key === sel) ?? shown[0];
  const meta = cur && db.alerts.find((a) => a.key === cur.key);
  return (
    <section className="inbox">
      <header className="inbox-h">
        <div><h2>Management exception feed</h2><p>Prioritised from live records and configured rules</p></div>
        <div className="chips">
          {['All', 'High', 'Medium', 'Low'].map((s) => <button key={s} className={sev === s ? 'on' : ''} onClick={() => { setSev(s); setSel(undefined); }}>{s}<span>{s === 'All' ? base.length : base.filter((e) => e.severity === s).length}</span></button>)}
          <select aria-label="Area" value={area} onChange={(e) => { setArea(e.target.value); setSel(undefined); }}><option value="All">All areas</option>{[...new Set(base.map((e) => e.area))].map((a) => <option key={a}>{a}</option>)}</select>
        </div>
        <Link to="/alerts" className="link">Alert centre <ArrowRight size={13} /></Link>
      </header>
      {!cur ? <Empty title="No exceptions match" hint="Nothing needs attention for this filter." /> : <div className="inbox-body">
        <ul className="inbox-list">
          {shown.map((e) => <li key={e.key}><button className={e.key === cur.key ? 'on' : ''} onClick={() => setSel(e.key)} aria-pressed={e.key === cur.key}>
            <span className={`ex-ic ${e.severity.toLowerCase()}`}><Solar name={sevIcon(e.severity)} size={16} /></span>
            <span className="ex-title"><b>{e.title}</b><small>{e.projectId ?? e.area} · {e.area}</small></span>
            <i className={`dot ${e.severity === 'High' ? 'bad' : e.severity === 'Medium' ? 'warn' : 'info'}`} />
          </button></li>)}
          {list.length > limit && <li><button className="inbox-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length} exceptions`}</button></li>}
        </ul>
        <article key={cur.key} className="inbox-detail">
          <div className="inbox-meta"><span className={`sev ${cur.severity.toLowerCase()}`}>{cur.severity}</span><span>{cur.area}</span><span>Owner: {meta?.owner ?? cur.owner}</span>{meta?.acknowledged && <span>Acknowledged</span>}</div>
          <h3>{cur.title}</h3>
          <ExceptionBody e={cur} />
        </article>
      </div>}
    </section>
  );
}

export function ExceptionItem({ e, startOpen }: { e: Exception; startOpen?: boolean }) {
  const db = useDb(); const [open, setOpen] = useState(!!startOpen);
  const meta = db.alerts.find((a) => a.key === e.key);
  return (
    <article className={`exception ${e.severity.toLowerCase()} ${open ? 'open' : ''}`}>
      <button className="ex-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`ex-ic ${e.severity.toLowerCase()}`}><Solar name={sevIcon(e.severity)} size={17} /></span>
        <span className="ex-title"><b>{e.title}</b><small>{e.projectId ?? e.area} · {e.area} · Owner: {meta?.owner ?? e.owner}{meta?.acknowledged ? ' · Acknowledged' : ''}</small></span>
        <span className={`sev ${e.severity.toLowerCase()}`}>{e.severity}</span>
        <ChevronDown size={16} />
      </button>
      {open && <div className="ex-body"><ExceptionBody e={e} /></div>}
    </article>
  );
}

export function ExceptionFeed({ limit, projectId, openKey }: { limit?: number; projectId?: string; openKey?: string }) {
  const db = useDb();
  const [sev, setSev] = useState('All'); const [area, setArea] = useState('All'); const [all, setAll] = useState(false);
  const base = activeExceptions(db).filter((e) => !projectId || e.projectId === projectId);
  let list = base.filter((e) => (sev === 'All' || e.severity === sev) && (area === 'All' || e.area === area));
  if (openKey) list = [...list].sort((a) => (a.key === openKey ? -1 : 0));
  const shown = limit && !all ? list.slice(0, limit) : list;
  return (
    <div>
      <div className="chips">
        {['All', 'High', 'Medium', 'Low'].map((s) => <button key={s} className={sev === s ? 'on' : ''} onClick={() => setSev(s)}>{s}<span>{s === 'All' ? base.length : base.filter((e) => e.severity === s).length}</span></button>)}
        <select aria-label="Area" value={area} onChange={(e) => setArea(e.target.value)}><option value="All">All areas</option>{[...new Set(base.map((e) => e.area))].map((a) => <option key={a}>{a}</option>)}</select>
      </div>
      {!shown.length ? <Empty title="No exceptions match" hint="Nothing needs attention for this filter." /> : shown.map((e, i) => <ExceptionItem key={e.key} e={e} startOpen={e.key === openKey || (i === 0 && !!limit)} />)}
      {limit && list.length > limit && <Btn kind="ghost" size="sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length} exceptions`}</Btn>}
    </div>
  );
}

interface Kpi { label: string; value: React.ReactNode; ids: string[]; note?: string; t?: 'good' | 'warn' | 'bad' }

/* Presentation only: an icon and hue for each measure and group on the overview. */
const KPI_ICON: [RegExp, LucideIcon][] = [
  [/new enquiries/i, Inbox], [/technical review/i, Microscope], [/quotations/i, FileSignature], [/conversion/i, Percent], [/active order/i, IndianRupee],
  [/forecast order/i, TrendingUp], [/follow-ups/i, PhoneMissed], [/^on track/i, CircleCheck], [/at risk/i, CircleAlert], [/milestones/i, CalendarClock],
  [/approvals/i, UserCheck], [/blocked by procurement/i, PackageX], [/engineering deliverables/i, DraftingCompass], [/work orders/i, Hammer],
  [/material shortages/i, Boxes], [/supplier delivery/i, Truck], [/quality holds/i, ShieldAlert], [/inspection/i, ClipboardCheck],
  [/upcoming dispatches/i, PackageCheck], [/awaiting release/i, Send], [/mobilisations/i, HardHat], [/commissioning items/i, ListChecks],
  [/service tickets/i, Headset], [/warranties/i, ShieldCheck], [/cost booked/i, Wallet], [/commitments/i, Layers], [/billing/i, Receipt],
  [/receivables/i, Clock4], [/variance/i, Scale],
];
const kpiIcon = (label: string) => KPI_ICON.find(([r]) => r.test(label))?.[1] ?? Layers;

const GROUP_ICON: Record<string, [string, string]> = {
  'Commercial performance': ['proposals', 'blue'], 'Project execution': ['projects', 'green'], 'Manufacturing & procurement': ['manufacturing', 'teal'],
  'Delivery & service': ['dispatch', 'blue'], 'Commercial health': ['money', 'green'],
};

/* One ledger row per group: the group's name and state on the left, its figures flowing on the right — no boxes. */
function KpiPanel({ name, ks, onPick }: { name: string; ks: Kpi[]; onPick: (k: Kpi) => void }) {
  const flagged = ks.filter((k) => k.t && k.t !== 'good' && k.value !== 0 && k.value !== '₹0').length;
  const [icon, hue] = GROUP_ICON[name] ?? ['overview', 'blue'];
  return (
    <section className="lg-row">
      <header>
        <span className={`h-ic ${hue}`}><Solar name={icon} size={18} /></span>
        <h2>{name}</h2>
        <p>{flagged ? <><i className="dot warn" />{flagged} {flagged === 1 ? 'needs' : 'need'} attention</> : <><i className="dot good" />All clear</>}</p>
      </header>
      <div className="lg-figs" style={{ ['--c' as string]: ks.length > 6 ? 4 : ks.length }}>{ks.map((k) => {
        const tone = k.value === 0 || k.value === '₹0' ? undefined : k.t;
        return (
          <button key={k.label} className={`lg-fig ${tone ?? ''}`} onClick={() => onPick(k)}>
            <span className="lg-l">{k.label}</span>
            <strong>{k.value}{tone && tone !== 'good' && <i className={`dot ${tone}`} />}</strong>
            <span className="lg-n">{k.note ?? `${k.ids.length} record${k.ids.length === 1 ? '' : 's'}`}<ArrowUpRight size={12} /></span>
          </button>
        );
      })}</div>
    </section>
  );
}

function StatRow({ icon, hue, label, value, sub, to, tone }: { icon: string; hue: string; label: string; value: React.ReactNode; sub?: React.ReactNode; to?: string; tone?: 'bad' | 'warn' }) {
  const inner = (<>
    <span className={`h-ic ${hue}`}><Solar name={icon} size={18} /></span>
    <span className="grow"><span className="h-sl">{label}</span>{sub && <span className="h-ss">{sub}</span>}</span>
    <span className={`h-sv ${tone ?? ''}`}>{value}</span>
    {to && <ArrowUpRight className="h-arrow" size={14} />}
  </>);
  return to ? <Link className="h-stat" to={to}>{inner}</Link> : <div className="h-stat">{inner}</div>;
}

export function Overview() {
  const db = useDb(); const user = useUser(); const nav = useNavigate();
  const [range, setRange] = useState('90'); const [horizon, setHorizon] = useState(30); const [product, setProduct] = useState(''); const [factory, setFactory] = useState('');
  const [drill, setDrill] = useState<Kpi | null>(null);
  const from = range === 'month' ? TODAY.slice(0, 8) + '01' : range === 'fy' ? '2026-04-01' : addDays(TODAY, -Number(range));
  const projects = db.projects.filter((p) => (!product || p.product === product) && (!factory || p.factory === factory));
  const pids = new Set(projects.map((p) => p.id));
  const active = projects.filter((p) => !p.closed);
  const hp = active.map((p) => ({ p, h: health(db, p) }));
  const enq = db.enquiries.filter((e) => !product || e.product === product);
  const quotes = db.quotes.filter((q) => !product || q.product === product);
  const decided = quotes.filter((q) => ['Won', 'Lost'].includes(q.status) && (q.submitted ?? TODAY) >= from);
  const won = decided.filter((q) => q.status === 'Won');
  const price = (q: (typeof quotes)[number]) => { const r = q.revisions[q.revisions.length - 1]; return sum(Object.values(r.costs), (v) => v) * (1 + r.marginPct / 100); };
  const open = quotes.filter((q) => q.status === 'Submitted');
  const nodes = active.flatMap((p) => schedule(db, p.id));
  const due = (d: number) => nodes.filter((n) => n.milestone && !n.doneOn && n.end <= addDays(TODAY, d));
  const wos = db.workOrders.filter((w) => pids.has(w.projectId));
  const radar = materialRadar(db).filter((m) => pids.has(m.projectId));
  const fin = active.map((p) => ({ p, f: finance(db, p) }));
  const ex = activeExceptions(db);
  const showMoney = can('finance.view', user);
  const approvals = db.docs.filter((d) => pids.has(d.projectId) && latestRev(d).status === 'Submitted to Customer');

  const groups: [string, Kpi[]][] = [
    ['Commercial performance', [
      { label: 'New enquiries', value: enq.filter((e) => e.created >= from).length, ids: enq.filter((e) => e.created >= from).map((e) => e.id), note: 'in selected period' },
      { label: 'Awaiting technical review', value: enq.filter((e) => e.status === 'Technical Review').length, ids: enq.filter((e) => e.status === 'Technical Review').map((e) => e.id) },
      { label: 'Quotations awaiting decision', value: open.length, ids: open.map((q) => q.id), note: showMoney ? inr(sum(open, price)) + ' offered' : undefined },
      { label: 'Order conversion', value: decided.length ? `${Math.round((won.length / decided.length) * 100)}%` : '—', ids: decided.map((q) => q.id), note: `${won.length} of ${decided.length} decided` },
      { label: 'Active order value', value: showMoney ? inr(sum(active, (p) => p.value)) : 'Restricted', ids: active.map((p) => p.id) },
      { label: 'Forecast order value', value: showMoney ? inr(sum(db.leads.filter((l) => ['Qualified', 'Contacted'].includes(l.status) && (!product || l.product === product)), (l) => l.value * (l.status === 'Qualified' ? 0.4 : 0.15))) : 'Restricted', ids: db.leads.filter((l) => ['Qualified', 'Contacted'].includes(l.status)).map((l) => l.id), note: 'weighted 40% / 15%' },
      { label: 'Overdue follow-ups', value: db.leads.filter((l) => ['New', 'Contacted', 'Qualified'].includes(l.status) && l.nextDue < TODAY).length, ids: db.leads.filter((l) => ['New', 'Contacted', 'Qualified'].includes(l.status) && l.nextDue < TODAY).map((l) => l.id), t: 'warn' },
    ]],
    ['Project execution', [
      { label: 'On track', value: hp.filter((x) => x.h.status === 'On Track').length, ids: hp.filter((x) => x.h.status === 'On Track').map((x) => x.p.id), t: 'good' },
      { label: 'At risk / delayed', value: hp.filter((x) => x.h.status !== 'On Track').length, ids: hp.filter((x) => x.h.status !== 'On Track').map((x) => x.p.id), t: 'warn' },
      { label: `Milestones due ≤ ${horizon} days`, value: due(horizon).length, ids: due(horizon).map((n) => n.id), note: `7d: ${due(7).length} · 14d: ${due(14).length}` },
      { label: 'Customer approvals pending', value: approvals.length, ids: approvals.map((d) => d.id) },
      { label: 'Blocked by procurement', value: active.filter((p) => radar.some((m) => m.projectId === p.id && ['Late Supply', 'Shortage'].includes(m.status))).length, ids: active.filter((p) => radar.some((m) => m.projectId === p.id && ['Late Supply', 'Shortage'].includes(m.status))).map((p) => p.id), t: 'warn' },
      { label: 'Engineering deliverables overdue', value: nodes.filter((n) => n.dept === 'Design' && n.status === 'Overdue').length, ids: nodes.filter((n) => n.dept === 'Design' && n.status === 'Overdue').map((n) => n.id), t: 'bad' },
    ]],
    ['Manufacturing & procurement', [
      { label: 'Work orders in progress', value: wos.filter((w) => ['In Progress', 'Released', 'On Hold'].includes(w.status)).length, ids: wos.filter((w) => ['In Progress', 'Released', 'On Hold'].includes(w.status)).map((w) => w.id), note: `${wos.filter((w) => woState(db, w).display === 'Blocked').length} blocked` },
      { label: 'Critical material shortages', value: radar.filter((m) => m.critical && ['Shortage', 'Late Supply'].includes(m.status)).length, ids: radar.filter((m) => m.critical && ['Shortage', 'Late Supply'].includes(m.status)).map((m) => m.id), t: 'bad' },
      { label: 'Supplier delivery exceptions', value: db.pos.filter((p) => pids.has(p.projectId) && poLateDays(p)).length, ids: db.pos.filter((p) => pids.has(p.projectId) && poLateDays(p)).map((p) => p.id), t: 'bad', note: `${db.pos.filter((p) => pids.has(p.projectId) && poOpenQty(p)).length} open POs` },
      { label: 'Quality holds', value: db.batches.filter((b) => b.status === 'Quarantine').length + wos.filter((w) => w.status === 'On Hold').length, ids: [...db.batches.filter((b) => b.status === 'Quarantine').map((b) => b.id), ...wos.filter((w) => w.status === 'On Hold').map((w) => w.id)], t: 'warn' },
      { label: 'Awaiting inspection', value: db.inspections.filter((i) => pids.has(i.projectId) && i.status === 'Scheduled').length, ids: db.inspections.filter((i) => pids.has(i.projectId) && i.status === 'Scheduled').map((i) => i.id) },
    ]],
    ['Delivery & service', [
      { label: 'Upcoming dispatches (60 d)', value: nodes.filter((n) => n.kind === 'dispatch' && !n.doneOn && n.forecast <= addDays(TODAY, 60)).length, ids: nodes.filter((n) => n.kind === 'dispatch' && !n.doneOn && n.forecast <= addDays(TODAY, 60)).map((n) => n.id) },
      { label: 'Dispatches awaiting release', value: db.shipments.filter((s) => pids.has(s.projectId) && s.status === 'Planning').length, ids: db.shipments.filter((s) => pids.has(s.projectId) && s.status === 'Planning').map((s) => s.id), note: `${db.shipments.filter((s) => s.status === 'Planning' && dispatchChecks(db, s.projectId).ready).length} ready now` },
      { label: 'Site mobilisations', value: db.commissionings.filter((c) => ['Mobilised', 'Installation', 'Commissioning'].includes(c.status)).length, ids: db.commissionings.filter((c) => ['Mobilised', 'Installation', 'Commissioning'].includes(c.status)).map((c) => c.id) },
      { label: 'Open commissioning items', value: sum(db.commissionings.filter((c) => c.status === 'Commissioning'), (c) => c.punch.filter((p) => p.status === 'Open').length + c.tests.filter((t) => !t.result).length), ids: db.commissionings.filter((c) => c.status === 'Commissioning').map((c) => c.id) },
      { label: 'Open service tickets', value: db.tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length, ids: db.tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)).map((t) => t.id), t: 'warn' },
      { label: 'Warranties expiring ≤ 60 d', value: db.equipment.filter((e) => { const d = diffDays(e.warrantyEnd, TODAY); return d >= 0 && d <= 60; }).length, ids: db.equipment.filter((e) => { const d = diffDays(e.warrantyEnd, TODAY); return d >= 0 && d <= 60; }).map((e) => e.id) },
    ]],
    ...(showMoney ? [['Commercial health', [
      { label: 'Actual cost booked', value: inr(sum(fin, (x) => x.f.actual)), ids: active.map((p) => 'FIN-' + p.id), note: `of ${inr(sum(active, (p) => p.budget))} budget` },
      { label: 'Material commitments', value: inr(sum(fin, (x) => x.f.committed)), ids: db.pos.filter((p) => pids.has(p.projectId) && poOpenQty(p)).map((p) => p.id) },
      { label: 'Pending billing milestones', value: db.billing.filter((b) => pids.has(b.projectId) && b.status === 'Pending').length, ids: db.billing.filter((b) => pids.has(b.projectId) && b.status === 'Pending').map((b) => b.id), note: inr(sum(db.billing.filter((b) => pids.has(b.projectId) && b.status === 'Pending'), (b) => b.amount)) },
      { label: 'Overdue receivables', value: inr(sum(fin, (x) => sum(x.f.overdue, (b) => b.amount))), ids: fin.flatMap((x) => x.f.overdue.map((b) => b.id)), t: 'bad' },
      { label: 'Cost variance', value: inr(sum(fin, (x) => x.f.variance)), ids: fin.filter((x) => x.f.variance).map((x) => 'FIN-' + x.p.id), note: `${((sum(fin, (x) => x.f.variance) / (sum(active, (p) => p.budget) || 1)) * 100).toFixed(1)}% of budget` },
    ] as Kpi[]] as [string, Kpi[]]] : []),
  ];

  const lead = hp.find((x) => x.p.id === 'UA-DEMO-026');
  const exportAll = () => download('executive-overview-demo.csv', toCsv([['Group', 'Measure', 'Value', 'Records'], ...groups.flatMap(([g, ks]) => ks.map((k) => [g, k.label, String(k.value), k.ids.join(' ')]))]), 'text/csv');

  return (
    <Page title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.name.replace(/^Dr\. /, '').split(' ')[0]}`} sub={`Portfolio position as of ${fmtDate(TODAY)} · calculated live from connected demo records`}
      actions={<><Btn icon={<FileText size={15} />} onClick={exportAll}>Export CSV</Btn><Link className="btn primary" to="/copilot?q=Prepare%20a%20project%20review%20for%20management"><Sparkles size={15} />Management review</Link></>}>
      <div className="filterbar">
        <label>Period<select value={range} onChange={(e) => setRange(e.target.value)}><option value="month">This month</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="fy">FY 2026-27</option></select></label>
        <label>Milestone window<select value={horizon} onChange={(e) => setHorizon(+e.target.value)}><option value={7}>Next 7 days</option><option value={14}>Next 14 days</option><option value={30}>Next 30 days</option><option value={90}>Next 90 days</option></select></label>
        <label>Product<select value={product} onChange={(e) => setProduct(e.target.value)}><option value="">All products</option>{PRODUCT_KEYS.map((k) => <option key={k} value={k}>{PRODUCTS[k].short}</option>)}</select></label>
        <label>Factory<select value={factory} onChange={(e) => setFactory(e.target.value)}><option value="">All factories</option>{db.master.Factories.map((f) => <option key={f}>{f}</option>)}</select></label>
      </div>

      <section className="h-money">
        <div className="h-money-main">
          <div className="h-money-top">
            <div>
              <div className="h-eyebrow">{showMoney ? 'Active order book' : 'Active projects'}</div>
              <div className="h-big">{showMoney ? inr(sum(active, (p) => p.value)) : active.length}<span className="h-delta">{active.length} active project{active.length === 1 ? '' : 's'}</span></div>
              <div className="h-big-sub">On track <b>{hp.filter((x) => x.h.status === 'On Track').length}</b><span className="sep" />At risk <b>{hp.filter((x) => x.h.status === 'At Risk').length}</b><span className="sep" />Delayed <b>{hp.filter((x) => x.h.status === 'Delayed').length}</b></div>
            </div>
            <div className="h-legend"><span className="soft">Planned</span><span className="ink">Actual</span></div>
          </div>
          <StackBar onPick={(l) => nav('/control-tower?health=' + l)} parts={[{ label: 'On Track', value: hp.filter((x) => x.h.status === 'On Track').length, color: 'var(--good)' }, { label: 'At Risk', value: hp.filter((x) => x.h.status === 'At Risk').length, color: 'var(--warn)' }, { label: 'Delayed', value: hp.filter((x) => x.h.status === 'Delayed').length, color: 'var(--bad)' }]} />
          <div className="h-chart"><h3>Planned vs actual progress <small>weighted work packages</small></h3><Pairs a="Planned" b="Actual" max={118} data={hp.map(({ p, h }) => ({ label: p.id.replace('UA-DEMO-', 'UA-'), a: h.planned, b: h.actual }))} /></div>
        </div>
        <div className="h-money-side">
          {lead && <StatRow icon="warning" hue="amber" label="Needs attention · UA-DEMO-026" sub={`${db.customers.find((c) => c.id === lead.p.customerId)?.name} · dispatch ${lead.h.dispatchSlip ? `+${lead.h.dispatchSlip} d` : 'on baseline'}`} value={`${lead.h.actual}%`} to="/projects/UA-DEMO-026" tone="warn" />}
          <StatRow icon="siren" hue="red" label="Open exceptions" sub={`${ex.filter((e) => e.severity === 'High').length} high priority`} value={ex.length} to="/alerts" tone={ex.length ? 'bad' : undefined} />
          <StatRow icon="calendar" hue="blue" label={`Milestones due ≤ ${horizon} days`} sub={`7 d: ${due(7).length} · 14 d: ${due(14).length}`} value={due(horizon).length} to="/control-tower" />
          <StatRow icon="quote" hue="green" label="Quotations awaiting decision" sub={showMoney ? `${inr(sum(open, price))} offered` : undefined} value={open.length} to="/proposals" />
        </div>
      </section>

      <ExceptionInbox />

      {(() => {
        const pipe = Object.values(db.leads.filter((l) => !['Lost', 'Converted'].includes(l.status)).reduce((m, l) => { const k = PRODUCTS[l.product].short; m[k] ??= { label: k, value: 0 }; m[k].value += showMoney ? l.value : 1; return m; }, {} as Record<string, { label: string; value: number }>)).sort((a, b) => b.value - a.value);
        const total = sum(pipe, (x) => x.value) || 1; const fmt = showMoney ? inr : String;
        const tones = ['#0a8fd0', '#4fb0e0', '#18a594', '#5fa823', '#a3cf72', '#cfd8df'];
        return (
          <section className="pipe-band">
            <header><div><h2>Qualified pipeline by product</h2><p>{showMoney ? 'Open lead value — select a product to open CRM' : 'Open leads by product — select to open CRM'}</p></div><strong>{fmt(sum(pipe, (x) => x.value))}<small>{showMoney ? 'open value' : 'open leads'}</small></strong></header>
            <div className="pipe-bar">{pipe.map((x, i) => <Link key={x.label} to="/crm?tab=Leads" style={{ flex: x.value, background: tones[i % tones.length] }} title={`${x.label}: ${fmt(x.value)}`} aria-label={`${x.label}: ${fmt(x.value)}`} />)}</div>
            <div className="pipe-legend">{pipe.map((x, i) => <Link key={x.label} to="/crm?tab=Leads"><i style={{ background: tones[i % tones.length] }} /><span>{x.label}</span><b>{fmt(x.value)}</b><em>{Math.round((x.value / total) * 100)}%</em></Link>)}</div>
          </section>
        );
      })()}

      <section className="ledger">
        <header className="lg-head"><h2>Operations at a glance</h2><span>Every figure opens the records behind it</span></header>
        {groups.map(([name, ks]) => <KpiPanel key={name} name={name} ks={ks} onPick={setDrill} />)}
      </section>

      {drill && <Drawer title={drill.label} sub={`${drill.ids.length} supporting record(s)`} onClose={() => setDrill(null)}>
        {!drill.ids.length ? <Empty title="No records" hint="Nothing matches this measure with the current filters." /> : <ul className="record-list">{drill.ids.map((id) => { const r = info(db, id); return r && <li key={id}><Link to={r.to}><span><small>{r.type} · {r.id}</small><b>{r.label}</b></span>{r.status && <Badge>{r.status}</Badge>}<ArrowRight size={15} /></Link></li>; })}</ul>}
      </Drawer>}
    </Page>
  );
}

export function ControlTower() {
  const db = useDb(); const nav = useNavigate();
  const q = new URLSearchParams(location.hash.split('?')[1]);
  const [h, setH] = useState(q.get('health') ?? ''); const [prod, setProd] = useState(''); const [text, setText] = useState('');
  const rows = db.projects.map((p) => ({ p, h: health(db, p), c: db.customers.find((c) => c.id === p.customerId)! }))
    .filter((x) => (h ? x.h.status === h : x.h.status !== 'Completed') && (!prod || x.p.product === prod) && `${x.p.id} ${x.c.name} ${x.p.name}`.toLowerCase().includes(text.toLowerCase()))
    .sort((a, b) => b.h.dispatchSlip - a.h.dispatchSlip);
  const stages = ['Engineering', 'Manufacturing', 'Ready for Dispatch', 'In Transit', 'Commissioning', 'Warranty', 'Closed'];
  const upcoming = db.projects.filter((p) => !p.closed).flatMap((p) => schedule(db, p.id)).filter((n) => !n.doneOn && n.forecast <= addDays(TODAY, 45)).sort((a, b) => a.forecast.localeCompare(b.forecast));
  return (
    <Page title="Project Control Tower" sub="One operational view of every engineered project — risks calculated from configured dependencies">
      <div className="filterbar">
        <label>Search<input value={text} placeholder="Project, customer…" onChange={(e) => setText(e.target.value)} /></label>
        <label>Health<select value={h} onChange={(e) => setH(e.target.value)}><option value="">All active</option>{['On Track', 'At Risk', 'Delayed', 'Completed'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Product<select value={prod} onChange={(e) => setProd(e.target.value)}><option value="">All</option>{PRODUCT_KEYS.map((k) => <option key={k} value={k}>{PRODUCTS[k].short}</option>)}</select></label>
      </div>
      {/* Lifecycle rail: every stage on one line, blue at the start fading to green at the end */}
      <section className="ct-rail" aria-label="Projects by stage">
        {stages.map((st, i) => {
          const ps = db.projects.filter((p) => p.stage === st);
          return (
            <div key={st} className={`ct-stage ${ps.length ? 'has' : ''}`} style={{ ['--k' as string]: `${(i / (stages.length - 1)) * 100}%` }}>
              <span className="ct-node">{ps.length > 0 && <i />}</span>
              <b>{ps.length}</b>
              <span className="ct-name">{st}</span>
              <span className="ct-refs">{ps.map((p) => <Ref key={p.id} id={p.id} label={p.id.replace('UA-DEMO-', 'UA-')} />)}</span>
            </div>
          );
        })}
      </section>

      {!rows.length && <Empty title="No projects match these filters" />}
      {rows.length > 0 && <section className="ct-list">
        <div className="ct-cols" aria-hidden><span>Project</span><span>Progress</span><span>Dispatch</span><span>Next activity</span><span>Health</span></div>
        {rows.map(({ p, h, c }, i) => {
          const next = h.nodes.filter((n) => !n.doneOn).sort((a, b) => a.forecast.localeCompare(b.forecast))[0];
          const blockers = activeExceptions(db).filter((e) => e.projectId === p.id);
          return (
            <article key={p.id} className="ct-row" onClick={() => nav(`/projects/${p.id}`)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/projects/${p.id}`)}>
              <div className="ct-id">
                <span className={`ct-logo t${i % 4}`}>{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                <div><b>{c.name}</b><small><span className="mono">{p.id}</span> · {p.name}</small></div>
              </div>
              <div className="ct-prog">
                <div className="ct-nums"><strong>{h.actual}%</strong><span>of {h.planned}% planned</span></div>
                <Progress value={h.actual} planned={h.planned} />
              </div>
              <div className="ct-disp">
                <b>{h.dispatch?.doneOn ? `Done ${fmtDate(h.dispatch.doneOn)}` : fmtDate(h.dispatch?.forecast)}{h.dispatchSlip > 0 && <em>+{h.dispatchSlip} d</em>}</b>
                <small>Risk {h.risk}</small>
              </div>
              <div className="ct-next"><b>{next?.name ?? '—'}</b><small>PM {p.pm}</small></div>
              <div className="ct-health"><Badge>{h.status}</Badge><ArrowUpRight size={15} /></div>
              <p className={`ct-flag ${blockers.length ? 'warn' : 'good'}`}>
                <Solar name={blockers.length ? 'warning' : 'check'} size={15} />
                {blockers.length ? <>{blockers.length} open exception{blockers.length > 1 ? 's' : ''} — {blockers[0].title}</> : 'No open exceptions'}
              </p>
            </article>
          );
        })}
      </section>}

      <Card title="Milestones and activities due in the next 45 days" flush>
        <Table name="upcoming activities" rows={upcoming} onRow={(n) => nav(`/projects/${n.projectId}?tab=Milestones&node=${n.id}`)} filters={[{ label: 'Department', value: (n) => n.dept }, { label: 'Status', value: (n) => n.status }]}
          cols={[{ label: 'Project', value: (n) => n.projectId, render: (n) => <Ref id={n.projectId} /> }, { label: 'Activity', value: (n) => n.name }, { label: 'Owner', value: (n) => n.owner }, { label: 'Baseline', value: (n) => n.end, render: (n) => fmtDate(n.end) }, { label: 'Forecast', value: (n) => n.forecast, render: (n) => fmtDate(n.forecast) }, { label: 'Slip (d)', value: (n) => n.slip, num: true }, { label: 'Status', value: (n) => n.status, render: (n) => <Badge>{n.status}</Badge> }]} />
      </Card>
    </Page>
  );
}

export function Alerts() {
  const db = useDb(); const [open] = useDrawer();
  const active = activeExceptions(db);
  const history = db.alerts.filter((a) => a.resolved);
  const unread = db.notifications.filter((n) => !n.read).length;
  return (
    <Page title="Alerts & Escalations" sub="Every exception links to its source records; resolved items remain in history"
      actions={<Btn icon={<FileText size={15} />} onClick={() => printReport('Open exception report', htmlTable(['Severity', 'Project', 'Exception', 'Owner', 'Impact'], exceptions(db).map((e) => [e.severity, e.projectId ?? '—', e.title, e.owner, e.impact ?? ''])) + `<p>Generated ${esc(fmtDate(TODAY))}</p>`)}>Print report</Btn>}>
      <Tabs tabs={['Active', 'History', 'Notifications']} counts={{ Active: active.length, History: history.length, Notifications: unread }}>{(t) => t === 'Active' ? <Card><ExceptionFeed openKey={open} /></Card>
        : t === 'History' ? <Card flush><Table name="resolved alerts" rows={history} empty="No resolved alerts yet — resolve an exception, or clear its source condition." cols={[
          { label: 'Exception', value: (a) => a.snapshot?.title ?? a.key }, { label: 'Severity', value: (a) => a.snapshot?.severity ?? '', render: (a) => <Badge>{a.snapshot?.severity}</Badge> }, { label: 'Record', value: (a) => a.snapshot?.ref ?? '', render: (a) => <Ref id={a.snapshot?.ref} /> },
          { label: 'Resolved by', value: (a) => a.resolved!.by }, { label: 'When', value: (a) => a.resolved!.at, render: (a) => fmtStamp(a.resolved!.at) }, { label: 'Resolution note', value: (a) => a.resolved!.note }]} /></Card>
          : <Card title="Notification log" action={<Btn size="sm" onClick={() => askConfirm({ title: 'Mark all as read?', body: 'All notifications will be marked read.', onConfirm: () => A.markRead() })}>Mark all read</Btn>} flush>
            <Table name="notifications" rows={db.notifications} cols={[{ label: 'When', value: (n) => n.at, render: (n) => fmtStamp(n.at) }, { label: 'Notification', value: (n) => n.title, render: (n) => <Link to={n.link} onClick={() => A.markRead(n.id)}><b>{n.title}</b><br /><small className="muted">{n.body}</small></Link> }, { label: 'Priority', value: (n) => n.severity, render: (n) => <Badge>{n.severity}</Badge> }, { label: 'State', value: (n) => (n.read ? 'Read' : 'Unread') }]} filters={[{ label: 'State', value: (n) => (n.read ? 'Read' : 'Unread') }]} /></Card>}</Tabs>
    </Page>
  );
}
