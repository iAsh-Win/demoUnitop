import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Download, Pencil, Printer, Send, Upload } from 'lucide-react';
import { useDb, useUser, can, toast } from '../store/store';
import * as A from '../store/actions';
import { quoteTotal } from '../store/actions';
import { health, latestRev, poOpenQty } from '../engine/schedule';
import { PRODUCTS } from '../engine/products';
import { addDays, diffDays, download, esc, fmtDate, fmtStamp, htmlTable, inr, printReport, sum, TODAY } from '../engine/core';
import type { Quote, Revision } from '../data/types';
import { Ai, Badge, Btn, Card, Empty, FormBtn, History, KV, Page, Progress, Ref, Stat, Tabs, Modal } from '../ui/kit';
import { Table } from '../ui/table';

const last = (q: Quote) => q.revisions[q.revisions.length - 1];
export const Restricted = ({ title }: { title: string }) => <Page title={title}><Card><Empty title="Restricted commercial data" hint="Your role is not authorised to view this information. Switch persona from the top-right menu." /></Card></Page>;

export function Proposals() {
  const db = useDb(); const nav = useNavigate(); const user = useUser();
  if (!can('finance.view', user)) return <Restricted title="Proposals & Quotations" />;
  const ready = db.enquiries.filter((e) => e.status === 'Feasibility Approved' && !db.quotes.some((q) => q.enquiryId === e.id));
  return (
    <Page title="Proposals & Quotations" sub="Versioned technical and commercial offers with authority-based approval">
      <div className="stats"><Stat label="Drafts" value={db.quotes.filter((q) => q.status === 'Draft').length} /><Stat label="Awaiting approval" value={db.quotes.filter((q) => q.status === 'In Approval').length} /><Stat label="With customer" value={db.quotes.filter((q) => q.status === 'Submitted').length} note={inr(sum(db.quotes.filter((q) => q.status === 'Submitted'), (q) => quoteTotal(last(q))))} /><Stat label="Won" value={db.quotes.filter((q) => q.status === 'Won').length} t="good" /></div>
      {ready.map((e) => <div key={e.id} className="banner info"><span><Ref id={e.id} /> has approved feasibility and no proposal yet.</span><span className="grow" /><Btn size="sm" kind="primary" perm="quote.edit" onClick={() => { const q = A.createProposal(e.id); if (q) nav(`/proposals/${q}`); }}>Create AI-assisted draft</Btn></div>)}
      <Card flush><Table name="quotations" rows={db.quotes} onRow={(q) => nav(`/proposals/${q.id}`)} filters={[{ label: 'Status', value: (q) => q.status }, { label: 'Product', value: (q) => PRODUCTS[q.product].short }]}
        cols={[{ label: 'Quotation', value: (q) => q.id, render: (q) => <><b className="mono">{q.id}</b><br /><small className="muted">{q.title}</small></> }, { label: 'Customer', value: (q) => db.customers.find((c) => c.id === q.customerId)?.name ?? '' }, { label: 'Rev', value: (q) => last(q).rev }, { label: 'Value excl. tax', value: (q) => quoteTotal(last(q)), render: (q) => inr(quoteTotal(last(q))), num: true },
          { label: 'Valid until', value: (q) => last(q).validity, render: (q) => { const d = diffDays(last(q).validity, TODAY); return <span className={q.status === 'Submitted' && d <= 10 ? 'bad-text' : ''}>{fmtDate(last(q).validity)}{q.status === 'Submitted' && d <= 10 ? ` (${d} d)` : ''}</span>; } }, { label: 'Status', value: (q) => q.status, render: (q) => <Badge>{q.status}</Badge> }]} /></Card>
    </Page>
  );
}

const proposalHtml = (q: Quote, r: Revision, customer: string) => {
  const ul = (t: string, l: string[]) => `<h2>${t}</h2><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const total = quoteTotal(r);
  return `<p><b>${esc(q.id)} Rev ${r.rev}</b> · ${esc(customer)} · ${esc(fmtDate(r.date))}</p><h2>Technical summary</h2><p>${esc(r.techSummary)}</p>${ul('Scope of supply', r.scope)}${ul('Optional items', r.optional)}${ul('Exclusions', r.exclusions)}${ul('Customer responsibilities', r.customerResp)}${ul('Assumptions', r.assumptions)}<h2>Commercial</h2>${htmlTable(['Item', 'Value'], [['Price excluding tax', `${r.currency} ${total.toLocaleString('en-IN')}`], ['Tax', `GST ${r.taxPct}% = ${Math.round(total * r.taxPct / 100).toLocaleString('en-IN')}`], ['Delivery', `${r.deliveryWeeks} weeks`], ['Warranty', `${r.warrantyMonths} months from commissioning`], ['Validity', fmtDate(r.validity)]])}<h2>Payment milestones</h2>${htmlTable(['Milestone', '%'], r.payment.map((p) => [p.milestone, p.pct]))}`;
};

export function ProposalDetail() {
  const { id } = useParams(); const db = useDb(); const nav = useNavigate(); const user = useUser();
  const q = db.quotes.find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  if (!can('finance.view', user)) return <Restricted title="Quotation" />;
  if (!q) return <Page title="Quotation not found"><Empty title="No such quotation" /></Page>;
  const r = last(q); const total = quoteTotal(r); const cust = db.customers.find((c) => c.id === q.customerId)!;
  const zero = Object.entries(r.costs).filter(([, v]) => !v).map(([k]) => k);
  const stages = ['Draft', 'In Approval', 'Approved', 'Submitted', q.status === 'Lost' ? 'Lost' : 'Won'];
  const at = stages.indexOf(q.status);
  const approver = total > db.settings.quoteApprovalLimit ? 'Director' : 'Regional Sales Manager or Director';
  return (
    <Page crumbs={[['Proposals', '/proposals'], [q.id]]} title={q.title} sub={<><span className="mono">{q.id}</span> · Rev {r.rev} · <Ref id={cust.id} label={cust.name} /> · enquiry <Ref id={q.enquiryId} /></>}
      actions={<><Btn icon={<Printer size={14} />} onClick={() => printReport(`Proposal ${q.id} Rev ${r.rev}`, proposalHtml(q, r, cust.name))}>Proposal PDF</Btn>
        {q.status === 'Draft' && <><Btn perm="quote.edit" icon={<Pencil size={14} />} onClick={() => setEdit(true)}>Edit draft</Btn><Btn kind="primary" perm="quote.edit" onClick={() => A.submitQuoteApproval(q.id)}>Send for approval</Btn></>}
        {q.status === 'In Approval' && <><Btn kind="good" perm="quote.approve" icon={<CheckCircle2 size={14} />} onClick={() => A.approveQuote(q.id, true)}>Approve</Btn><FormBtn perm="quote.approve" label="Return" title="Return for revision" fields={[{ name: 'n', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.approveQuote(q.id, false, v.n)} /></>}
        {q.status === 'Approved' && <Btn kind="primary" perm="quote.edit" icon={<Send size={14} />} onClick={() => A.sendQuote(q.id)}>Record customer submission</Btn>}
        {['Approved', 'Submitted'].includes(q.status) && <FormBtn perm="quote.edit" label="New revision" title="Create new revision" fields={[{ name: 'n', label: 'Reason for revision', type: 'textarea', required: true }]} onSubmit={(v) => A.newRevision(q.id, v.n)} />}
        {q.status === 'Submitted' && <><Btn kind="good" perm="quote.edit" onClick={() => A.markQuote(q.id, true)}>Mark won</Btn><FormBtn perm="quote.edit" kind="danger" label="Mark lost" title="Lost quotation" fields={[{ name: 'r', label: 'Reason', type: 'select', options: db.master['Lost reasons'], required: true, full: true }]} onSubmit={(v) => A.markQuote(q.id, false, v.r)} /></>}</>}>
      <ol className="stepper">{stages.map((s, i) => <li key={s} className={i === at ? 'on' : i < at ? 'done' : ''}><span><span>{i < at ? '✓' : i + 1}</span>{s}</span></li>)}</ol>
      <div className="stats"><Stat label="Price excl. tax" value={inr(total)} /><Stat label={`GST ${r.taxPct}%`} value={inr(total * r.taxPct / 100)} /><Stat label="Margin on cost" value={`${r.marginPct}%`} /><Stat label="Delivery" value={`${r.deliveryWeeks} wk`} /><Stat label="Approval authority" value={q.approval ? 'Approved' : total > db.settings.quoteApprovalLimit ? 'Director' : 'Sales Mgr'} note={q.approval ? `${q.approval.by}, ${fmtStamp(q.approval.date)}` : approver} t={q.approval ? 'good' : undefined} /></div>
      <Tabs tabs={['Proposal', 'Compare revisions', 'Purchase order review', 'Order handover', 'Negotiation & history']}>{(t) => t === 'Proposal' ? (<>
        {q.status === 'Draft' && <Ai title="Proposal Drafting Copilot">
          <p>Customer, project details and verified enquiry data are populated from <Ref id={q.enquiryId} />.</p>
          <p><b>Missing commercial inputs:</b> {zero.length ? zero.join(', ') + ' — enter authorised figures before approval.' : 'none.'}</p>
          <p><b>Open assumptions:</b> {r.assumptions.join('; ') || 'none recorded'}.</p>
          <p><b>Suggested approved scope sections:</b> operator training; performance test protocol; as-built dossier. All figures and commitments require authorised review.</p></Ai>}
        <div className="split wide-left"><div className="col">
          <Card title="Technical section"><p>{r.techSummary}</p><div className="split">{([['Scope of supply', r.scope], ['Optional items', r.optional], ['Exclusions', r.exclusions], ['Customer responsibilities', r.customerResp]] as const).map(([h, l]) => <div key={h}><h5>{h}</h5><ul>{l.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div></Card></div>
          <div className="col"><Card title="Cost components" flush><table><tbody>{Object.entries(r.costs).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{v ? inr(v) : <Badge t="warn">Missing</Badge>}</td></tr>)}<tr className="total"><td>Cost</td><td className="num">{inr(sum(Object.values(r.costs), (v) => v))}</td></tr><tr className="total"><td>Price (+{r.marginPct}%)</td><td className="num">{inr(total)}</td></tr></tbody></table></Card>
            <Card title="Terms"><KV cols={1} items={[['Warranty', `${r.warrantyMonths} months from commissioning`], ['Validity', fmtDate(r.validity)], ['Currency', r.currency]]} /><h5>Payment milestones</h5><ul>{r.payment.map((p) => <li key={p.milestone}>{p.pct}% — {p.milestone}</li>)}</ul></Card></div></div></>
      ) : t === 'Compare revisions' ? <Compare q={q} />
        : t === 'Purchase order review' ? <PoReview q={q} />
          : t === 'Order handover' ? (<Card title="Order handover checklist" sub="Created automatically when the quotation is won">
            {!q.handover ? <Empty title="No handover yet" hint="Mark the quotation as won to create the checklist." /> : <>{q.handover.map((h) => <label key={h.item} className="check-row"><input type="checkbox" checked={h.done} disabled={h.item === 'Project created'} onChange={() => A.toggleHandover(q.id, h.item)} /><span><b>{h.item}</b>{h.done && <small>{h.by} · {fmtStamp(h.date)}</small>}</span></label>)}
              <div className="btn-row">{q.projectId ? <Link className="btn primary" to={`/projects/${q.projectId}`}>Open project {q.projectId}</Link> : <Btn kind="primary" perm="project.edit" onClick={() => { const p = A.createProject(q.id); if (p) nav(`/projects/${p}`); }}>Create project and milestone plan</Btn>}</div></>}</Card>
          ) : (<div className="split"><Card title="Negotiation history" action={<FormBtn size="sm" perm="quote.edit" label="Add note" title="Negotiation note" fields={[{ name: 't', label: 'Note', type: 'textarea', required: true }]} onSubmit={(v) => A.addNegotiation(q.id, v.t)} />}>{q.negotiation.length ? <ol className="timeline">{q.negotiation.map((n, i) => <li key={i}><i /><div><b>{n.text}</b><small>{n.by} · {fmtDate(n.date)}</small></div></li>)}</ol> : <Empty title="No negotiation notes" />}</Card><History ids={[q.id]} /></div>)}</Tabs>
      {edit && <EditRevision q={q} onClose={() => setEdit(false)} />}
    </Page>
  );
}

function EditRevision({ q, onClose }: { q: Quote; onClose: () => void }) {
  const r = last(q);
  const [v, setV] = useState(() => ({ techSummary: r.techSummary, scope: r.scope.join('\n'), optional: r.optional.join('\n'), exclusions: r.exclusions.join('\n'), customerResp: r.customerResp.join('\n'), marginPct: String(r.marginPct), taxPct: String(r.taxPct), deliveryWeeks: String(r.deliveryWeeks), warrantyMonths: String(r.warrantyMonths), validity: r.validity }));
  const [costs, setCosts] = useState(() => Object.fromEntries(Object.entries(r.costs).map(([k, x]) => [k, x ? String(x) : ''])));
  const [pay, setPay] = useState(r.payment.map((p) => ({ ...p })));
  const nums = { ...Object.fromEntries(Object.entries(costs).map(([k, x]) => [k, Number(x) || 0])) };
  const preview = quoteTotal({ ...r, costs: nums, marginPct: +v.marginPct || 0 });
  const paySum = sum(pay, (p) => p.pct);
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const save = () => {
    if ([v.marginPct, v.taxPct, v.deliveryWeeks, v.warrantyMonths, ...Object.values(costs)].some((x) => x && (Number.isNaN(+x) || +x < 0))) return toast('Commercial figures must be positive numbers', 'error');
    if (v.validity < TODAY) return toast('Validity cannot be in the past', 'error');
    if (A.updateRevision(q.id, { techSummary: v.techSummary, scope: lines(v.scope), optional: lines(v.optional), exclusions: lines(v.exclusions), customerResp: lines(v.customerResp), marginPct: +v.marginPct, taxPct: +v.taxPct, deliveryWeeks: +v.deliveryWeeks, warrantyMonths: +v.warrantyMonths, validity: v.validity, costs: nums, payment: pay })) onClose();
  };
  const field = (k: keyof typeof v, label: string, type = 'text') => <label className="field"><span>{label}</span><input type={type} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  const area = (k: keyof typeof v, label: string) => <label className="field"><span>{label} (one per line)</span><textarea rows={4} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  return (
    <Modal wide title={`Edit ${q.id} Rev ${r.rev}`} onClose={onClose} footer={<><b>Price excl. tax: {inr(preview)}</b><span className="grow" /><Btn kind="ghost" onClick={onClose}>Cancel</Btn>
      <Btn onClick={() => setCosts({ Engineering: '650000', Manufacturing: '2450000', 'Bought-out equipment': '2700000', Subcontracting: '480000', 'Installation & commissioning': '560000', Freight: '340000' })}>Fill illustrative costs</Btn><Btn kind="primary" perm="quote.edit" onClick={save}>Save revision</Btn></>}>
      <h5>Cost components (₹)</h5><div className="form-grid">{Object.keys(costs).map((k) => <label key={k} className="field"><span>{k}</span><input inputMode="numeric" value={costs[k]} onChange={(e) => setCosts({ ...costs, [k]: e.target.value })} /></label>)}{field('marginPct', 'Margin %')}{field('taxPct', 'Tax %')}{field('deliveryWeeks', 'Delivery (weeks)')}{field('warrantyMonths', 'Warranty (months)')}{field('validity', 'Valid until', 'date')}</div>
      <h5>Payment milestones <span className={paySum === 100 ? 'good-text' : 'bad-text'}>({paySum}% of 100%)</span></h5><div className="form-grid">{pay.map((p, i) => <label key={p.milestone} className="field"><span>{p.milestone} %</span><input inputMode="numeric" value={p.pct} onChange={(e) => setPay(pay.map((x, k) => (k === i ? { ...x, pct: Number(e.target.value) || 0 } : x)))} /></label>)}</div>
      <label className="field full"><span>Technical summary</span><textarea rows={3} value={v.techSummary} onChange={(e) => setV({ ...v, techSummary: e.target.value })} /></label>
      <div className="form-grid">{area('scope', 'Scope')}{area('optional', 'Optional items')}{area('exclusions', 'Exclusions')}{area('customerResp', 'Customer responsibilities')}</div>
    </Modal>
  );
}

function Compare({ q }: { q: Quote }) {
  const [a, setA] = useState(Math.max(0, q.revisions.length - 2)); const [b, setB] = useState(q.revisions.length - 1);
  if (q.revisions.length < 2) return <Card><Empty title="Only one revision exists" hint="Create a new revision to compare; earlier versions are always retained." /></Card>;
  const x = q.revisions[a], y = q.revisions[b];
  const rows: [string, string, string][] = [['Price excl. tax', inr(quoteTotal(x)), inr(quoteTotal(y))], ...Object.keys(y.costs).map((k) => [k, inr(x.costs[k] ?? 0), inr(y.costs[k] ?? 0)] as [string, string, string]), ['Margin', `${x.marginPct}%`, `${y.marginPct}%`], ['Delivery', `${x.deliveryWeeks} weeks`, `${y.deliveryWeeks} weeks`], ['Warranty', `${x.warrantyMonths} months`, `${y.warrantyMonths} months`], ['Validity', fmtDate(x.validity), fmtDate(y.validity)], ['Payment', x.payment.map((p) => p.pct).join(' / '), y.payment.map((p) => p.pct).join(' / ')], ['Scope', x.scope.join('; '), y.scope.join('; ')], ['Exclusions', x.exclusions.join('; '), y.exclusions.join('; ')], ['Revision note', x.note, y.note]];
  const sel = (v: number, set: (n: number) => void) => <select aria-label="Revision" value={v} onChange={(e) => set(+e.target.value)}>{q.revisions.map((r, i) => <option key={r.rev} value={i}>Rev {r.rev}</option>)}</select>;
  const changed = rows.filter((r) => r[1] !== r[2]);
  return (<><Ai title="Revision comparison"><p>{changed.length} item(s) differ between Rev {x.rev} and Rev {y.rev}: {changed.map((c) => c[0]).join(', ')}.</p></Ai>
    <Card flush><div className="table-scroll"><table><thead><tr><th>Item</th><th>{sel(a, setA)}</th><th>{sel(b, setB)}</th></tr></thead><tbody>{rows.map(([k, l, r]) => <tr key={k} className={l !== r ? 'diff' : ''}><td>{k}</td><td>{l}</td><td>{r}</td></tr>)}</tbody></table></div></Card></>);
}

function PoReview({ q }: { q: Quote }) {
  const attach = <FormBtn perm="po.review" icon={<Upload size={14} />} kind="primary" label="Upload customer PO" title="Customer purchase order" submit="Extract and compare" intro={<p className="muted">In this demo the clause extraction is simulated from the submitted offer. Choose the sample document to compare.</p>}
    fields={[{ name: 'no', label: 'PO number', required: true, value: `CUST/PO/26-27/${q.id.slice(-3)}` }, { name: 'sample', label: 'Sample document', type: 'select', options: [['dev', 'PO with deviations'], ['ok', 'PO matching the offer']], required: true, value: 'dev' }]} onSubmit={(v) => A.attachPo(q.id, v.no, v.sample === 'dev')} />;
  if (!q.po) return <Card><Empty title="No purchase order attached" hint="Attach the customer PO to compare it clause by clause with the submitted offer." action={['Submitted', 'Won'].includes(q.status) ? attach : <span className="muted">Available after submission.</span>} /></Card>;
  const flagged = q.po.clauses.filter((c) => c.severity !== 'Match');
  return (<><Ai title="Purchase Order Comparison"><p>{flagged.length ? `${flagged.length} difference(s) found: ${flagged.map((c) => c.clause).join(', ')}. ${flagged.filter((c) => !c.decision).length} await a human decision.` : 'No differences found between the PO and the submitted offer.'}</p></Ai>
    <Card title={`${q.po.no}`} sub={`${q.po.file} · attached ${fmtDate(q.po.date)}`} flush><div className="table-scroll"><table><thead><tr><th>Clause</th><th>Submitted offer</th><th>Customer PO</th><th>Flag</th><th>Review decision</th></tr></thead><tbody>
      {q.po.clauses.map((c) => <tr key={c.clause} className={c.severity !== 'Match' ? 'diff' : ''}><td><b>{c.clause}</b></td><td>{c.offer}</td><td>{c.po}</td><td><Badge>{c.severity}</Badge></td><td>{c.decision ? <><Badge>{c.decision}</Badge><br /><small className="muted">{c.by}</small></> : c.severity === 'Match' ? <span className="muted">Not required</span> : <div className="btn-row"><Btn size="sm" perm="po.review" onClick={() => A.decideClause(q.id, c.clause, 'Accept')}>Accept</Btn><Btn size="sm" perm="po.review" onClick={() => A.decideClause(q.id, c.clause, 'Negotiate')}>Negotiate</Btn></div>}</td></tr>)}</tbody></table></div></Card></>);
}

export function Orders() {
  const db = useDb(); const nav = useNavigate(); const user = useUser();
  if (!can('finance.view', user)) return <Restricted title="Orders & Contracts" />;
  const won = db.quotes.filter((q) => q.status === 'Won' || q.po);
  const obligations = db.projects.filter((p) => !p.closed).flatMap((p) => [
    { id: p.id + 'd', project: p.id, obligation: 'Equipment dispatch', due: p.plannedDispatch, party: 'Unitop', state: health(db, p).dispatch?.doneOn ? 'Done' : health(db, p).dispatchSlip ? 'At Risk' : 'Open' },
    { id: p.id + 'c', project: p.id, obligation: 'Commissioning completion', due: p.plannedCommissioning, party: 'Unitop', state: db.commissionings.find((c) => c.projectId === p.id)?.acceptance ? 'Done' : health(db, p).finalSlip ? 'At Risk' : 'Open' },
    ...db.billing.filter((b) => b.projectId === p.id).map((b) => ({ id: b.id, project: p.id, obligation: `Payment: ${b.milestone}`, due: b.due, party: 'Customer', state: b.status === 'Paid' ? 'Done' : b.status === 'Invoiced' && b.due < TODAY ? 'Overdue' : 'Open' })),
    ...(db.commissionings.find((c) => c.projectId === p.id)?.readiness.filter((r) => r.party === 'Customer').map((r, i) => ({ id: p.id + 'r' + i, project: p.id, obligation: r.item, due: r.due, party: 'Customer', state: r.done ? 'Done' : r.due < TODAY ? 'Overdue' : 'Open' })) ?? []),
  ]);
  return (
    <Page title="Orders & Contract Management" sub="Accepted orders, PO review and contract obligations">
      <Tabs tabs={['Orders', 'Contract obligations']}>{(t) => t === 'Orders' ? <Card flush><Table name="orders" rows={won} onRow={(q) => nav(`/proposals/${q.id}?tab=Purchase+order+review`)} filters={[{ label: 'Status', value: (q) => q.status }]}
        cols={[{ label: 'Customer PO', value: (q) => q.po?.no ?? 'Awaiting' }, { label: 'Quotation', value: (q) => q.id, render: (q) => <Ref id={q.id} /> }, { label: 'Customer', value: (q) => db.customers.find((c) => c.id === q.customerId)?.name ?? '' }, { label: 'Value', value: (q) => quoteTotal(last(q)), render: (q) => inr(quoteTotal(last(q))), num: true }, { label: 'Open differences', value: (q) => q.po?.clauses.filter((c) => c.severity !== 'Match' && !c.decision).length ?? 0, num: true }, { label: 'Project', value: (q) => q.projectId ?? '', render: (q) => <Ref id={q.projectId} /> }, { label: 'Status', value: (q) => q.status, render: (q) => <Badge>{q.status}</Badge> }]} /></Card>
        : <Card flush><Table name="obligations" rows={obligations} filters={[{ label: 'Project', value: (o) => o.project }, { label: 'Party', value: (o) => o.party }, { label: 'State', value: (o) => o.state }]} cols={[{ label: 'Project', value: (o) => o.project, render: (o) => <Ref id={o.project} /> }, { label: 'Obligation', value: (o) => o.obligation }, { label: 'Responsible', value: (o) => o.party }, { label: 'Due', value: (o) => o.due, render: (o) => fmtDate(o.due) }, { label: 'State', value: (o) => o.state, render: (o) => <Badge>{o.state}</Badge> }]} /></Card>}</Tabs>
    </Page>
  );
}

// ---------- Portals: strictly scoped to the signed-in organisation ----------
export function CustomerPortal() {
  const db = useDb(); const user = useUser();
  const external = user.role === 'customer';
  const [pickId, setPick] = useState('CUS-001');
  const cid = external ? user.orgId! : pickId;
  const c = db.customers.find((x) => x.id === cid)!;
  const projects = db.projects.filter((p) => p.customerId === cid);
  const docs = db.docs.filter((d) => d.customerVisible && projects.some((p) => p.id === d.projectId));
  const approvals = docs.filter((d) => latestRev(d).status === 'Submitted to Customer');
  const clar = db.enquiries.filter((e) => e.customerId === cid).flatMap((e) => e.clarifications.filter((q) => q.status === 'Sent').map((q) => ({ e, q })));
  const readiness = db.commissionings.filter((x) => projects.some((p) => p.id === x.projectId && !p.closed)).flatMap((x) => x.readiness.map((r, i) => ({ x, r, i })).filter((k) => k.r.party === 'Customer' && !k.r.done));
  const equip = db.equipment.filter((e) => e.customerId === cid); const tickets = db.tickets.filter((t) => t.customerId === cid);
  return (
    <div className="portal">
      <Page title={`${c.name} — Customer Portal`} sub="Only records shared with your organisation are shown. Internal costs and other customers’ data are never exposed."
        actions={!external && <label className="inline">Preview as<select value={cid} onChange={(e) => setPick(e.target.value)}>{db.customers.filter((x) => !x.duplicateFlag && (db.projects.some((p) => p.customerId === x.id) || db.equipment.some((q) => q.customerId === x.id))).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}>
        <Tabs tabs={['My projects', 'Actions for me', 'Documents', 'Equipment & service']} counts={{ 'Actions for me': approvals.length + clar.length + readiness.length }}>{(t) => t === 'My projects' ? (!projects.length ? <Card><Empty title="No projects shared yet" /></Card> : <>{projects.map((p) => { const h = health(db, p); const s = db.shipments.find((x) => x.projectId === p.id); const com = db.commissionings.find((x) => x.projectId === p.id); return (
          <Card key={p.id} title={`${p.id} · ${p.name}`} action={<Badge>{p.closed ? 'Completed' : p.stage}</Badge>}>
            <Progress value={h.actual} label />
            <ol className="milestones">{h.nodes.filter((n) => n.milestone || ['dispatch', 'install', 'commission'].includes(n.kind)).map((n) => <li key={n.id} className={n.doneOn ? 'done' : ''}><i /><b>{n.name}</b><small>{n.doneOn ? `Completed ${fmtDate(n.doneOn)}` : `Expected ${fmtDate(n.forecast)}`}</small></li>)}</ol>
            <KV cols={3} items={[['Dispatch status', s?.status ?? '—'], ['Tracking', s?.tracking[0]?.text ?? 'Not yet dispatched'], ['Installation & commissioning', com?.status ?? '—']]} />
            {com && com.status === 'Commissioning' && !com.acceptance && <FormBtn perm="site.accept" kind="good" label="Sign customer acceptance" title="Customer acceptance" fields={[{ name: 's', label: 'Signatory name', required: true, value: external ? user.name : '', full: true }]} onSubmit={(v) => A.acceptCommissioning(com.id, v.s)} />}
          </Card>); })}</>)
          : t === 'Actions for me' ? (!(approvals.length + clar.length + readiness.length) ? <Card><Empty title="No pending actions" hint="You are up to date." /></Card> : <>
            {approvals.map((d) => <Card key={d.id} title={`Approval requested: ${d.title}`} sub={`${d.id} Rev ${latestRev(d).rev} · submitted ${fmtDate(latestRev(d).submitted)}`}><p><b>Changes:</b> {latestRev(d).changes}</p>{d.sections.map((s) => <p key={s.title}><b>{s.title}:</b> {s.text}</p>)}<div className="btn-row"><Btn kind="good" perm="doc.approve.customer" onClick={() => A.docStep(d.id, 'approve')}>Approve revision</Btn><FormBtn perm="doc.approve.customer" label="Reject with comments" title="Reject revision" fields={[{ name: 'c', label: 'Comments', type: 'textarea', required: true }]} onSubmit={(v) => A.docStep(d.id, 'reject', v.c)} /></div></Card>)}
            {clar.map(({ e, q }) => <Card key={q.id} title={`Technical clarification — ${e.id}`}><p className="pre">{q.text}</p><FormBtn kind="primary" label="Submit clarification" title="Your response" fields={[{ name: 'r', label: 'Response', type: 'textarea', required: true }]} onSubmit={(v) => A.answerClarification(e.id, q.id, v.r)} /></Card>)}
            {readiness.length > 0 && <Card title="Site readiness items">{readiness.map(({ x, r }) => <p key={x.id + r.item}>○ {r.item} — <Badge t={r.due < TODAY ? 'bad' : 'warn'}>due {fmtDate(r.due)}</Badge> <small className="muted">{x.projectId}</small></p>)}<p className="muted small">Unitop’s site engineer confirms completion.</p></Card>}
          </>) : t === 'Documents' ? <Card flush><Table name="shared documents" rows={docs} cols={[{ label: 'Document', value: (d) => d.id }, { label: 'Title', value: (d) => d.title }, { label: 'Revision', value: (d) => latestRev(d).rev }, { label: 'Status', value: (d) => latestRev(d).status, render: (d) => <Badge>{latestRev(d).status}</Badge> },
            { label: '', value: () => '', render: (d) => latestRev(d).status.startsWith('Approved') ? <Btn size="sm" icon={<Download size={13} />} onClick={() => download(`${d.id}_Rev${latestRev(d).rev}.txt`, `DEMO DOCUMENT\n${d.id} Rev ${latestRev(d).rev}\n${d.title}\n\n${d.sections.map((s) => `${s.title}\n${s.text}`).join('\n\n') || 'Illustrative placeholder content.'}`)}>Download</Btn> : <small className="muted">Not released</small> }]} /></Card>
            : (<>
              <Card title="Equipment warranty and service history" action={equip.length > 0 && <FormBtn perm="ticket.raise" kind="primary" label="Raise service ticket" title="Raise a service ticket" fields={[{ name: 'equipmentId', label: 'Equipment', type: 'select', options: equip.map((e) => [e.id, `${e.tag} — ${e.model}`]), required: true, full: true }, { name: 'title', label: 'Issue', required: true, full: true }, { name: 'severity', label: 'Severity / operational impact', type: 'select', options: ['Critical', 'High', 'Medium', 'Low'], required: true }, { name: 'description', label: 'Description', type: 'textarea', required: true }]} onSubmit={(v) => A.createTicket(v)} />}>
                {!equip.length ? <Empty title="No commissioned equipment yet" /> : equip.map((e) => <div key={e.id} className="log-item"><header><b>{e.tag} — {e.model}</b><Badge t={e.warrantyEnd >= TODAY ? 'good' : 'warn'}>{e.warrantyEnd >= TODAY ? `Warranty to ${fmtDate(e.warrantyEnd)}` : `Warranty ended ${fmtDate(e.warrantyEnd)}`}</Badge></header>{e.history.map((h, i) => <p key={i} className="small">{fmtDate(h.date)} · {h.type}: {h.text}</p>)}</div>)}</Card>
              <Card title="Service tickets" flush><Table name="my tickets" rows={tickets} empty="No tickets raised" cols={[{ label: 'Ticket', value: (x) => x.id }, { label: 'Issue', value: (x) => x.title }, { label: 'Severity', value: (x) => x.severity, render: (x) => <Badge>{x.severity}</Badge> }, { label: 'Status', value: (x) => x.status, render: (x) => <Badge>{x.status}</Badge> }, { label: 'Latest update', value: (x) => x.updates[0]?.text ?? '' },
                { label: 'Sign-off', value: (x) => x.signoff ?? '', render: (x) => x.status === 'Resolved' ? <FormBtn size="sm" kind="good" label="Sign off & rate" title="Sign off resolution" fields={[{ name: 'n', label: 'Your name', required: true, value: external ? user.name : '' }, { name: 'r', label: 'Rating', type: 'select', options: ['5', '4', '3', '2', '1'], required: true }]} onSubmit={(v) => A.signoffTicket(x.id, v.n, +v.r)} /> : x.signoff ? `${x.signoff} · ${x.rating}★` : '—' }]} /></Card></>)}</Tabs>
      </Page>
    </div>
  );
}

export function SupplierPortal() {
  const db = useDb(); const user = useUser();
  const external = user.role === 'supplier'; const [pick, setPick] = useState('SUP-001');
  const sid = external ? user.orgId! : pick;
  const s = db.suppliers.find((x) => x.id === sid) ?? db.suppliers[0];
  const rfqs = db.rfqs.filter((r) => r.supplierIds.includes(s.id));
  const pos = db.pos.filter((p) => p.supplierId === s.id && p.status !== 'Pending Approval');
  const certs = db.certs.filter((c) => c.supplierId === s.id);
  const missing = s.documents.filter((d) => d.status === 'Missing' || d.status === 'Rejected');
  return (
    <div className="portal">
      <Page title={`${s.name} — Supplier Portal`} sub="Only your RFQs, orders and documents are visible. Competing quotations are never shown."
        actions={<>{!external && <label className="inline">Preview as<select value={s.id} onChange={(e) => setPick(e.target.value)}>{db.suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}<Link className="btn" to="/procurement?tab=Vendor+registration">New vendor registration</Link></>}>
        <Tabs tabs={['Purchase orders', 'RFQs', 'Certificates & documents']} counts={{ RFQs: rfqs.filter((r) => r.status !== 'Awarded').length, 'Certificates & documents': missing.length }}>{(t) => t === 'Purchase orders' ? <Card flush><Table name="my purchase orders" rows={pos} empty="No purchase orders" cols={[{ label: 'PO', value: (p) => p.id }, { label: 'Item', value: (p) => p.lines[0].description }, { label: 'Open qty', value: (p) => poOpenQty(p), num: true }, { label: 'Committed', value: (p) => p.revised ?? p.promised, render: (p) => <>{fmtDate(p.revised ?? p.promised)}{p.supplierNote && <><br /><small className="warn-text">{p.supplierNote}</small></>}</> }, { label: 'Status', value: (p) => p.status, render: (p) => <Badge>{p.status}</Badge> },
          { label: 'Actions', value: () => '', render: (p) => <div className="btn-row">{p.status === 'Issued' && <Btn size="sm" kind="primary" perm="supplier.portal" onClick={() => A.acknowledgePo(p.id)}>Acknowledge</Btn>}{poOpenQty(p) > 0 && <FormBtn size="sm" perm="supplier.portal" label="Report delivery change" title={`Delivery change — ${p.id}`} fields={[{ name: 'd', label: 'New expected date', type: 'date', required: true, value: addDays(TODAY, 5) }, { name: 'r', label: 'Reason', type: 'textarea', required: true }]} onSubmit={(v) => A.supplierDateReport(p.id, v.d, v.r)} />}</div> }]} /></Card>
          : t === 'RFQs' ? (!rfqs.length ? <Card><Empty title="No RFQs received" /></Card> : <>{rfqs.map((r) => { const mine = r.quotes.find((q) => q.supplierId === s.id); return <Card key={r.id} title={`${r.id} · ${r.title}`} action={<Badge>{r.status === 'Awarded' ? (r.awardedTo === s.id ? 'Awarded' : 'Closed') : 'Open'}</Badge>}><p>Deadline {fmtDate(r.deadline)}. Items: {r.bomIds.map((b) => { const x = db.bom.find((k) => k.id === b)!; return `${x.description} — ${x.qty} ${x.uom}, ${x.spec}`; }).join('; ')}</p>{mine && <p className="good-text">Your quotation: {inr(mine.unitPrice)} × {mine.qty}, {mine.deliveryWeeks} weeks (submitted {fmtDate(mine.date)})</p>}
            {r.status !== 'Awarded' && <FormBtn perm="supplier.portal" kind="primary" label={mine ? 'Revise quotation' : 'Upload quotation'} title={`Quotation — ${r.id}`} wide fields={[{ name: 'unitPrice', label: 'Unit price (₹)', type: 'number', min: 1, required: true }, { name: 'qty', label: 'Quantity', type: 'number', min: 1, required: true, value: String(db.bom.find((b) => b.id === r.bomIds[0])?.qty) }, { name: 'taxPct', label: 'Tax %', type: 'number', required: true, value: '18' }, { name: 'deliveryWeeks', label: 'Delivery (weeks)', type: 'number', min: 1, required: true }, { name: 'spec', label: 'Offered specification', required: true, full: true }, { name: 'payment', label: 'Payment terms', required: true }, { name: 'warranty', label: 'Warranty', required: true }, { name: 'exceptions', label: 'Exceptions (separate with ;)', type: 'textarea' }]} onSubmit={(v) => A.addSupplierQuote(r.id, s.id, v)} />}</Card>; })}</>)
            : (<><Card title="Qualification documents" flush><Table name="documents" search={false} rows={s.documents} cols={[{ label: 'Document', value: (d) => d.name }, { label: 'Status', value: (d) => d.status, render: (d) => <Badge>{d.status}</Badge> }, { label: 'Reviewer note', value: (d) => d.reason ?? '—' }, { label: '', value: () => '', render: (d) => ['Missing', 'Rejected'].includes(d.status) && <Btn size="sm" perm="supplier.portal" icon={<Upload size={13} />} onClick={() => A.supplierDoc(s.id, d.name, 'Pending')}>Upload</Btn> }]} /></Card>
              <Card title="Material certificates" flush><Table name="certificates" rows={certs} empty="No certificates linked" cols={[{ label: 'Certificate', value: (c) => c.id }, { label: 'Heat no.', value: (c) => c.heatNo }, { label: 'Received', value: (c) => c.received, render: (c) => fmtDate(c.received) }, { label: 'Status', value: (c) => c.status, render: (c) => <Badge>{c.status}</Badge> }]} /></Card></>)}</Tabs>
      </Page>
    </div>
  );
}
