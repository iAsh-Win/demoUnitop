// Dispatch & logistics, installation & commissioning.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Mic, Printer, Sparkles, Truck, Lock } from 'lucide-react';
import { useDb, useUser, toast } from '../store/store';
import * as A from '../store/actions';
import { dispatchChecks } from '../engine/analytics';
import { schedule } from '../engine/schedule';
import { addDays, esc, fmtDate, fmtStamp, htmlTable, inr, printReport, sum, TODAY } from '../engine/core';
import { Ai, Badge, Btn, Card, Empty, FormBtn, History, KV, Page, Progress, Ref, Spinner } from '../ui/kit';
import { Table } from '../ui/table';
import { ReadyList } from './projects';
import { Ring } from './enquiry';

export function Dispatches() {
  const db = useDb(); const nav = useNavigate();
  return (
    <Page title="Dispatch & Logistics" sub="Release is blocked until inspection, documentation and authorisation requirements are met">
      <Card flush><Table name="shipments" rows={db.shipments} onRow={(s) => nav(`/dispatch/${s.id}`)} filters={[{ label: 'Status', value: (s) => s.status }]} cols={[{ label: 'Shipment', value: (s) => s.id }, { label: 'Project', value: (s) => s.projectId, render: (s) => <Ref id={s.projectId} /> }, { label: 'Customer', value: (s) => db.customers.find((c) => c.id === db.projects.find((p) => p.id === s.projectId)?.customerId)?.name ?? '' }, { label: 'Weight (t)', value: (s) => +(sum(s.packages, (p) => p.weight) / 1000).toFixed(1), num: true }, { label: 'Planned', value: (s) => db.projects.find((p) => p.id === s.projectId)?.plannedDispatch ?? '', render: (s) => fmtDate(db.projects.find((p) => p.id === s.projectId)?.plannedDispatch) }, { label: 'Forecast / actual', value: (s) => s.dispatched ?? schedule(db, s.projectId).find((n) => n.kind === 'dispatch')?.forecast ?? '', render: (s) => fmtDate(s.dispatched ?? schedule(db, s.projectId).find((n) => n.kind === 'dispatch')?.forecast) }, { label: 'Readiness', value: (s) => (s.status === 'Planning' ? dispatchChecks(db, s.projectId).done / dispatchChecks(db, s.projectId).checks.length : 1), render: (s) => s.status === 'Planning' ? <Progress value={Math.round((dispatchChecks(db, s.projectId).done / dispatchChecks(db, s.projectId).checks.length) * 100)} label /> : <Badge t="good">Released</Badge> }, { label: 'Status', value: (s) => s.status, render: (s) => <Badge>{s.status}</Badge> }]} /></Card>
    </Page>
  );
}

export function ShipmentDetail() {
  const { id } = useParams(); const db = useDb(); const user = useUser();
  const s = db.shipments.find((x) => x.id === id);
  if (!s) return <Page title="Shipment not found"><Empty title="No such shipment" /></Page>;
  const p = db.projects.find((x) => x.id === s.projectId)!; const c = db.customers.find((x) => x.id === p.customerId)!;
  const r = dispatchChecks(db, p.id); const node = schedule(db, p.id).find((n) => n.kind === 'dispatch');
  const locked = s.status !== 'Planning';
  const packing = () => printReport(`Packing list — ${s.id}`, `<p>${esc(c.name)} · ${esc(p.id)} · ${esc(p.plant)}</p>${htmlTable(['Package', 'Description', 'Weight kg', 'Dimensions', 'Packed'], s.packages.map((k) => [k.id, k.description, k.weight, k.dims, k.packed ? 'Yes' : 'No']))}<p>Transporter: ${esc(s.transporter || '—')} · Vehicle: ${esc(s.vehicle || '—')}</p><p>Quality release: ${p.qualityRelease ? esc(p.qualityRelease.by + ', ' + p.qualityRelease.date) : 'NOT RELEASED'}</p>`);
  const invoice = () => printReport(`Commercial invoice reference & document checklist — ${s.id}`, htmlTable(['Document', 'State'], [['Commercial invoice (reference only — accounting system owns invoices)', s.checklist.find((x) => x.id === 'invoice')?.done ? 'Prepared' : 'Pending'], ['Packing list', 'Generated from packages'], ['Quality release certificate', p.qualityRelease ? 'Issued' : 'Pending'], ['Export documents', c.country === 'India' ? 'Not applicable (domestic)' : 'Required']]));
  return (
    <Page crumbs={[['Dispatch', '/dispatch'], [s.id]]} title={`Dispatch ${s.id}`} sub={<><Ref id={p.id} /> · {c.name} · {p.plant} · planned {fmtDate(p.plannedDispatch)} · {s.dispatched ? `dispatched ${fmtDate(s.dispatched)}` : `forecast ${fmtDate(node?.forecast)}`}</>}
      actions={<><Badge>{s.status}</Badge><Btn icon={<Printer size={14} />} onClick={packing}>Packing list</Btn><Btn onClick={invoice}>Shipping documents</Btn></>}>
      <ol className="stepper">{['Planning', 'Released', 'In Transit', 'Delivered'].map((x, i, a) => <li key={x} className={a.indexOf(s.status) === i ? 'on' : a.indexOf(s.status) > i ? 'done' : ''}><span><span>{a.indexOf(s.status) > i ? '✓' : i + 1}</span>{x}</span></li>)}</ol>
      <div className="split wide-left"><div className="col">
        <Card title="Dispatch release checklist" sub={locked ? `Released by ${s.release?.by}, ${fmtStamp(s.release?.date)}` : `${r.done} of ${r.checks.length} requirements met — automatic items come from live records`}>
          {locked ? <p className="stamp"><CheckCircle2 size={15} />All release requirements were satisfied at authorisation.</p> : <ReadyList checks={r.checks} />}
          <div className="btn-row">
            {s.status === 'Planning' && <Btn kind="primary" perm="dispatch.authorize" icon={r.ready ? <CheckCircle2 size={14} /> : <Lock size={14} />} onClick={() => A.authorizeDispatch(s.id)}>Authorise release</Btn>}
            {s.status === 'Released' && <Btn kind="primary" perm="dispatch.edit" icon={<Truck size={14} />} onClick={() => A.confirmDispatch(s.id)}>Confirm dispatch</Btn>}
            {s.status === 'In Transit' && <FormBtn kind="good" perm="dispatch.edit" label="Record proof of delivery" title="Customer receipt acknowledgement" fields={[{ name: 'by', label: 'Received by (customer)', required: true, full: true, value: c.contacts[0].name }, { name: 'damage', label: 'Damage or shortage report (leave blank if none)', type: 'textarea' }]} onSubmit={(v) => A.recordDelivery(s.id, v.by, v.damage)} />}
            {s.status === 'Delivered' && <Link className="btn primary" to={`/commissioning/${db.commissionings.find((k) => k.projectId === p.id)?.id ?? ''}`}>Plan installation</Link>}
          </div></Card>
        <Card title="Packing list" flush><div className="table-scroll"><table><thead><tr><th>Packed</th><th>Package</th><th>Description</th><th className="num">Weight (kg)</th><th>Dimensions</th></tr></thead><tbody>{s.packages.map((k) => <tr key={k.id}><td><input type="checkbox" aria-label={`Packed ${k.description}`} checked={k.packed} disabled={locked} onChange={() => A.packToggle(s.id, k.id)} /></td><td className="mono">{k.id}</td><td>{k.description}</td><td className="num">{k.weight.toLocaleString('en-IN')}</td><td>{k.dims}</td></tr>)}<tr className="total"><td /><td /><td>Total</td><td className="num">{sum(s.packages, (k) => k.weight).toLocaleString('en-IN')}</td><td /></tr></tbody></table></div></Card>
      </div><div className="col">
        <Card title="Logistics checklist">{s.checklist.map((k) => <label key={k.id} className="check-row"><input type="checkbox" checked={k.done} disabled={locked} onChange={() => A.checkToggle(s.id, k.id)} /><span><b>{k.label}</b><small>{k.done && k.by ? `${k.by} · ${fmtStamp(k.date)}` : k.id === 'photos' ? 'Attach packing photographs (simulated)' : ''}</small></span></label>)}</Card>
        <Card title="Transport" action={!locked && <FormBtn size="sm" perm="dispatch.edit" label="Edit" title="Transporter and vehicle" fields={[{ name: 't', label: 'Transporter', required: true, value: s.transporter }, { name: 'v', label: 'Vehicle number', required: true, value: s.vehicle, pattern: [/^[A-Z]{2}[-\s]?\w{2}[-\s]?\w{1,3}[-\s]?\d{3,4}$/i, 'Format like GJ-15-AB-1234'] }, { name: 'f', label: 'Freight cost (₹)', type: 'number', required: true, value: String(s.freight) }]} onSubmit={(v) => A.setTransport(s.id, v.t, v.v.toUpperCase(), +v.f)} />}><KV items={[['Transporter', s.transporter], ['Vehicle', s.vehicle], ['Freight', ['exec', 'finance', 'pm', 'dispatch', 'admin'].includes(user.role) ? inr(s.freight) : 'Restricted'], ['Quality release', p.qualityRelease ? p.qualityRelease.by : 'Pending'], ['Delivered', fmtDate(s.delivered)], ['Received by', s.receivedBy]]} />{s.damage && <p className="bad-text">Damage/shortage: {s.damage}</p>}</Card>
        <Card title="Tracking">{s.tracking.length ? <ol className="timeline">{s.tracking.map((t, i) => <li key={i}><i /><div><b>{t.text}</b><small>{t.by} · {fmtStamp(t.date)}</small></div></li>)}</ol> : <Empty title="Not yet dispatched" />}</Card>
        <History ids={[s.id]} />
      </div></div>
    </Page>
  );
}

export function Commissionings() {
  const db = useDb(); const nav = useNavigate();
  const done = (x: (typeof db.commissionings)[number]) => { const all = [...x.install, ...x.precom, ...x.tests.map((t) => ({ done: !!t.result })), { done: x.trainingDone }, { done: !!x.acceptance }]; return Math.round((all.filter((a) => a.done).length / all.length) * 100); };
  return (
    <Page title="Installation & Commissioning" sub="Site readiness, mobilisation, installation, tests, punch list and acceptance">
      <Card flush><Table name="site projects" rows={db.commissionings} onRow={(x) => nav(`/commissioning/${x.id}`)} filters={[{ label: 'Status', value: (x) => x.status }]} cols={[{ label: 'Record', value: (x) => x.id }, { label: 'Project', value: (x) => x.projectId, render: (x) => <Ref id={x.projectId} /> }, { label: 'Team', value: (x) => x.team.join(', ') || '—' }, { label: 'Readiness', value: (x) => `${x.readiness.filter((r) => r.done).length}/${x.readiness.length}` }, { label: 'Completion', value: (x) => done(x), render: (x) => <Progress value={done(x)} label /> }, { label: 'Open punch', value: (x) => x.punch.filter((p) => p.status === 'Open').length, num: true }, { label: 'Status', value: (x) => x.status, render: (x) => <Badge>{x.status}</Badge> }]} /></Card>
    </Page>
  );
}

const SECTIONS: [string, string, RegExp][] = [
  ['work', 'Work completed', /(complet|erect|align|weld|fix|laid|did|done|finish|run)/i], ['manpower', 'Manpower', /(engineer|technician|fitter|welder|helper|manpower|people|persons)/i],
  ['installed', 'Equipment installed', /(install|position|mounted|placed)/i], ['tests', 'Tests performed', /(test|check|reading|m3\/h|m³\/h|pressure|verified|kwh)/i],
  ['blockers', 'Delays and blockers', /(delay|block|wait|shortage|dip|trip|pending|not available|stopped)/i], ['customer', 'Customer dependencies', /(customer|client|their|utility|steam|power supply)/i],
  ['safety', 'Safety or quality observations', /(safety|incident|ppe|permit|quality|near miss)/i], ['next', 'Next-day plan', /(tomorrow|next day|plan to|will )/i],
];
export function draftReport(notes: string) {
  const out: Record<string, string[]> = Object.fromEntries(SECTIONS.map(([k]) => [k, []]));
  for (const s of notes.split(/(?<=[.;\n])\s+|\n/).map((x) => x.trim()).filter(Boolean)) {
    const order = ['next', 'safety', 'customer', 'blockers', 'manpower', 'tests', 'installed', 'work'];
    const key = order.find((k) => SECTIONS.find((x) => x[0] === k)![2].test(s)) ?? 'work';
    out[key].push(s);
    if (key === 'installed' && /(complet|done|finish)/i.test(s)) out.work.push(s);
  }
  return Object.fromEntries(SECTIONS.map(([k]) => [k, out[k].join(' ') || '—']));
}

export function CommissioningDetail() {
  const { id } = useParams(); const db = useDb();
  const x = db.commissionings.find((k) => k.id === id);
  const [notes, setNotes] = useState(''); const [draft, setDraft] = useState<Record<string, string> | null>(null); const [busy, setBusy] = useState(false);
  if (!x) return <Page title="Site record not found"><Empty title="No such record" action={<Link className="btn" to="/commissioning">Back</Link>} /></Page>;
  const p = db.projects.find((k) => k.id === x.projectId)!; const c = db.customers.find((k) => k.id === p.customerId)!;
  const ship = db.shipments.find((s) => s.projectId === p.id);
  const engineers = ['Suresh Iyer', 'Ajay Kadam', 'Pooja Sawant', 'Nilesh Gurav'];
  const sample = 'Positioned the evaporator skid and completed alignment of the pump. 2 engineers and 4 technicians on site. Leak test performed on condensate line, no leak. Work delayed 2 hours due to crane availability. Waiting for customer steam line connection. Toolbox safety talk held, no incident. Tomorrow we will start cable laying.';
  const generate = () => { if (!notes.trim()) return toast('Type or dictate site notes first', 'error'); setBusy(true); setDraft(null); setTimeout(() => { setDraft(draftReport(notes)); setBusy(false); }, 900); };
  const dictate = () => { const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }; const C = w.SpeechRecognition ?? w.webkitSpeechRecognition; if (!C) return toast('Voice transcription is not supported in this browser', 'error'); const r = new C(); r.lang = 'en-IN'; r.onresult = (e: any) => setNotes((n) => `${n} ${e.results[0][0].transcript}.`.trim()); r.onerror = () => toast('Microphone not available', 'error'); r.start(); toast('Listening…', 'info'); };
  const checklist = (title: string, list: 'install' | 'precom') => <Card title={title} sub={`${x[list].filter((i) => i.done).length}/${x[list].length} complete`}>{x[list].map((i, k) => <label key={i.name} className="check-row"><input type="checkbox" checked={i.done} disabled={!!x.acceptance} onChange={() => A.comToggle(x.id, list, k)} /><span><b>{i.name}</b></span></label>)}</Card>;
  const items = [...x.install, ...x.precom, ...x.tests.map((t) => ({ done: !!t.result })), { done: x.trainingDone }, { done: !!x.acceptance }];
  const dossierHtml = () => printReport(`Handover dossier — ${p.id}`, `<p>${esc(c.name)} · ${esc(p.plant)}</p><h2>Tests</h2>${htmlTable(['Test', 'Target', 'Result'], x.tests.map((t) => [t.name, t.target, t.result || 'Pending']))}<h2>Punch list</h2>${htmlTable(['Item', 'Status'], x.punch.map((t) => [t.text, t.status]))}<h2>Daily reports</h2>${htmlTable(['Date', 'By', 'Work', 'Blockers'], x.reports.map((t) => [t.date, t.by, t.work, t.blockers]))}<h2>Acceptance</h2><p>${x.acceptance ? esc(`${x.acceptance.customerSignatory}, recorded by ${x.acceptance.by}, ${x.acceptance.date}`) : 'Pending'}</p>`);
  return (
    <Page crumbs={[['Commissioning', '/commissioning'], [x.id]]} title={`Site execution — ${c.name}`} sub={<><Ref id={p.id} /> · {p.plant} · shipment <Ref id={ship?.id} /> ({ship?.status ?? '—'})</>}
      actions={<><Badge>{x.status}</Badge><Btn icon={<Printer size={14} />} onClick={dossierHtml}>Handover dossier</Btn></>}>
      {ship && ship.status !== 'Delivered' && <div className="banner info"><Truck size={16} />Installation steps unlock after proof of delivery on <Ref id={ship.id} />. Readiness and mobilisation can be prepared now.</div>}
      {x.acceptance && <div className="banner good"><CheckCircle2 size={16} /><span>Accepted by <b>{x.acceptance.customerSignatory}</b> · recorded by {x.acceptance.by}, {fmtStamp(x.acceptance.date)}.</span><span className="grow" /><Link to="/equipment">Equipment passports →</Link></div>}
      <div className="summary-strip"><Ring value={Math.round((items.filter((i) => i.done).length / items.length) * 100)} label="site completion" />
        <KV cols={3} items={[['Team', x.team.join(', ') || 'Not assigned'], ['Customer training', x.trainingDone ? 'Completed' : 'Pending'], ['Open punch items', x.punch.filter((q) => q.status === 'Open').length]]} />
        <div className="col"><FormBtn size="sm" perm="site.edit" label="Assign & mobilise" title="Mobilise engineer" fields={[{ name: 'e', label: 'Engineer / technician', type: 'select', options: engineers, required: true, full: true }]} onSubmit={(v) => A.mobilise(x.id, v.e)} />{!x.trainingDone && <Btn size="sm" perm="site.edit" onClick={() => A.training(x.id)}>Record customer training</Btn>}{!x.acceptance && <FormBtn size="sm" kind="good" perm="site.accept" label="Customer acceptance" title="Acceptance and sign-off" submit="Record acceptance" fields={[{ name: 's', label: 'Customer signatory', required: true, full: true, value: c.contacts[0].name }, { name: 'ok', label: 'Performance and handover documents accepted', type: 'checkbox', required: true }]} onSubmit={(v) => A.acceptCommissioning(x.id, v.s)} />}</div></div>
      <div className="split three">
        <Card title="Site readiness">{x.readiness.map((r, k) => <label key={r.item} className="check-row"><input type="checkbox" checked={r.done} disabled={!!x.acceptance} onChange={() => A.comToggle(x.id, 'readiness', k)} /><span><b>{r.item}</b><small className={!r.done && r.due < TODAY ? 'bad-text' : ''}>{r.party} · due {fmtDate(r.due)}</small></span></label>)}</Card>
        {checklist('Installation work packages', 'install')}{checklist('Pre-commissioning checklist', 'precom')}
      </div>
      <div className="split">
        <Card title="Commissioning & performance tests" flush><div className="table-scroll"><table><thead><tr><th>Test</th><th>Target</th><th>Result</th><th /></tr></thead><tbody>{x.tests.map((t, k) => <tr key={t.name}><td>{t.name}</td><td>{t.target}</td><td>{t.result ? <b>{t.result}</b> : <span className="muted">Pending</span>}</td><td>{!x.acceptance && <FormBtn size="sm" perm="site.edit" label="Record" title={t.name} fields={[{ name: 'r', label: `Measured result (target ${t.target})`, required: true, full: true, value: t.result }]} onSubmit={(v) => A.testResult(x.id, k, v.r)} />}</td></tr>)}</tbody></table></div></Card>
        <Card title="Punch list" action={!x.acceptance && <FormBtn size="sm" perm="site.edit" label="Add item" title="Punch-list item" fields={[{ name: 't', label: 'Item', required: true, full: true }]} onSubmit={(v) => A.addPunch(x.id, v.t)} />}>{x.punch.length ? x.punch.map((q) => <div key={q.id} className="punch"><Badge>{q.status}</Badge><span>{q.text}{q.closedBy && <small className="muted"> — closed by {q.closedBy}</small>}</span>{q.status === 'Open' && <Btn size="sm" perm="site.edit" onClick={() => A.closePunch(x.id, q.id)}>Close</Btn>}</div>) : <p className="muted">No punch items.</p>}</Card>
      </div>
      <Card title={<><Sparkles size={15} /> Site Report Assistant</>} sub="Converts notes or a voice transcript into a structured draft; the site engineer reviews before submission">
        <textarea rows={4} className="mail" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Type rough site notes…" aria-label="Site notes" />
        <div className="btn-row"><Btn kind="primary" onClick={generate} disabled={busy}>Draft daily report</Btn><Btn icon={<Mic size={14} />} onClick={dictate}>Dictate</Btn><Btn kind="ghost" onClick={() => setNotes(sample)}>Use sample notes</Btn></div>
        {busy && <Spinner label="Structuring notes…" />}
        {draft && <Ai title="Draft daily site report — review and edit"><div className="form-grid">{SECTIONS.map(([k, label]) => <label key={k} className="field"><span>{label}</span><textarea rows={2} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></label>)}</div><Btn kind="good" perm="site.edit" onClick={() => { if (A.saveSiteReport(x.id, draft as never)) { setDraft(null); setNotes(''); } }}>Submit reviewed report</Btn></Ai>}
      </Card>
      <div className="split"><Card title="Daily progress reports">{x.reports.length ? x.reports.map((r, i) => <div key={i} className="log-item"><header><b>{fmtDate(r.date)}</b><small>{r.by}</small></header><KV items={[['Work', r.work], ['Manpower', r.manpower], ['Installed', r.installed], ['Tests', r.tests], ['Blockers', r.blockers], ['Customer dependency', r.customer], ['Safety / quality', r.safety], ['Next day', r.next]]} /></div>) : <Empty title="No reports yet" hint={`First report due on mobilisation (${fmtDate(addDays(TODAY, 1))} onwards).`} />}</Card><History ids={[x.id]} /></div>
    </Page>
  );
}
