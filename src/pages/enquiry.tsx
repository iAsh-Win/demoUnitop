import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Circle, FileText, FlaskConical, Pencil, Plus, Printer, ScanText, Upload } from 'lucide-react';
import { useDb, toast, askConfirm } from '../store/store';
import * as A from '../store/actions';
import { completeness, dataFlags } from '../engine/analytics';
import { PRODUCTS, PRODUCT_KEYS, SAMPLE_REPORT, extractReport, type Field, type Extraction } from '../engine/products';
import type { Attachment, Basis, Enquiry, Param, ProductKey } from '../data/types';
import { addDays, download, esc, fmtDate, fmtStamp, htmlTable, printReport, TODAY } from '../engine/core';
import { Ai, Badge, Btn, Card, Empty, FormBtn, History, Input, KV, Modal, Page, Progress, Ref, Stat, Steps, Tabs, useSteps, validate, type FieldDef } from '../ui/kit';
import { Table } from '../ui/table';

export const Ring = ({ value, label }: { value: number; label: string }) => <div className="ring" style={{ ['--v' as string]: value }}><div><strong>{value}%</strong><small>{label}</small></div></div>;
const BASES: Basis[] = ['Measured', 'Customer estimate', 'Engineering assumption'];

export function Enquiries() {
  const db = useDb(); const nav = useNavigate();
  const queue = db.enquiries.filter((e) => e.status === 'Clarification');
  return (
    <Page title="Enquiries & Technical Qualification" sub="Product-aware intake for CRP, ETP, ZLD, evaporation, drying and stripping requirements"
      actions={<Link className="btn primary" to="/enquiries/new"><Plus size={15} />New technical enquiry</Link>}>
      <div className="stats"><Stat label="Open enquiries" value={db.enquiries.filter((e) => !['Won', 'Lost'].includes(e.status)).length} /><Stat label="Clarification queue" value={queue.length} t={queue.length ? 'warn' : undefined} /><Stat label="In technical review" value={db.enquiries.filter((e) => e.status === 'Technical Review').length} /><Stat label="Feasibility approved" value={db.enquiries.filter((e) => e.status === 'Feasibility Approved').length} t="good" /></div>
      <Tabs tabs={['All enquiries', 'Clarification queue', 'Technical review queue']} counts={{ 'Clarification queue': queue.length }}>{(t) => t === 'Technical review queue' ? (
        <Card flush><Table name="reviews" rows={db.reviews} onRow={(r) => nav(`/enquiries/${r.enquiryId}?tab=Feasibility`)} filters={[{ label: 'Status', value: (r) => r.status }, { label: 'Queue', value: (r) => r.queue }]}
          cols={[{ label: 'Review', value: (r) => r.id }, { label: 'Enquiry', value: (r) => r.enquiryId, render: (r) => <Ref id={r.enquiryId} /> }, { label: 'Queue', value: (r) => r.queue }, { label: 'Discipline', value: (r) => r.discipline }, { label: 'Assignee', value: (r) => r.assignee }, { label: 'Open risks', value: (r) => r.risks.length, num: true }, { label: 'Status', value: (r) => r.status, render: (r) => <Badge>{r.status}</Badge> }]} /></Card>
      ) : (
        <Card flush><Table name="enquiries" rows={t === 'Clarification queue' ? queue : db.enquiries} onRow={(e) => nav(`/enquiries/${e.id}`)} filters={[{ label: 'Status', value: (e) => e.status }, { label: 'Product', value: (e) => PRODUCTS[e.product].short }, { label: 'Priority', value: (e) => e.priority }]}
          cols={[{ label: 'Enquiry', value: (e) => e.id, render: (e) => <><b className="mono">{e.id}</b><br /><small className="muted">{e.application}</small></> }, { label: 'Customer', value: (e) => db.customers.find((c) => c.id === e.customerId)?.name ?? '' }, { label: 'Product', value: (e) => PRODUCTS[e.product].short, render: (e) => <span className="tag">{PRODUCTS[e.product].short}</span> },
            { label: 'Completeness', value: (e) => completeness(e).score, render: (e) => <Progress value={completeness(e).score} label /> }, { label: 'Received', value: (e) => e.created, render: (e) => fmtDate(e.created) }, { label: 'Priority', value: (e) => e.priority, render: (e) => <Badge>{e.priority}</Badge> }, { label: 'Status', value: (e) => e.status, render: (e) => <Badge>{e.status}</Badge> }]} /></Card>
      )}</Tabs>
    </Page>
  );
}

export function NewEnquiry() {
  const db = useDb(); const nav = useNavigate(); const [sp] = useSearchParams();
  const [step, setStep] = useState(0);
  const [v, setV] = useState<Record<string, string>>({ customerId: sp.get('customer') ?? '', product: sp.get('product') ?? '', country: 'India', priority: 'Medium', source: 'Website enquiry' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tech, setTech] = useState<Record<string, { value: string; unit: string; basis: Basis }>>({});
  const [files, setFiles] = useState<{ name: string; kind: string; content?: string }[]>([]);
  const product = v.product ? PRODUCTS[v.product as ProductKey] : undefined;
  const cust = db.customers.find((c) => c.id === v.customerId);
  const set = (k: string, x: string) => setV((s) => {
    const n = { ...s, [k]: x };
    if (k === 'customerId') { const c = db.customers.find((y) => y.id === x); if (c) Object.assign(n, { contact: c.contacts[0].name, designation: c.contacts[0].role, email: c.contacts[0].email, phone: c.contacts[0].phone, site: c.plants[0].name, country: c.country }); }
    return n;
  });
  const f = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, required: true, ...extra });
  const s1: FieldDef[] = [f('customerId', 'Customer', { type: 'select', options: db.customers.filter((c) => !c.duplicateFlag).map((c) => [c.id, c.name]) }), f('site', 'Plant / site location'), f('contact', 'Contact person'), f('designation', 'Designation'), f('email', 'Email', { type: 'email' }), f('phone', 'Telephone', { type: 'tel' }), f('country', 'Country'), f('source', 'Lead source', { type: 'select', options: db.master['Lead sources'] })];
  const s2: FieldDef[] = [f('application', 'Industry application'), f('outcome', 'Required treatment or recovery outcome'), f('capacity', 'Daily operating capacity', { placeholder: 'e.g. 180 m³/day' }), f('timeline', 'Required completion timeline'), f('priority', 'Priority', { type: 'select', options: ['High', 'Medium', 'Low'] }), f('process', 'Existing process description', { type: 'textarea', required: false })];
  const draftEnq = { product: v.product || 'ZLD', params: Object.fromEntries(Object.entries(tech).filter(([, x]) => x.value).map(([k, x]) => [k, { ...x, source: 'Enquiry form', received: TODAY, verified: false, history: [] }])), attachments: files.map((x, i) => ({ ...x, id: String(i), date: TODAY })) } as unknown as Enquiry;
  const comp = completeness(draftEnq);
  const next = () => {
    const fields = step === 0 ? s1 : step === 1 ? s2 : [];
    const e = validate(fields, v);
    if (step === 0 && !v.product) e.product = 'Select a product';
    setErrors(e);
    if (step === 2) { const bad = product!.fields.find((x) => { const t = tech[x.key]; return t?.value && x.units?.length && !x.options && x.units[0] !== '—' && Number.isNaN(+t.value.replace(/,/g, '')) && !/sample/i.test(x.key); }); if (bad && x_numeric(bad)) return toast(`${bad.label} should be numeric`, 'error'); }
    if (!Object.keys(e).length) { setStep(step + 1); window.scrollTo(0, 0); document.querySelector('.workspace')?.scrollTo(0, 0); }
    else toast('Please correct the highlighted fields', 'error');
  };
  const x_numeric = (x: Field) => !!x.units?.length;
  const save = () => {
    const params = draftEnq.params as Record<string, Param>;
    const id = A.createEnquiry(v, params, files.map((x, i) => ({ ...x, id: `ATT-NEW-${i + 1}`, date: TODAY })));
    if (id) nav(`/enquiries/${id}`);
  };
  const groups = product ? [...new Set(product.fields.map((x) => x.group))] : [];
  return (
    <Page crumbs={[['Enquiries', '/enquiries'], ['New technical enquiry']]} title="New technical enquiry" sub="The product selection changes the technical questions and supporting documents">
      <ol className="stepper">{['Customer & product', 'Requirement', 'Technical intake', 'Documents & submit'].map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}><button disabled={i > step} onClick={() => setStep(i)}><span>{i < step ? '✓' : i + 1}</span>{s}</button></li>)}</ol>
      {step === 0 && <>
        <Card title="Product or solution category"><div className="product-grid">{PRODUCT_KEYS.map((k) => <button key={k} className={v.product === k ? 'on' : ''} aria-pressed={v.product === k} onClick={() => { set('product', k); setTech({}); setFiles([]); }}><span className="tag">{PRODUCTS[k].short}</span><b>{PRODUCTS[k].name}</b><small>{PRODUCTS[k].blurb}</small><em>{PRODUCTS[k].fields.filter((x) => x.req).length} mandatory inputs</em></button>)}</div>{errors.product && <p className="error">{errors.product}</p>}</Card>
        <Card title="Customer and contact"><div className="form-grid">{s1.map((x) => <Input key={x.name} f={x} value={v[x.name] ?? ''} error={errors[x.name]} onChange={(y) => set(x.name, y)} />)}</div></Card></>}
      {step === 1 && <Card title="Requirement"><div className="form-grid">{s2.map((x) => <Input key={x.name} f={x} value={v[x.name] ?? ''} error={errors[x.name]} onChange={(y) => set(x.name, y)} />)}</div></Card>}
      {step === 2 && product && <>
        <div className="banner info"><FlaskConical size={16} /><span><b>{product.name}</b> intake for {cust?.name}. Mandatory fields are marked *. Incomplete enquiries enter the clarification queue — nothing is assumed.</span></div>
        {groups.map((g) => <Card key={g} title={g}><div className="tech-grid">{product.fields.filter((x) => x.group === g).map((x) => { const t = tech[x.key] ?? { value: '', unit: x.units?.[0] ?? '', basis: 'Customer estimate' as Basis }; const up = (p: Partial<typeof t>) => setTech({ ...tech, [x.key]: { ...t, ...p } }); return (
          <div key={x.key} className="tech-field"><label>{x.label}{x.req && <em>*</em>}</label><div>
            {x.options ? <select aria-label={x.label} value={t.value} onChange={(e) => up({ value: e.target.value })}><option value="">Select…</option>{x.options.map((o) => <option key={o}>{o}</option>)}</select> : <input aria-label={x.label} type={x.key === 'sampleDate' ? 'date' : 'text'} value={t.value} onChange={(e) => up({ value: e.target.value })} />}
            {!!x.units?.length && x.units[0] !== '—' && <select aria-label={`${x.label} unit`} className="unit" value={t.unit} onChange={(e) => up({ unit: e.target.value })}>{x.units.map((u) => <option key={u}>{u}</option>)}</select>}
            <select aria-label={`${x.label} data basis`} className="basis" value={t.basis} onChange={(e) => up({ basis: e.target.value as Basis })}>{BASES.map((b) => <option key={b}>{b}</option>)}</select></div></div>); })}</div></Card>)}</>}
      {step === 3 && product && <div className="split wide-left">
        <Card title="Attachments and laboratory reports">{product.docs.map((d) => { const have = files.filter((x) => x.kind === d); return (
          <div key={d} className="doc-slot"><div><b>{d}</b>{have.map((h) => <span key={h.name} className="chip"><FileText size={13} />{h.name}<button aria-label={`Remove ${h.name}`} onClick={() => setFiles(files.filter((x) => x !== h))}>×</button></span>)}{!have.length && <small className="muted">Not attached</small>}</div>
            <FileBtn onFile={(name, content) => setFiles([...files, { name, kind: d, content }])} /></div>); })}
          <Btn kind="ghost" icon={<FlaskConical size={14} />} onClick={() => setFiles([...files.filter((x) => x.name !== 'Sample_water_analysis.txt'), { name: 'Sample_water_analysis.txt', kind: product.docs[0], content: SAMPLE_REPORT }])}>Attach sample laboratory report</Btn></Card>
        <Card title="Completeness check"><Ring value={comp.score} label={`${comp.done}/${comp.total} items`} />{comp.missing.length ? <><p><b>{comp.missing.length} missing</b> — will enter the clarification queue:</p><ul className="small">{comp.missing.slice(0, 8).map((m) => <li key={m.id}>{m.label}</li>)}{comp.missing.length > 8 && <li>…and {comp.missing.length - 8} more</li>}</ul></> : <p className="good-text">Complete — technical review will start automatically.</p>}</Card></div>}
      <div className="form-foot sticky">{step > 0 ? <Btn icon={<ArrowLeft size={14} />} onClick={() => setStep(step - 1)}>Back</Btn> : <Btn kind="ghost" onClick={() => askConfirm({ title: 'Discard this enquiry?', body: 'Entered information will be lost.', danger: true, confirm: 'Discard', onConfirm: () => nav('/enquiries') })}>Cancel</Btn>}
        <span className="grow" />{step < 3 ? <Btn kind="primary" onClick={next}>Continue<ArrowRight size={14} /></Btn> : <Btn kind="primary" perm="enquiry.edit" onClick={save}>Save enquiry</Btn>}</div>
    </Page>
  );
}

function FileBtn({ onFile, label = 'Upload file' }: { onFile: (name: string, content?: string) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (<><input ref={ref} type="file" hidden accept=".txt,.csv,.pdf,.png,.jpg,.jpeg,.xlsx,.docx" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 400_000) return toast('For this browser demo, attach a file under 400 KB', 'error'); if (/\.(txt|csv)$/i.test(f.name)) f.text().then((t) => onFile(f.name, t)); else onFile(f.name); }} /><Btn size="sm" icon={<Upload size={14} />} onClick={() => ref.current?.click()}>{label}</Btn></>);
}

export function clarificationText(e: Enquiry, customer: string) {
  const c = completeness(e); const uncertain = Object.entries(e.params).filter(([, p]) => p.note);
  const label = (k: string) => PRODUCTS[e.product].fields.find((f) => f.key === k)?.label ?? k;
  return `Dear ${e.contact},\n\nThank you for your ${PRODUCTS[e.product].name} enquiry (${e.id}) for ${customer}. To complete our technical assessment, please share:\n\n${c.missing.map((m, i) => `${i + 1}. ${m.label}${m.kind === 'Document' ? ' (document)' : ''}`).join('\n') || '— No mandatory items are missing.'}${uncertain.length ? `\n\nPlease also confirm:\n${uncertain.map(([k, p]) => `• ${label(k)} (${p.value} ${p.unit}) — ${p.note}`).join('\n')}` : ''}\n\nPlease state units and sampling date with each result.\n\nRegards,\n${e.techOwner}\nUnitop Aquacare — Process Engineering (demo)`;
}

export function EnquiryDetail() {
  const { id } = useParams(); const db = useDb(); const nav = useNavigate();
  const e = db.enquiries.find((x) => x.id === id);
  if (!e) return <Page title="Enquiry not found"><Empty title="No such enquiry" action={<Link className="btn" to="/enquiries">Back</Link>} /></Page>;
  const c = completeness(e); const p = PRODUCTS[e.product]; const cust = db.customers.find((x) => x.id === e.customerId)!;
  const review = db.reviews.find((r) => r.enquiryId === e.id); const quote = db.quotes.find((q) => q.enquiryId === e.id);
  return (
    <Page crumbs={[['Enquiries', '/enquiries'], [e.id]]} title={`${cust.name} — ${e.application}`} sub={<><span className="tag">{p.short}</span> <span className="mono">{e.id}</span> · version {e.version} · received {fmtDate(e.created)}</>}
      actions={<><Badge>{e.status}</Badge>
        {e.status === 'Clarification' && (c.missing.length === 0 ? <Btn kind="primary" perm="enquiry.edit" onClick={() => A.submitForReview(e.id)}>Submit for technical review</Btn>
          : <FormBtn perm="feasibility.decide" label="Accept with open items" title="Accept incomplete enquiry" fields={[{ name: 'why', label: 'Justification', type: 'textarea', required: true }]} onSubmit={(v) => A.submitForReview(e.id, v.why)} />)}
        {e.status === 'Feasibility Approved' && !quote && <Btn kind="primary" perm="quote.edit" onClick={() => { const q = A.createProposal(e.id); if (q) nav(`/proposals/${q}`); }}>Create proposal draft</Btn>}
        {quote && <Link className="btn" to={`/proposals/${quote.id}`}>Open {quote.id}</Link>}</>}>
      <div className="summary-strip">
        <Ring value={c.score} label="technical completeness" />
        <ul className="checks">
          <li className={e.attachments.length ? 'ok' : ''}>{e.attachments.length ? <CheckCircle2 size={15} /> : <Circle size={15} />}{e.attachments.length ? `${e.attachments.length} attachment(s) uploaded` : 'No laboratory report yet'}</li>
          <li className={c.missing.length ? '' : 'ok'}>{c.missing.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}{c.missing.length ? `${c.missing.length} mandatory item(s) require input` : 'All mandatory items present'}</li>
          <li className={c.unverified.length ? '' : 'ok'}>{c.unverified.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}{c.unverified.length ? `${c.unverified.length} value(s) await engineering verification` : 'Values verified'}</li>
          <li className={review?.decision ? 'ok' : ''}>{review?.decision ? <CheckCircle2 size={15} /> : <Circle size={15} />}{review?.decision ? review.decision.outcome : review ? `Technical review ${review.status.toLowerCase()}` : 'Technical review pending'}</li>
        </ul>
        <p className="muted small">Score = {c.done} of {c.total} defined checklist items (mandatory parameters + required documents). It is calculated, never estimated by AI.</p>
      </div>
      <Tabs tabs={['Technical data', 'Documents & AI extraction', 'Clarifications', 'Feasibility', 'Overview']} counts={{ 'Documents & AI extraction': e.attachments.length, Clarifications: e.clarifications.length }}>{(t) =>
        t === 'Technical data' ? <TechData e={e} />
          : t === 'Documents & AI extraction' ? <Extract e={e} />
            : t === 'Clarifications' ? <Clarify e={e} customer={cust.name} />
              : t === 'Feasibility' ? <Feasibility e={e} />
                : <div className="split"><Card title="Enquiry"><KV items={[['Customer', <Ref id={cust.id} label={cust.name} />], ['Site', e.site], ['Contact', `${e.contact}, ${e.designation}`], ['Email', e.email], ['Telephone', e.phone], ['Country', e.country], ['Industry', e.industry], ['Product', p.name], ['Required outcome', e.outcome], ['Daily capacity', e.capacity], ['Existing process', e.process], ['Timeline', e.timeline], ['Sales owner', e.salesOwner], ['Technical owner', e.techOwner], ['Priority', e.priority], ['CRM lead', e.leadId ? <Ref id={e.leadId} /> : '—']]} /></Card><History ids={[e.id, ...(review ? [review.id] : [])]} /></div>}</Tabs>
    </Page>
  );
}

function TechData({ e }: { e: Enquiry }) {
  const p = PRODUCTS[e.product];
  const entered = Object.entries(e.params).filter(([, x]) => x.value && !x.verified).map(([k]) => k);
  const flags = dataFlags(e);
  const edit = (f: Field, x?: Param) => <FormBtn size="sm" kind="ghost" perm="enquiry.edit" icon={x ? <Pencil size={13} /> : <Plus size={13} />} label={x ? 'Revise' : 'Add'} title={`${f.label}`} fields={[
    { name: 'value', label: 'Value', required: true, value: x?.value, ...(f.options ? { type: 'select' as const, options: f.options } : {}) },
    ...(f.units?.length ? [{ name: 'unit', label: 'Unit', type: 'select' as const, options: f.units, value: x?.unit || f.units[0], required: true }] : []),
    { name: 'basis', label: 'Data basis', type: 'select', options: BASES, value: x?.basis ?? 'Measured', required: true }, { name: 'source', label: 'Source', value: x?.source, required: true }, { name: 'note', label: 'Notes', type: 'textarea', value: x?.note }]}
    onSubmit={(v) => A.updateParam(e.id, f.key, { value: v.value, unit: v.unit ?? '', basis: v.basis as Basis, source: v.source, note: v.note || undefined })} />;
  return (<>
    {flags.map((f) => <div key={f} className="banner warn"><AlertTriangle size={16} /><span><b>Data consistency:</b> {f}</span></div>)}
    <Card title={`${p.name} technical intake`} sub="Value, unit, source, date, basis and verification are tracked per field" flush action={entered.length > 0 && <Btn size="sm" kind="good" perm="enquiry.verify" icon={<CheckCircle2 size={14} />} onClick={() => askConfirm({ title: `Verify ${entered.length} value(s)?`, body: 'You confirm that the entered values have been checked against their sources. Your name and time are recorded.', confirm: 'Verify', onConfirm: () => A.verifyParam(e.id, entered) })}>Verify all entered</Btn>}>
      <Table name="parameters" page={60} rows={p.fields} filters={[{ label: 'Group', value: (f) => f.group }, { label: 'State', value: (f) => (!e.params[f.key]?.value ? (f.req ? 'Missing' : 'Optional') : e.params[f.key].verified ? 'Verified' : 'Pending') }]}
        cols={[{ label: 'Parameter', value: (f) => f.label, render: (f) => <>{f.label}{f.req && <em className="req">*</em>}<br /><small className="muted">{f.group}</small></> },
          { label: 'Value', value: (f) => e.params[f.key]?.value ?? '', render: (f) => { const x = e.params[f.key]; return x?.value ? <><b>{x.value}</b> {x.unit !== '—' && x.unit}{x.note && <><br /><small className="warn-text">{x.note}</small></>}</> : <span className="muted">—</span>; } },
          { label: 'Basis', value: (f) => e.params[f.key]?.basis ?? '' }, { label: 'Source', value: (f) => e.params[f.key]?.source ?? '', render: (f) => { const x = e.params[f.key]; return x ? <>{x.source}<br /><small className="muted">{fmtDate(x.received)}{x.history.length ? ` · ${x.history.length} revision(s): ${x.history[x.history.length - 1].text}` : ''}</small></> : '—'; } },
          { label: 'Verification', value: (f) => (!e.params[f.key]?.value ? (f.req ? 'Missing' : 'Optional') : e.params[f.key].verified ? 'Verified' : 'Pending'), render: (f) => { const x = e.params[f.key]; return !x?.value ? <Badge t={f.req ? 'bad' : 'mute'}>{f.req ? 'Missing' : 'Optional'}</Badge> : x.verified ? <><Badge>Verified</Badge><br /><small className="muted">{x.reviewer}</small></> : <><Badge>Pending</Badge> <Btn size="sm" kind="ghost" perm="enquiry.verify" onClick={() => A.verifyParam(e.id, [f.key])}>Verify</Btn></>; } },
          { label: '', value: () => '', render: (f) => edit(f, e.params[f.key]) }]} />
    </Card></>);
}

function Extract({ e }: { e: Enquiry }) {
  const [selected, setSelected] = useState<string>(() => e.attachments.find((a) => a.content)?.id ?? e.attachments[0]?.id ?? '');
  const att: Attachment | undefined = e.attachments.find((a) => a.id === selected) ?? e.attachments.find((a) => a.content);
  const run = useSteps(['Reading document text', 'Identifying parameter names', 'Reading values, units and dates', 'Checking against the product checklist']);
  const [pick, setPick] = useState<Record<string, boolean>>({}); const [hover, setHover] = useState<number | null>(null); const [preview, setPreview] = useState(false);
  const res = run.done && att?.content ? extractReport(att.content, e.product) : null;
  const chosen = (x: Extraction) => pick[x.key] ?? x.confidence >= 70;
  const add = (name: string, content?: string) => { const id = A.addAttachment(e.id, { name, kind: PRODUCTS[e.product].docs[0], content }); if (typeof id === 'string') { setSelected(id); run.reset(); setPick({}); } };
  const c = completeness(e);
  return (<>
    <Card title="Technical Intake Copilot" sub="Extracts only what is written in the document; units are never converted and missing chemistry is never inferred"
      action={<><Btn size="sm" kind="ghost" onClick={() => download('Sample_water_analysis.txt', SAMPLE_REPORT)}>Download sample</Btn><FileBtn label="Upload report" onFile={add} /><Btn size="sm" icon={<FlaskConical size={14} />} perm="enquiry.edit" onClick={() => add(`Lab_report_${e.id.slice(-3)}_${e.attachments.length + 1}.txt`, SAMPLE_REPORT)}>Use sample report</Btn></>}>
      {!e.attachments.length ? <Empty title="No documents attached" hint="Upload a .txt or .csv laboratory report, or use the sample report." /> : <>
        <div className="chips">{e.attachments.map((a) => <button key={a.id} className={att?.id === a.id ? 'on' : ''} onClick={() => { setSelected(a.id); run.reset(); setPick({}); }}><FileText size={13} />{a.name}{a.extracted ? ' ✓' : ''}</button>)}</div>
        {att && !att.content && <div className="banner info"><FileText size={16} /><span><b>{att.name}</b> is stored with the enquiry. Reading PDF or image content needs a document service that this frontend demo does not include — use a .txt/.csv report or the sample to see extraction.</span></div>}
        {att?.content && run.index < 0 && <div className="center"><Btn kind="primary" icon={<ScanText size={16} />} onClick={run.start}>Extract parameters from {att.name}</Btn><Btn kind="ghost" onClick={() => setPreview(true)}>Preview document</Btn></div>}
        {run.running && <Steps s={run} />}
        {res && att && <div className="extract">
          <div className="source-doc"><h5>Source document — {att.name}</h5><pre>{att.content!.split('\n').map((l, i) => { const x = res.items.find((k) => k.line === i); return <span key={i} className={x ? `hit ${x.confidence < 70 ? 'low' : ''} ${hover === i ? 'hover' : ''}` : ''} onMouseEnter={() => x && setHover(i)} onMouseLeave={() => setHover(null)}>{l || ' '}{'\n'}</span>; })}</pre></div>
          <div><h5>Extracted values — {res.items.length} found{res.date ? `, sampled ${res.date}` : ''}</h5>
            {!res.items.length ? <Empty title="Nothing could be extracted" hint="No parameter names from this product checklist were found." /> : <div className="table-scroll"><table><thead><tr><th /><th>Parameter</th><th>Value</th><th>Unit</th><th>Confidence</th></tr></thead><tbody>{res.items.map((x) => <tr key={x.key} className={hover === x.line ? 'hl' : ''} onMouseEnter={() => setHover(x.line)} onMouseLeave={() => setHover(null)}>
              <td><input type="checkbox" aria-label={`Accept ${x.label}`} checked={chosen(x)} onChange={(ev) => setPick({ ...pick, [x.key]: ev.target.checked })} /></td><td>{x.label}{x.flag && <><br /><small className="warn-text">{x.flag}</small></>}{e.params[x.key]?.value && e.params[x.key].value !== x.value && <><br /><small className="muted">Replaces {e.params[x.key].value} {e.params[x.key].unit}</small></>}</td><td><b>{x.value}</b></td><td>{x.unit || <em className="warn-text">none</em>}</td><td><span className={`conf ${x.confidence >= 90 ? 'good' : x.confidence >= 70 ? 'warn' : 'bad'}`}>{x.confidence}%</span></td></tr>)}</tbody></table></div>}
            {res.missed.length > 0 && <p className="small"><b>Not found in document:</b> {res.missed.map((m) => m.label).join(', ')}.</p>}
            <div className="btn-row">{att.extracted ? <span className="stamp"><CheckCircle2 size={14} />Accepted into enquiry — awaiting verification</span> : <Btn kind="primary" perm="enquiry.edit" onClick={() => A.applyExtraction(e.id, att.name, res.items.filter(chosen))}>Accept {res.items.filter(chosen).length} selected values</Btn>}<Btn kind="ghost" onClick={run.reset}>Run again</Btn></div>
            <p className="small muted">Items below 70% confidence are left unselected. A qualified engineer verifies every accepted value.</p></div></div>}
      </>}
    </Card>
    <Ai title="Structured internal summary" action={<Link className="btn default sm" to={`/enquiries/${e.id}?tab=Clarifications`}>Draft clarification request</Link>}>
      <p>{PRODUCTS[e.product].name} for {e.application.toLowerCase()}; capacity {e.capacity || 'not stated'}; objective: {e.outcome || 'not stated'}. {c.done}/{c.total} checklist items present.</p>
      {c.missing.length > 0 && <p><b>Missing:</b> {c.missing.map((m) => m.label).join(', ')}.</p>}
      {dataFlags(e).length > 0 && <p><b>Unit / consistency checks:</b> {dataFlags(e).join(' ')}</p>}
      <p><b>Recommended review queue (configured rule: product → queue):</b> {PRODUCTS[e.product].queue}.</p>
    </Ai>
    {preview && att?.content && <Modal title={att.name} onClose={() => setPreview(false)} wide><pre className="doc-text">{att.content}</pre></Modal>}
  </>);
}

function Clarify({ e, customer }: { e: Enquiry; customer: string }) {
  const draft = e.clarifications.find((x) => x.status === 'Draft');
  const [text, setText] = useState(draft?.text ?? '');
  return (<div className="split wide-left">
    <Card title="Technical clarification request" action={<Btn size="sm" kind="ghost" onClick={() => setText(clarificationText(e, customer))}>Draft from missing items</Btn>}>
      <textarea className="mail" rows={16} value={text} placeholder="Use “Draft from missing items” or write your own." onChange={(x) => setText(x.target.value)} aria-label="Clarification text" />
      <div className="btn-row"><Btn perm="enquiry.edit" disabled={!text.trim()} onClick={() => A.saveClarification(e.id, text, false)}>Save draft</Btn><Btn kind="primary" perm="enquiry.edit" disabled={!text.trim()} onClick={() => { if (A.saveClarification(e.id, text, true)) setText(''); }}>Mark as sent</Btn><span className="muted small">Email delivery is simulated.</span></div></Card>
    <Card title="Clarification log">{!e.clarifications.length ? <Empty title="No clarifications yet" /> : e.clarifications.map((q) => <div key={q.id} className="log-item"><header><span className="mono">{q.id}</span><Badge>{q.status}</Badge><small>{fmtDate(q.date)}</small></header><p className="pre">{q.text}</p>{q.response && <p className="reply"><b>Response:</b> {q.response}</p>}
      {q.status === 'Sent' && <FormBtn size="sm" label="Record response" title="Customer response" fields={[{ name: 'r', label: 'Response received', type: 'textarea', required: true }]} onSubmit={(v) => A.answerClarification(e.id, q.id, v.r)} />}</div>)}</Card></div>);
}

function Feasibility({ e }: { e: Enquiry }) {
  const db = useDb(); const nav = useNavigate();
  const r = db.reviews.find((x) => x.enquiryId === e.id); const c = completeness(e); const p = PRODUCTS[e.product];
  const similar = db.projects.filter((x) => x.product === e.product || PRODUCTS[x.product].queue === p.queue);
  if (!r) return <Card><Empty title="Technical review has not started" hint={c.missing.length ? `${c.missing.length} mandatory item(s) are missing.` : 'The enquiry is complete.'} action={<Btn kind="primary" perm="enquiry.edit" onClick={() => A.submitForReview(e.id)}>Submit for technical review</Btn>} /></Card>;
  const locked = !!r.decision;
  const list = (title: string, key: 'assumptions' | 'scope' | 'utilities' | 'risks' | 'comments', items: React.ReactNode[]) => (
    <Card title={title} action={!locked && <FormBtn size="sm" perm="enquiry.verify" icon={<Plus size={13} />} label="Add" title={`Add to ${title.toLowerCase()}`} fields={[{ name: 't', label: title, type: 'textarea', required: true }]} onSubmit={(v) => A.reviewAdd(r.id, key, v.t)} />}>{items.length ? <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="muted">None recorded.</p>}</Card>);
  const report = () => printReport(`Feasibility report ${r.id}`, `<p>Enquiry ${esc(e.id)} · ${esc(p.name)} · ${esc(e.application)}</p><h2>Decision</h2><p>${esc(r.decision ? `${r.decision.outcome} — ${r.decision.by}, ${r.decision.date}. ${r.decision.note}` : 'Pending authorised decision')}</p><h2>Process data</h2>${htmlTable(['Parameter', 'Value', 'Unit', 'Basis', 'Verified'], p.fields.filter((f) => e.params[f.key]).map((f) => { const x = e.params[f.key]; return [f.label, x.value, x.unit, x.basis, x.verified ? x.reviewer : 'No']; }))}${(['scope', 'assumptions', 'utilities'] as const).map((k) => `<h2>${k}</h2><ul>${r[k].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}<h2>Risks and constraints</h2>${htmlTable(['Level', 'Risk'], r.risks.map((x) => [x.level, x.text]))}`);
  return (<>
    <div className="banner info"><span><b>{r.id}</b> · {r.queue} · Assigned to {r.assignee}</span><Badge>{r.status}</Badge><span className="grow" /><Btn size="sm" icon={<Printer size={14} />} onClick={report}>Export report</Btn></div>
    <Ai title="Feasibility Review Assistant">
      <p><b>Available:</b> {c.done} of {c.total} checklist items. <b>Unverified:</b> {c.unverified.length ? c.unverified.map((x) => x.label).join(', ') : 'none'}.</p>
      <p><b>Missing inputs:</b> {c.missing.length ? c.missing.map((x) => x.label).join(', ') : 'none against the checklist'}. <b>Conflicts:</b> {dataFlags(e).join(' ') || 'none detected by configured checks'}.</p>
      <p><b>Customer constraints:</b> {e.timeline}; {e.params.constraints?.value ?? 'no site constraints recorded'}.</p>
      <p><b>Questions needing engineering judgement:</b> material of construction against chloride level; fouling and foaming behaviour; utility adequacy at site.</p>
      {similar.length > 0 && <p><b>Comparable records:</b> {similar.map((x) => <span key={x.id}><Ref id={x.id} /> </span>)}</p>}
      <p className="small muted">The assistant does not declare feasibility, design the plant or approve equipment selection.</p>
    </Ai>
    <div className="split">
      {list('Preliminary equipment scope', 'scope', r.scope)}{list('Technical assumptions register', 'assumptions', r.assumptions)}{list('Utilities and site requirements', 'utilities', r.utilities)}
      {list('Risk and constraint register', 'risks', r.risks.map((x) => <><Badge>{x.level}</Badge> {x.text}</>))}
      {list('Reviewer comments', 'comments', r.comments.map((x) => <>{x.text}<br /><small className="muted">{x.by} · {fmtDate(x.date)}</small></>))}
      <Card title="Required attachments">{p.docs.map((d) => { const ok = c.checks.find((k) => k.id === d)?.ok; return <p key={d} className={ok ? 'good-text' : 'warn-text'}>{ok ? '✓' : '○'} {d}</p>; })}</Card>
    </div>
    <Card title="Authorised feasibility decision">
      {r.decision ? <><p><Badge t={r.status === 'Approved' ? 'good' : 'bad'}>{r.decision.outcome}</Badge></p><p>{r.decision.note}</p><p className="stamp"><CheckCircle2 size={14} />{r.decision.by} · {fmtStamp(r.decision.date)}</p>{e.status === 'Feasibility Approved' && !db.quotes.some((q) => q.enquiryId === e.id) && <Btn kind="primary" perm="quote.edit" onClick={() => { const q = A.createProposal(e.id); if (q) nav(`/proposals/${q}`); }}>Create proposal draft</Btn>}</>
        : <><p className="muted">Requires verified data, a recorded scope and Process engineering authority. {addDays(TODAY, 0) && ''}</p><div className="btn-row">
          <FormBtn perm="feasibility.decide" kind="good" label="Approve feasibility" title="Approve feasibility" submit="Approve" fields={[{ name: 'note', label: 'Basis of decision', type: 'textarea', required: true }]} onSubmit={(v) => A.decideFeasibility(e.id, true, v.note)} />
          <FormBtn perm="feasibility.decide" kind="danger" label="Not feasible" title="Record not feasible" submit="Reject" fields={[{ name: 'note', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.decideFeasibility(e.id, false, v.note)} /></div></>}
    </Card>
  </>);
}
