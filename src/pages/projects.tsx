import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Plus, Printer } from 'lucide-react';
import { useDb, useUser, can, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { dispatchChecks, dossier, finance, materialRadar, woState, activeExceptions } from '../engine/analytics';
import { downstream, health, latestRev, poLateDays, poOpenQty, schedule, type Node } from '../engine/schedule';
import { addDays, esc, fmtDate, fmtStamp, htmlTable, inr, printReport, TODAY } from '../engine/core';
import { info } from '../engine/records';
import type { Project } from '../data/types';
import { Activity, Ai, Badge, Btn, Card, Drawer, Empty, FormBtn, KV, Page, Progress, Ref, Stat, Tabs, useDrawer, type FieldDef } from '../ui/kit';
import { Table } from '../ui/table';
import { DepGraph, Gantt, HBars, Pairs } from '../ui/charts';
import { ExceptionFeed } from './command';

export const ownersOf = (db: ReturnType<typeof useDb>) => db.users.filter((u) => u.active && !['customer', 'supplier'].includes(u.role)).map((u) => u.name);

export function Projects() {
  const db = useDb(); const nav = useNavigate(); const [open, setOpen] = useDrawer(); const user = useUser();
  const money = can('finance.view', user);
  const task = db.tasks.find((t) => t.id === open);
  const taskFields: FieldDef[] = [{ name: 'title', label: 'Task', required: true, full: true }, { name: 'projectId', label: 'Project', type: 'select', options: db.projects.map((p) => p.id) }, { name: 'owner', label: 'Owner', type: 'select', options: ownersOf(db), required: true }, { name: 'due', label: 'Due date', type: 'date', required: true, value: addDays(TODAY, 3) }, { name: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'], required: true, value: 'Medium' }, { name: 'note', label: 'Notes', type: 'textarea' }];
  return (
    <Page title="Project Management" sub="Portfolio, assigned actions and schedules" actions={<FormBtn perm="task.edit" kind="primary" icon={<Plus size={15} />} label="New task" title="Create task" fields={taskFields} onSubmit={(v) => A.addTask({ title: v.title, owner: v.owner, due: v.due, priority: v.priority as 'High', projectId: v.projectId || undefined, link: v.projectId || undefined, note: v.note })} />}>
      <Tabs tabs={['Portfolio', 'Tasks', 'Schedules']} counts={{ Tasks: db.tasks.filter((t) => t.status === 'Open').length }}>{(t) => t === 'Portfolio' ? (
        <Card flush><Table name="projects" rows={db.projects.map((p) => ({ ...p, h: health(db, p) }))} onRow={(p) => nav(`/projects/${p.id}`)} filters={[{ label: 'Status', value: (p) => p.h.status }, { label: 'Stage', value: (p) => p.stage }, { label: 'Factory', value: (p) => p.factory }]}
          cols={[{ label: 'Project', value: (p) => p.id, render: (p) => <><b className="mono">{p.id}</b><br /><small className="muted">{p.name}</small></> }, { label: 'Customer', value: (p) => db.customers.find((c) => c.id === p.customerId)?.name ?? '' }, ...(money ? [{ label: 'Order value', value: (p: Project) => p.value, render: (p: Project) => inr(p.value), num: true }] : []), { label: 'Progress', value: (p) => p.h.actual, render: (p) => <Progress value={p.h.actual} planned={p.h.planned} label /> }, { label: 'Dispatch', value: (p) => p.plannedDispatch, render: (p) => <>{fmtDate(p.plannedDispatch)}{p.h.dispatchSlip > 0 && <small className="bad-text"> +{p.h.dispatchSlip}d</small>}</> }, { label: 'Stage', value: (p) => p.stage }, { label: 'Status', value: (p) => p.h.status, render: (p) => <Badge>{p.h.status}</Badge> }]} /></Card>
      ) : t === 'Tasks' ? (
        <Card flush><Table name="tasks" rows={db.tasks} onRow={(k) => setOpen(k.id)} initialFilter={{ State: 'Open' }} filters={[{ label: 'State', value: (k) => k.status }, { label: 'Owner', value: (k) => k.owner }, { label: 'Source', value: (k) => k.source }, { label: 'Priority', value: (k) => k.priority }]}
          cols={[{ label: 'Done', value: (k) => k.status, render: (k) => <input type="checkbox" aria-label={`Complete ${k.title}`} checked={k.status === 'Done'} onClick={(e) => e.stopPropagation()} onChange={() => A.toggleTask(k.id)} /> }, { label: 'Task', value: (k) => k.title }, { label: 'Owner', value: (k) => k.owner }, { label: 'Due', value: (k) => k.due, render: (k) => <span className={k.status === 'Open' && k.due < TODAY ? 'bad-text' : ''}>{fmtDate(k.due)}</span> }, { label: 'Priority', value: (k) => k.priority, render: (k) => <Badge>{k.priority}</Badge> }, { label: 'Source', value: (k) => k.source, render: (k) => <span className="tag">{k.source}</span> }, { label: 'Record', value: (k) => k.link ?? '', render: (k) => <Ref id={k.link} /> }]} /></Card>
      ) : <>{db.projects.filter((p) => !p.closed).map((p) => <Card key={p.id} title={<><Ref id={p.id} /> · {p.name}</>}><Gantt nodes={schedule(db, p.id)} onSelect={(id) => nav(`/projects/${p.id}?tab=Milestones&node=${id}`)} /></Card>)}</>}</Tabs>
      {task && <Drawer title={task.title} sub={`${task.id} · ${task.source}`} onClose={() => setOpen()}><KV items={[['Owner', task.owner], ['Due', fmtDate(task.due)], ['Priority', <Badge>{task.priority}</Badge>], ['Status', <Badge>{task.status}</Badge>], ['Project', <Ref id={task.projectId} />], ['Linked record', <Ref id={task.link} />], ['Created', fmtDate(task.created)], ['Completed', task.doneAt ? fmtStamp(task.doneAt) : '—']]} />{task.note && <p>{task.note}</p>}<Btn kind={task.status === 'Open' ? 'good' : 'default'} perm="task.edit" onClick={() => A.toggleTask(task.id)}>{task.status === 'Open' ? 'Mark complete' : 'Reopen'}</Btn></Drawer>}
    </Page>
  );
}

const PTABS = ['Overview', 'Milestones', 'Engineering', 'Documents', 'Procurement', 'Material', 'Manufacturing', 'Quality', 'Dispatch', 'Installation', 'Finance', 'Risks', 'Activity'];

export function ProjectDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const p = db.projects.find((x) => x.id === id);
  if (!p) return <Page title="Project not found"><Empty title="No such project" action={<Link to="/projects" className="btn">All projects</Link>} /></Page>;
  const h = health(db, p); const c = db.customers.find((x) => x.id === p.customerId)!;
  const ex = activeExceptions(db).filter((e) => e.projectId === p.id);
  const report = () => printReport(`Weekly progress report — ${p.id}`, `<p>${esc(c.name)} · ${esc(p.name)} · week ending ${fmtDate(TODAY)}</p><h2>Position</h2><p>Status <b>${h.status}</b>. Actual ${h.actual}% vs planned ${h.planned}%. Dispatch forecast ${fmtDate(h.dispatch?.forecast)} (baseline ${fmtDate(p.plannedDispatch)}).</p><h2>Work packages</h2>${htmlTable(['Package', 'Planned %', 'Actual %'], h.packages.map((k) => [k.name, k.planned, k.actual]))}<h2>Open exceptions</h2>${htmlTable(['Severity', 'Exception', 'Owner'], ex.map((e) => [e.severity, e.title, e.owner]))}<h2>Schedule</h2>${htmlTable(['Activity', 'Owner', 'Baseline', 'Forecast', 'Status'], h.nodes.map((n) => [n.name, n.owner, fmtDate(n.end), fmtDate(n.forecast), n.status]))}<h2>Open actions</h2>${htmlTable(['Task', 'Owner', 'Due'], db.tasks.filter((t) => t.projectId === p.id && t.status === 'Open').map((t) => [t.title, t.owner, fmtDate(t.due)]))}`);
  const counts = { Risks: db.risks.filter((r) => r.projectId === p.id && r.status === 'Open').length + db.changes.filter((r) => r.projectId === p.id && !['Approved', 'Rejected'].includes(r.status)).length };
  return (
    <Page crumbs={[['Control Tower', '/control-tower'], [p.id]]} title={c.name} sub={<><span className="mono">{p.id}</span> · {p.name} · {p.plant}</>}
      actions={<><Badge>{h.status}</Badge><Btn icon={<Printer size={14} />} onClick={report}>Weekly report</Btn><Link className="btn primary" to={`/copilot?q=${encodeURIComponent(`Why is project ${p.id} at risk?`)}`}>Ask Copilot</Link></>}>
      <div className="context-bar">
        <div><small>Progress (actual / planned)</small><b>{h.actual}% / {h.planned}%</b><Progress value={h.actual} planned={h.planned} /></div>
        <div><small>Dispatch forecast</small><b className={h.dispatchSlip ? 'bad-text' : ''}>{fmtDate(h.dispatch?.doneOn ?? h.dispatch?.forecast)}</b><small>Baseline {fmtDate(p.plannedDispatch)}{h.dispatchSlip ? ` · +${h.dispatchSlip} days` : ''}</small></div>
        <div><small>Commissioning</small><b>{fmtDate(p.plannedCommissioning)}</b><small>{h.finalSlip ? `Forecast +${h.finalSlip} days` : 'Holding'}</small></div>
        <div><small>Risk class</small><b><Badge>{h.risk}</Badge></b><small>{ex.length} open exception(s)</small></div>
        <div><small>Stage</small><b>{p.stage}</b><small>PM {p.pm}</small></div>
        {can('finance.view', user) && <div><small>Order value</small><b>{inr(p.value)}</b><small>Budget {inr(p.budget)}</small></div>}
      </div>
      <Tabs tabs={PTABS} counts={counts}>{(t) => <Workspace tab={t} p={p} />}</Tabs>
    </Page>
  );
}

function NodePanel({ n, nodes }: { n: Node; nodes: Node[] }) {
  const db = useDb(); const rec = n.ref ? info(db, n.ref) : undefined;
  const down = downstream(nodes, n.id);
  const kinds: Record<string, string> = { drawing: 'Completes when the drawing revision is approved', cert: 'Completes when the certificate is verified', po: 'Completes when the purchase order is fully received', workorder: 'Completes when the work order is closed', inspection: 'Completes when the inspection is passed', release: 'Completes on authorised quality release', dispatch: 'Completes on dispatch confirmation', install: 'Completes when installation packages are done', commission: 'Completes on customer acceptance', task: 'Completed manually by the project manager' };
  return (
    <Card title={n.name} sub={`${n.id} · ${n.dept} · ${n.owner}`} action={<Badge>{n.status}</Badge>} className="node-panel">
      <KV cols={4} items={[['Baseline', `${fmtDate(n.start)} – ${fmtDate(n.end)}`], [n.doneOn ? 'Completed' : 'Forecast', fmtDate(n.forecast)], ['Variance', n.slip ? `+${n.slip} days` : 'On baseline'], ['Evidence record', n.ref ? <Ref id={n.ref} /> : '—']]} />
      <p className="muted small">{kinds[n.kind]}.{n.why && ` ${n.why}.`}</p>
      <div className="split">
        <div><h5>Waiting on</h5>{n.waitingOn.length ? <ul>{n.waitingOn.map((w) => { const x = nodes.find((y) => y.id === w)!; return <li key={w}><Ref id={w} label={x.name} /> — {x.owner} ({x.status})</li>; })}</ul> : <p className="muted">All predecessors complete.</p>}</div>
        <div><h5>Downstream impact ({down.length})</h5>{down.length ? <ul>{down.map((d) => <li key={d.id}><Ref id={d.id} label={d.name} /> {d.slip > 0 && <span className="bad-text">+{d.slip}d</span>} {n.slip > 0 && d.slip === 0 && !d.doneOn && <span className="muted">(float absorbs)</span>}</li>)}</ul> : <p className="muted">No dependent activities.</p>}</div>
      </div>
      <div className="btn-row">
        {rec && <Link className="btn primary sm" to={rec.to}>Open {n.ref}<ArrowRight size={13} /></Link>}
        {!n.doneOn && n.kind === 'task' && <Btn size="sm" kind="good" perm="project.edit" onClick={() => A.completeActivity(n.id)}>Mark complete</Btn>}
        {!n.doneOn && <FormBtn size="sm" perm="project.edit" label="Re-baseline" title={`Re-baseline ${n.name}`} fields={[{ name: 'end', label: 'New baseline end', type: 'date', value: n.forecast, required: true }, { name: 'why', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.reschedule(n.id, v.end, v.why)} />}
        <FormBtn size="sm" perm="task.edit" label="Assign follow-up" title="Assign follow-up task" fields={[{ name: 'title', label: 'Action', required: true, full: true, value: `Follow up: ${n.name}` }, { name: 'owner', label: 'Owner', type: 'select', options: ownersOf(db), value: n.owner, required: true }, { name: 'due', label: 'Due', type: 'date', value: addDays(TODAY, 2), required: true }]} onSubmit={(v) => A.addTask({ title: v.title, owner: v.owner, due: v.due, priority: 'High', projectId: n.projectId, link: n.ref ?? n.id })} />
      </div>
    </Card>
  );
}

function Milestones({ p }: { p: Project }) {
  const db = useDb(); const [sp, setSp] = useSearchParams(); const [view, setView] = useState<'Dependencies' | 'Gantt' | 'List'>('Dependencies');
  const nodes = schedule(db, p.id);
  const sel = sp.get('node') ?? nodes.find((n) => n.status === 'Overdue')?.id ?? nodes.find((n) => !n.doneOn)?.id;
  const select = (id: string) => setSp({ tab: 'Milestones', node: id }, { replace: true });
  const node = nodes.find((n) => n.id === sel);
  return (<>
    <Card title="Dependency Impact Engine" sub="Drawing → BOM → procurement → receipt → work order → inspection → dispatch. Select a node to trace consequences." action={<div className="seg">{(['Dependencies', 'Gantt', 'List'] as const).map((v) => <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{v}</button>)}</div>}>
      {view === 'Dependencies' ? <DepGraph nodes={nodes} selected={sel} onSelect={select} /> : view === 'Gantt' ? <Gantt nodes={nodes} selected={sel} onSelect={select} />
        : <Table name="activities" page={30} rows={nodes} onRow={(n) => select(n.id)} cols={[{ label: 'ID', value: (n) => n.id }, { label: 'Activity', value: (n) => n.name }, { label: 'Owner', value: (n) => n.owner }, { label: 'Baseline end', value: (n) => n.end, render: (n) => fmtDate(n.end) }, { label: 'Forecast / done', value: (n) => n.forecast, render: (n) => fmtDate(n.forecast) }, { label: 'Slip', value: (n) => n.slip, num: true }, { label: 'Status', value: (n) => n.status, render: (n) => <Badge>{n.status}</Badge> }]} />}
    </Card>
    {node && <NodePanel key={node.id} n={node} nodes={nodes} />}
  </>);
}

function Workspace({ tab, p }: { tab: string; p: Project }) {
  const db = useDb(); const nav = useNavigate(); const user = useUser();
  const h = health(db, p); const pid = p.id;
  const docs = db.docs.filter((d) => d.projectId === pid);
  switch (tab) {
    case 'Overview': {
      const blocked = h.nodes.filter((n) => !n.doneOn && n.slip > 0);
      return (<div className="split wide-left"><div className="col">
        <Ai title="Project Risk Copilot" action={<Link className="btn default sm" to={`/copilot?q=${encodeURIComponent(`Why is project ${pid} at risk?`)}`}>Full explanation with actions</Link>}>
          {!blocked.length ? <p>No activity is forecast beyond its baseline. Progress {h.actual}% against {h.planned}% planned.</p> : <><p><b>{p.id} is {h.status.toLowerCase()}</b> — {blocked.length} activities forecast late.</p>
            <ul>{blocked.filter((n) => ['drawing', 'po', 'cert'].includes(n.kind) || !n.waitingOn.length).map((n) => <li key={n.id}><b>Delayed:</b> <Ref id={n.id} label={n.name} /> +{n.slip} d. <b>Why:</b> {n.why || 'remaining work exceeds baseline'}. <b>Depends on it:</b> {downstream(h.nodes, n.id).slice(0, 3).map((d) => d.name).join(' → ') || 'nothing'}. <b>Next action:</b> {n.dept} ({n.owner}). {n.ref && <>Evidence <Ref id={n.ref} />.</>}</li>)}</ul></>}
        </Ai>
        <Card title="Open exceptions"><ExceptionFeed projectId={pid} limit={4} /></Card></div>
        <div className="col">
          <Card title="Work packages"><Pairs a="Planned" b="Actual" max={118} data={h.packages.map((k) => ({ label: k.name, a: k.planned, b: k.actual }))} /></Card>
          <Card title="Owners"><KV items={[['Project manager', p.pm], ['Engineering lead', p.engLead], ['Procurement lead', p.procLead], ['Production lead', p.prodLead], ['Quality lead', p.qaLead], ['Site lead', p.siteLead]]} /></Card>
          <Card title="Project master"><KV items={[['Customer', <Ref id={p.customerId} label={db.customers.find((c) => c.id === p.customerId)?.name} />], ['Plant', p.plant], ['Type', p.type], ['Factory', p.factory], ['Contract date', fmtDate(p.contractDate)], ['Planned dispatch', fmtDate(p.plannedDispatch)], ['Planned commissioning', fmtDate(p.plannedCommissioning)], ['Quotation', <Ref id={p.quoteId} />], ['Enquiry', <Ref id={p.enquiryId} />], ['Approved budget', can('finance.view', user) ? inr(p.budget) : 'Restricted']]} /></Card>
          <Card title="Related records"><div className="rec-links">{[...db.workOrders.filter((w) => w.projectId === pid), ...db.pos.filter((x) => x.projectId === pid), ...db.shipments.filter((x) => x.projectId === pid), ...db.commissionings.filter((x) => x.projectId === pid), ...db.equipment.filter((x) => x.projectId === pid)].map((r) => <Ref key={r.id} id={r.id} />)}</div></Card>
          <Card title="Project closure checklist" action={!p.closed && <Btn size="sm" perm="project.edit" onClick={() => askConfirm({ title: `Close ${pid}?`, body: 'Closure is only permitted when all mandatory deliverables are complete.', confirm: 'Close project', onConfirm: () => A.closeProject(pid) })}>Close project</Btn>}>
            {A.closureCheck(db, pid).map((x) => <label key={x.item} className="check-row"><input type="checkbox" checked={x.done} disabled={x.auto || p.closed} onChange={() => A.toggleClosure(pid, x.item)} /><span><b>{x.item}</b><small>{x.auto ? 'Calculated from records' : 'Confirmed manually'}</small></span></label>)}</Card>
        </div></div>);
    }
    case 'Milestones': return <Milestones p={p} />;
    case 'Engineering': {
      const nodes = h.nodes.filter((n) => ['Design', 'Process'].includes(n.dept));
      return (<><Card title="Engineering deliverables" flush><Table name="deliverables" rows={nodes} onRow={(n) => nav(`/projects/${pid}?tab=Milestones&node=${n.id}`)} cols={[{ label: 'Deliverable', value: (n) => n.name }, { label: 'Owner', value: (n) => n.owner }, { label: 'Due', value: (n) => n.end, render: (n) => fmtDate(n.end) }, { label: 'Forecast', value: (n) => n.forecast, render: (n) => fmtDate(n.forecast) }, { label: 'Status', value: (n) => n.status, render: (n) => <Badge>{n.status}</Badge> }]} /></Card>
        <Card title="Equipment bill of materials" flush><Table name="BOM" rows={db.bom.filter((b) => b.projectId === pid)} empty="BOM not yet released" filters={[{ label: 'Equipment', value: (b) => b.equipment }]} cols={[{ label: 'Item', value: (b) => b.id }, { label: 'Equipment', value: (b) => b.equipment }, { label: 'Description', value: (b) => b.description }, { label: 'Specification', value: (b) => b.spec }, { label: 'Qty', value: (b) => b.qty, render: (b) => `${b.qty} ${b.uom}`, num: true }, { label: 'Work orders', value: (b) => b.woIds.join(' '), render: (b) => b.woIds.map((w) => <Ref key={w} id={w} />) }]} /></Card></>);
    }
    case 'Documents': return <Card flush action={undefined}><Table name="project documents" rows={docs} onRow={(d) => nav(`/documents/${d.id}`)} filters={[{ label: 'Type', value: (d) => d.type }, { label: 'Status', value: (d) => latestRev(d).status }]} cols={[{ label: 'Number', value: (d) => d.id }, { label: 'Title', value: (d) => d.title }, { label: 'Tag', value: (d) => d.tag }, { label: 'Rev', value: (d) => latestRev(d).rev }, { label: 'Status', value: (d) => latestRev(d).status, render: (d) => <Badge>{latestRev(d).status}</Badge> }]} /></Card>;
    case 'Procurement': return (<><Card title="Purchase orders" flush><Table name="purchase orders" rows={db.pos.filter((x) => x.projectId === pid)} empty="No purchase orders yet" onRow={(x) => nav(`/procurement/po/${x.id}`)} cols={[{ label: 'PO', value: (x) => x.id }, { label: 'Supplier', value: (x) => db.suppliers.find((s) => s.id === x.supplierId)?.name ?? '' }, { label: 'Item', value: (x) => x.lines[0].description }, { label: 'Committed', value: (x) => x.revised ?? x.promised, render: (x) => fmtDate(x.revised ?? x.promised) }, { label: 'Open qty', value: (x) => poOpenQty(x), num: true }, { label: 'Status', value: (x) => (poLateDays(x) ? 'Overdue' : x.status), render: (x) => <Badge>{poLateDays(x) ? 'Overdue' : x.status}</Badge> }]} /></Card>
      <Card title="Requisitions and RFQs">{[...db.requisitions, ...db.rfqs].filter((x) => x.projectId === pid).map((x) => <p key={x.id}><Ref id={x.id} /> <Badge>{x.status}</Badge></p>)}</Card></>);
    case 'Material': return <MaterialRadar projectId={pid} />;
    case 'Manufacturing': return <Card flush><Table name="work orders" rows={db.workOrders.filter((w) => w.projectId === pid)} empty="No work orders yet" onRow={(w) => nav(`/manufacturing/${w.id}`)} cols={[{ label: 'Work order', value: (w) => w.id }, { label: 'Equipment', value: (w) => w.equipment }, { label: 'Progress', value: (w) => w.operations.filter((o) => o.status === 'Done').length / w.operations.length, render: (w) => <Progress value={Math.round((w.operations.filter((o) => o.status === 'Done').length / w.operations.length) * 100)} label /> }, { label: 'Next operation', value: (w) => woState(db, w).op?.name ?? '—' }, { label: 'Blocker', value: (w) => woState(db, w).blockers[0]?.text ?? '—' }, { label: 'Status', value: (w) => woState(db, w).display, render: (w) => <Badge>{woState(db, w).display}</Badge> }]} /></Card>;
    case 'Quality': { const d = dossier(db, pid); return (<><div className="stats"><Stat label="Dossier completeness" value={`${d.score}%`} note={`${d.done} of ${d.total} items`} /><Stat label="Open NCRs" value={db.ncrs.filter((n) => n.projectId === pid && n.status !== 'Closed').length} /><Stat label="Quality release" value={p.qualityRelease ? 'Released' : 'Pending'} note={p.qualityRelease ? `${p.qualityRelease.by}, ${fmtStamp(p.qualityRelease.date)}` : undefined} t={p.qualityRelease ? 'good' : 'warn'} /></div>
      <Card title="Dossier checklist" action={<Link className="btn sm" to="/quality?tab=Dossier+%26+release">Dossier auditor</Link>} flush><Table name="dossier" page={20} rows={d.items} cols={[{ label: 'Evidence', value: (i) => i.id, render: (i) => <Ref id={i.id} /> }, { label: 'Category', value: (i) => i.category }, { label: 'Item', value: (i) => i.name }, { label: 'State', value: (i) => (i.ok ? 'Complete' : i.issue), render: (i) => <Badge t={i.ok ? 'good' : 'warn'}>{i.ok ? 'Complete' : i.issue}</Badge> }]} /></Card></>); }
    case 'Dispatch': { const s = db.shipments.find((x) => x.projectId === pid); const r = dispatchChecks(db, pid); return <Card title="Dispatch readiness" sub={`${r.done} of ${r.checks.length} requirements met`} action={s && <Link className="btn primary sm" to={`/dispatch/${s.id}`}>Open dispatch {s.id}</Link>}>{!s ? <Empty title="No dispatch plan" /> : <ReadyList checks={r.checks} />}</Card>; }
    case 'Installation': { const x = db.commissionings.find((k) => k.projectId === pid); return !x ? <Card><Empty title={p.closed ? 'Project handed over' : 'No site plan'} /></Card> : <Card title={`${x.id}`} action={<Link className="btn primary sm" to={`/commissioning/${x.id}`}>Open site workspace</Link>}><KV items={[['Status', <Badge>{x.status}</Badge>], ['Team', x.team.join(', ') || 'Not mobilised'], ['Readiness', `${x.readiness.filter((r) => r.done).length}/${x.readiness.length}`], ['Installation packages', `${x.install.filter((r) => r.done).length}/${x.install.length}`], ['Pre-commissioning', `${x.precom.filter((r) => r.done).length}/${x.precom.length}`], ['Open punch items', x.punch.filter((q) => q.status === 'Open').length]]} /></Card>; }
    case 'Finance': return can('finance.view', user) ? <ProjectFinance p={p} /> : <Card><Empty title="Restricted" hint="Project financials are limited to authorised roles." /></Card>;
    case 'Risks': {
      const risks = db.risks.filter((r) => r.projectId === pid), changes = db.changes.filter((r) => r.projectId === pid);
      return (<>
        <Card title="Risk register" flush action={<FormBtn size="sm" perm="task.edit" icon={<Plus size={13} />} label="Add risk" title="Add risk" fields={[{ name: 'title', label: 'Risk', required: true, full: true }, { name: 'probability', label: 'Probability', type: 'select', options: ['High', 'Medium', 'Low'], required: true }, { name: 'impact', label: 'Impact', type: 'select', options: ['High', 'Medium', 'Low'], required: true }, { name: 'owner', label: 'Owner', type: 'select', options: ownersOf(db), required: true }, { name: 'mitigation', label: 'Mitigation', type: 'textarea', required: true }]} onSubmit={(v) => A.addRisk(pid, v)} />}>
          <Table name="risks" rows={risks} empty="No risks registered" cols={[{ label: 'Risk', value: (r) => r.title }, { label: 'Probability', value: (r) => r.probability, render: (r) => <Badge>{r.probability}</Badge> }, { label: 'Impact', value: (r) => r.impact, render: (r) => <Badge>{r.impact}</Badge> }, { label: 'Owner', value: (r) => r.owner }, { label: 'Mitigation', value: (r) => r.mitigation }, { label: 'Status', value: (r) => r.status, render: (r) => r.status === 'Open' ? <Btn size="sm" perm="project.edit" onClick={() => A.closeRisk(r.id)}>Close</Btn> : <Badge>Closed</Badge> }]} /></Card>
        <Card title="Change requests & scope variation log" action={<FormBtn size="sm" perm="task.edit" icon={<Plus size={13} />} label="Raise change" title="Raise change request" fields={[{ name: 'title', label: 'Change', required: true, full: true }, { name: 'description', label: 'Description', type: 'textarea', required: true }]} onSubmit={(v) => A.addChange(pid, v)} />}>
          {!changes.length ? <Empty title="No change requests" /> : changes.map((x) => <div key={x.id} className="log-item"><header><span className="mono">{x.id}</span><b>{x.title}</b><Badge>{x.status}</Badge></header><p>{x.description}</p>{x.impact && <p className="small"><b>Impact:</b> {x.impact} · cost {inr(x.cost)} · {x.days} day(s)</p>}{x.approval && <p className="stamp"><CheckCircle2 size={14} />{x.status} by {x.approval.by}, {fmtStamp(x.approval.date)}</p>}
            <div className="btn-row">{x.status === 'Impact Assessment' && <FormBtn size="sm" perm="task.edit" label="Record impact assessment" title="Impact assessment" fields={[{ name: 'cost', label: 'Cost impact (₹)', type: 'number', required: true }, { name: 'days', label: 'Schedule impact (days)', type: 'number', required: true }, { name: 'impact', label: 'Assessment', type: 'textarea', required: true }]} onSubmit={(v) => A.assessChange(x.id, +v.cost, +v.days, v.impact)} />}
              {x.status === 'Awaiting Approval' && <><Btn size="sm" kind="good" perm="change.approve" onClick={() => A.decideChange(x.id, true)}>Approve</Btn><Btn size="sm" kind="danger" perm="change.approve" onClick={() => askConfirm({ title: 'Reject change?', body: x.title, danger: true, confirm: 'Reject', onConfirm: () => A.decideChange(x.id, false) })}>Reject</Btn></>}</div></div>)}</Card>
        <Card title="Decision log & meeting actions" action={<FormBtn size="sm" perm="task.edit" icon={<Plus size={13} />} label="Add entry" title="Add log entry" fields={[{ name: 'kind', label: 'Type', type: 'select', options: ['Decision', 'Action', 'Meeting'], required: true, value: 'Decision' }, { name: 'text', label: 'Entry', type: 'textarea', required: true }]} onSubmit={(v) => A.addNote(pid, v.kind as 'Action', v.text)} />}>{p.notes.length ? <ol className="timeline">{p.notes.map((n, i) => <li key={i}><i /><div><b><span className="tag">{n.kind}</span> {n.text}</b><small>{n.by} · {fmtDate(n.date)}</small></div></li>)}</ol> : <Empty title="No entries" />}</Card></>);
    }
    default: return <Card title="Activity timeline"><Activity limit={60} ids={[pid]} /></Card>;
  }
}

export const ReadyList = ({ checks }: { checks: { label: string; ok: boolean; detail: string; ref: string; group: string }[] }) => <ul className="ready">{checks.map((c) => <li key={c.label} className={c.ok ? 'ok' : ''}><i>{c.ok ? '✓' : '!'}</i><span><b>{c.label}</b><small>{c.group} · {c.detail}</small></span>{!c.ok && <Ref id={c.ref} label="Resolve →" />}</li>)}</ul>;

export function MaterialRadar({ projectId }: { projectId?: string }) {
  const db = useDb(); const rows = materialRadar(db, projectId);
  return <Card title="Material Shortage Radar" sub="BOM demand against stock, reservations and open purchase orders" flush><Table name="material readiness" page={15} rows={rows} filters={[{ label: 'Status', value: (m) => m.status }, { label: 'Project', value: (m) => m.projectId }]}
    cols={[{ label: 'Material', value: (m) => m.description, render: (m) => <><b>{m.description}</b><br /><small className="muted">{m.id}{m.critical ? ' · critical' : ''}</small></> }, { label: 'BOM', value: (m) => m.qty, render: (m) => `${m.qty} ${m.uom}`, num: true }, { label: 'Stock', value: (m) => m.stockQty, num: true }, { label: 'Reserved', value: (m) => m.reserved, num: true }, { label: 'Open PO', value: (m) => m.open, num: true },
      { label: 'Expected', value: (m) => m.eta ?? '', render: (m) => m.eta ? fmtDate(m.eta) : '—' }, { label: 'Required by', value: (m) => m.requiredBy, render: (m) => fmtDate(m.requiredBy) }, { label: 'Supplier / PO', value: (m) => m.supplier, render: (m) => <>{m.supplier}<br /><Ref id={m.po?.id} /></> }, { label: 'Work orders', value: (m) => m.woIds.join(' '), render: (m) => m.woIds.map((w) => <div key={w}><Ref id={w} /></div>) }, { label: 'Milestone impact', value: (m) => m.impact[0]?.name ?? '—' },
      { label: 'Readiness', value: (m) => m.status, render: (m) => <><Badge>{m.status}</Badge>{m.status === 'Shortage' && <div><Btn size="sm" perm="req.create" onClick={() => A.createRequisition(m.id)}>Raise requisition</Btn></div>}</> }]} /></Card>;
}

export function ProjectFinance({ p }: { p: Project }) {
  const db = useDb(); const f = finance(db, p);
  return (<>
    <div className="stats"><Stat label="Order value" value={inr(p.value)} /><Stat label="Approved budget" value={inr(p.budget)} /><Stat label="Actual booked" value={inr(f.actual)} /><Stat label="Commitments" value={inr(f.committed)} /><Stat label="Estimate at completion" value={inr(f.eac)} note={`${f.variancePct}% over budget`} t={f.variancePct > db.settings.costVarianceThreshold ? 'bad' : undefined} /><Stat label="Contribution margin" value={`${f.marginPct}%`} note={`Baseline ${f.baselineMarginPct}%`} t={f.marginPct < f.baselineMarginPct ? 'warn' : 'good'} /></div>
    <Ai title="Project Margin Early Warning">{!f.drivers.length ? <p>No recorded cost or scope event is changing the margin.</p> : <><p>Estimated margin moves from <b>{f.baselineMarginPct}%</b> to <b>{f.marginPct}%</b> ({inr(f.variance)}). Source transactions and assumptions:</p><ul>{f.drivers.map((d) => <li key={d.label + d.evidence}><b>{d.label}: {inr(d.amount)}</b> — {d.assumption} · <Ref id={d.evidence} /></li>)}</ul></>}</Ai>
    <div className="split">
      <Card title="Margin drivers"><HBars format={inr} color="var(--s2)" data={f.drivers.map((d) => ({ label: d.label, value: d.amount }))} />{!f.drivers.length && <Empty title="No variance drivers" />}</Card>
      <Card title="Cost by category" flush><div className="table-scroll"><table><thead><tr><th>Category</th><th className="num">Budget</th><th className="num">Actual</th><th className="num">Committed</th><th className="num">Remaining</th></tr></thead><tbody>{f.lines.map((l) => <tr key={l.category}><td>{l.category}</td><td className="num">{inr(l.budget)}</td><td className="num">{inr(l.actual)}</td><td className="num">{inr(l.committed)}</td><td className={`num ${l.budget - l.actual - l.committed < 0 ? 'bad-text' : ''}`}>{inr(l.budget - l.actual - l.committed)}</td></tr>)}</tbody></table></div></Card>
    </div>
    <Card title="Billing milestones, advance and retention" sub={`Received ${inr(f.received)} · outstanding ${inr(p.value - f.received)}`} flush><Table name="billing" search={false} rows={f.billing} cols={[{ label: 'Reference', value: (b) => b.id }, { label: 'Milestone', value: (b) => b.milestone }, { label: 'Amount', value: (b) => b.amount, render: (b) => inr(b.amount), num: true }, { label: 'Due', value: (b) => b.due, render: (b) => fmtDate(b.due) }, { label: 'Status', value: (b) => b.status, render: (b) => <Badge>{b.status === 'Invoiced' && b.due < TODAY ? 'Overdue' : b.status}</Badge> }, { label: '', value: () => '', render: (b) => b.status !== 'Paid' && <Btn size="sm" perm="finance.edit" onClick={() => A.invoiceStep(b.id)}>{b.status === 'Pending' ? 'Raise invoice reference' : 'Record receipt'}</Btn> }]} /></Card>
    <Card title="Cost transactions" flush><Table name="cost entries" rows={db.costs.filter((c) => c.projectId === p.id)} filters={[{ label: 'Type', value: (c) => c.type }, { label: 'Category', value: (c) => c.category }]} cols={[{ label: 'Date', value: (c) => c.date, render: (c) => fmtDate(c.date) }, { label: 'Category', value: (c) => c.category }, { label: 'Type', value: (c) => c.type }, { label: 'Amount', value: (c) => c.amount, render: (c) => inr(c.amount), num: true }, { label: 'Source', value: (c) => c.ref, render: (c) => <Ref id={c.ref} /> }, { label: 'Note', value: (c) => c.note }]} /></Card>
    <p className="muted small">Integration principle: invoices, payments and accounting entries shown here are references. The owning ERP/accounting system must be agreed before production use.</p>
  </>);
}
