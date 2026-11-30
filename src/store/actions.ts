// All business actions. Permission checks and preconditions live here, so the UI cannot bypass them.
import type { DB, Doc, Enquiry, Lead, Operation, Param, Quote, Revision, Ticket, WorkOrder, ProductKey, Equipment, PoClause } from '../data/types';
import { addDays, diffDays, inr, sum, TODAY } from '../engine/core';
import { PRODUCTS, type Extraction } from '../engine/products';
import { completeness, dispatchChecks, dossier, opBlockers, nextOp } from '../engine/analytics';
import { latestRev, poOpenQty, isApproved, schedule } from '../engine/schedule';
import { tx, refuse, runRules, currentUser, type Ctx } from './store';

const get = <T extends { id: string }>(list: T[], id: string): T => list.find((x) => x.id === id) ?? refuse(`Record ${id} was not found.`);
const cname = (db: DB, id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
export const quoteTotal = (r: Revision) => Math.round((sum(Object.values(r.costs), (v) => v) * (1 + r.marginPct / 100)) / 1000) * 1000;

// ---------- Alerts & tasks ----------
export const ackAlert = (key: string) => tx('alert.manage', (db, c) => { const a = get2(db, key); a.acknowledged = { by: c.user, at: c.at }; c.log('Acknowledged exception', a.snapshot?.ref ?? key, [a.snapshot?.projectId ?? '']); }, 'Exception acknowledged');
const get2 = (db: DB, key: string) => db.alerts.find((x) => x.key === key) ?? refuse('This exception is no longer active.');
export const assignAlert = (key: string, owner: string) => tx('alert.manage', (db, c) => {
  const a = get2(db, key); a.owner = owner;
  c.task({ title: `Resolve exception: ${a.snapshot?.title}`, owner, link: a.snapshot?.ref, projectId: a.snapshot?.projectId, priority: 'High' });
  c.notify('Exception assigned', `${owner}: ${a.snapshot?.title}`, '/alerts?open=' + encodeURIComponent(key), 'Medium');
  c.log(`Assigned exception to ${owner}`, a.snapshot?.ref ?? key, [a.snapshot?.projectId ?? '']);
}, `Assigned to ${owner} with a task`);
export const resolveAlert = (key: string, note: string) => tx('alert.manage', (db, c) => {
  if (note.trim().length < 5) refuse('Add a resolution note of at least 5 characters.');
  const a = get2(db, key); a.resolved = { by: c.user, at: c.at, note };
  c.log('Resolved exception', a.snapshot?.ref ?? key, [a.snapshot?.projectId ?? ''], 'Active', note);
}, 'Resolved and moved to history');

export const addTask = (t: { title: string; owner: string; due: string; priority: 'High' | 'Medium' | 'Low'; projectId?: string; link?: string; note?: string; source?: 'Manual' | 'AI' }) =>
  tx('task.edit', (_db, c) => { const k = c.task(t); c.notify('New task assigned', `${t.owner}: ${t.title}`, `/projects?tab=Tasks&open=${k.id}`); c.log('Created task', k.id, [t.projectId ?? '', t.link ?? '']); return k.id; }, 'Task created and owner notified');
export const toggleTask = (id: string) => tx('task.edit', (db, c) => { const t = get(db.tasks, id); t.status = t.status === 'Open' ? 'Done' : 'Open'; t.doneAt = t.status === 'Done' ? c.at : undefined; c.log(`Task marked ${t.status}`, id, [t.projectId ?? '', t.link ?? '']); }, 'Task updated');

// ---------- CRM ----------
export function findDuplicate(db: DB, name: string) {
  const norm = (s: string) => s.toLowerCase().replace(/speciality/g, 'specialty').replace(/\b(pvt|ltd|limited|private|industries|inc|llp)\b/g, '').replace(/[^a-z]/g, '').replace(/s$/, '');
  const n = norm(name);
  if (n.length < 4) return undefined;
  return db.customers.find((x) => !x.duplicateFlag && (norm(x.name).startsWith(n) || n.startsWith(norm(x.name))));
}
export const createLead = (v: Record<string, string>) => tx('lead.edit', (db, c) => {
  const dup = findDuplicate(db, v.company);
  const l: Lead = { id: c.id('LD-DEMO'), company: v.company, customerId: dup?.id, contact: v.contact, source: v.source, product: v.product as ProductKey, application: v.application, value: +v.value || 0, decisionDate: v.decisionDate, status: 'New', owner: v.owner || 'Priya Nair', nextAction: v.nextAction || 'First response call', nextDue: v.nextDue || addDays(TODAY, db.settings.leadSlaDays), requirements: v.requirements ?? '', created: TODAY, interactions: [], duplicateOf: dup?.id };
  db.leads.unshift(l);
  c.notify('New lead assigned', `${l.owner}: ${l.company}`, `/crm?tab=Leads&open=${l.id}`);
  if (dup) c.task({ title: `Review possible duplicate account: ${v.company} ↔ ${dup.name}`, owner: l.owner, link: l.id, source: 'Automation' });
  c.log('Captured lead', l.id, [dup?.id ?? '']);
  return l.id;
}, 'Lead captured and assigned');
export const setLeadStatus = (id: string, status: Lead['status'], reason?: string) => tx('lead.edit', (db, c) => {
  const l = get(db.leads, id); const before = l.status;
  if (status === 'Lost') { if (!reason) refuse('A lost opportunity requires a reason.'); l.lostReason = reason; }
  l.status = status;
  if (status === 'Qualified') { l.nextAction = 'Prepare technical questionnaire'; l.nextDue = addDays(TODAY, 3); c.task({ title: `Next action for qualified lead: ${l.company}`, owner: l.owner, link: id, source: 'Automation', due: l.nextDue }); }
  c.log('Lead status changed', id, [l.customerId ?? ''], before, status);
}, `Lead marked ${status}`);
export const addInteraction = (id: string, text: string, nextAction: string, nextDue: string) => tx('lead.edit', (db, c) => {
  const l = get(db.leads, id); l.interactions.unshift({ date: TODAY, by: c.user, text }); l.nextAction = nextAction; l.nextDue = nextDue;
  c.log('Logged lead interaction', id, [l.customerId ?? '']);
}, 'Interaction saved and follow-up scheduled');
export const createCustomer = (v: Record<string, string>) => tx('lead.edit', (db, c) => {
  const dup = findDuplicate(db, v.name);
  const id = `CUS-${String(db.customers.length + 1).padStart(3, '0')}`;
  db.customers.push({ id, name: v.name, industry: v.industry, type: v.type, city: v.city, country: v.country || 'India', region: v.region, territory: v.region + ' India', gstin: v.gstin ?? '', website: v.website ?? '', owner: 'Priya Nair', address: v.city, profile: `${v.industry} ${v.type.toLowerCase()} (demo account).`, contacts: [{ name: v.contact, role: v.role || 'Contact', email: v.email, phone: v.phone, pref: 'Email' }], plants: [{ id: id + '-P1', name: v.plant || v.city + ' Plant', location: v.city }], duplicateFlag: dup?.id });
  if (dup) c.notify('Possible duplicate account', `${v.name} resembles ${dup.name}`, `/crm/${id}`, 'Medium');
  c.log('Created account', id);
  return id;
}, 'Account created');
export const resolveDuplicate = (id: string, merge: boolean) => tx('lead.edit', (db, c) => {
  const x = get(db.customers, id); const into = x.duplicateFlag!;
  if (merge) {
    const target = get(db.customers, into);
    x.contacts.forEach((k) => { if (!target.contacts.some((t) => t.name === k.name)) target.contacts.push(k); });
    db.leads.forEach((l) => { if (l.customerId === id) l.customerId = into; });
    db.customers = db.customers.filter((y) => y.id !== id);
    c.log(`Merged duplicate account ${id}`, into);
  } else { delete x.duplicateFlag; c.log('Confirmed as separate account', id); }
}, merge ? 'Accounts merged' : 'Flag cleared');

// ---------- Technical enquiry ----------
export const createEnquiry = (v: Record<string, string>, params: Record<string, Param>, attachments: Enquiry['attachments']) => tx('enquiry.edit', (db, c) => {
  const id = c.id('ENQ-DEMO');
  const cust = get(db.customers, v.customerId);
  const product = v.product as ProductKey;
  const e: Enquiry = { id, customerId: cust.id, site: v.site, contact: v.contact, designation: v.designation, email: v.email, phone: v.phone, country: v.country, industry: cust.industry, application: v.application, product, outcome: v.outcome, capacity: v.capacity, process: v.process, timeline: v.timeline, salesOwner: 'Priya Nair', techOwner: 'Dr. Kiran Deshpande', priority: v.priority as Enquiry['priority'], status: 'Clarification', created: TODAY, params, attachments, clarifications: [], version: 1 };
  db.enquiries.unshift(e);
  if (c.event('event_enquiry', [id], 'Lead created and owner assigned')) {
    const l: Lead = { id: c.id('LD-DEMO'), company: cust.name, customerId: cust.id, contact: v.contact, source: v.source || 'Website enquiry', product, application: v.application, value: 0, decisionDate: addDays(TODAY, 75), status: 'Qualified', owner: e.salesOwner, nextAction: 'Complete technical intake', nextDue: addDays(TODAY, 3), requirements: v.outcome, created: TODAY, enquiryId: id, interactions: [] };
    db.leads.unshift(l); e.leadId = l.id;
  }
  const comp = completeness(e);
  if (!comp.missing.length) { e.status = 'Technical Review'; openReview(db, c, e); }
  c.notify(`New ${PRODUCTS[product].short} enquiry`, `${cust.name} — ${comp.score}% complete, ${comp.missing.length ? 'in clarification queue' : 'sent to technical review'}`, `/enquiries/${id}`, 'Medium');
  c.log('Created technical enquiry', id, [cust.id, e.leadId ?? '']);
  return id;
}, 'Enquiry saved');

function openReview(db: DB, c: Ctx, e: Enquiry) {
  if (db.reviews.some((r) => r.enquiryId === e.id)) return;
  const queue = PRODUCTS[e.product].queue;
  db.reviews.unshift({ id: c.id('FR-DEMO'), enquiryId: e.id, assignee: e.techOwner, discipline: 'Process', queue, status: 'Queued', assumptions: [], scope: [], utilities: [], risks: [], comments: [] });
  c.task({ title: `Technical review: ${e.id} (${queue})`, owner: e.techOwner, link: e.id, source: 'Automation' });
}

export const updateParam = (enqId: string, key: string, p: { value: string; unit: string; basis: Param['basis']; source: string; note?: string }) => tx('enquiry.edit', (db, c) => {
  const e = get(db.enquiries, enqId); const old = e.params[key];
  if (!p.value.trim()) refuse('Enter a value.');
  const label = PRODUCTS[e.product].fields.find((f) => f.key === key)?.label ?? key;
  const changed = old && (old.value !== p.value || old.unit !== p.unit);
  e.params[key] = { ...p, received: TODAY, verified: false, history: [...(old?.history ?? []), ...(old ? [{ date: c.at, by: c.user, text: `${old.value} ${old.unit} → ${p.value} ${p.unit}` }] : [])] };
  if (changed) { e.version++; c.notify('Customer data changed', `${enqId} v${e.version}: ${label} updated — re-verification needed`, `/enquiries/${enqId}`, 'Medium'); }
  c.log(`${old ? 'Revised' : 'Recorded'} ${label}`, enqId, [], old ? `${old.value} ${old.unit}` : undefined, `${p.value} ${p.unit}`);
}, 'Parameter saved');
export const verifyParam = (enqId: string, keys: string[]) => tx('enquiry.verify', (db, c) => {
  const e = get(db.enquiries, enqId);
  keys.forEach((k) => { const p = e.params[k]; if (p) { p.verified = true; p.reviewer = c.user; } });
  c.log(`Verified ${keys.length} parameter(s)`, enqId);
}, `${keys.length} parameter(s) verified`);
export const addAttachment = (enqId: string, att: { name: string; kind: string; content?: string }) => tx('enquiry.edit', (db, c) => {
  const e = get(db.enquiries, enqId); const id = c.id('ATT');
  e.attachments.push({ id, date: TODAY, ...att });
  c.log(`Attached ${att.name}`, enqId); return id;
}, 'Attachment added');
export const applyExtraction = (enqId: string, attName: string, items: Extraction[]) => tx('enquiry.edit', (db, c) => {
  const e = get(db.enquiries, enqId);
  if (!items.length) refuse('Select at least one extracted value.');
  for (const x of items) {
    const old = e.params[x.key];
    e.params[x.key] = { value: x.value, unit: x.unit, source: attName, received: TODAY, basis: /client/i.test(x.flag ?? '') ? 'Customer estimate' : 'Measured', verified: false, note: x.flag, history: [...(old?.history ?? []), ...(old ? [{ date: c.at, by: c.user, text: `${old.value} ${old.unit} → ${x.value} ${x.unit}` }] : [])] };
  }
  const a = e.attachments.find((k) => k.name === attName); if (a) a.extracted = true;
  e.version++;
  c.log(`Accepted ${items.length} extracted values from ${attName}`, enqId);
}, `${items.length} values added — awaiting engineering verification`);
export const saveClarification = (enqId: string, text: string, send: boolean) => tx('enquiry.edit', (db, c) => {
  const e = get(db.enquiries, enqId);
  const draft = e.clarifications.find((x) => x.status === 'Draft');
  if (draft) { draft.text = text; draft.status = send ? 'Sent' : 'Draft'; draft.date = TODAY; }
  else e.clarifications.unshift({ id: c.id('CLR'), date: TODAY, text, status: send ? 'Sent' : 'Draft' });
  if (send) { e.status = 'Clarification'; c.task({ title: `Follow up clarification: ${enqId}`, owner: e.salesOwner, link: enqId, due: addDays(TODAY, 3) }); c.notify('Clarification sent (simulated email)', `${e.email} · ${enqId}`, `/enquiries/${enqId}?tab=Clarifications`); }
  c.log(send ? 'Sent technical clarification' : 'Saved clarification draft', enqId, [e.customerId]);
}, send ? 'Clarification recorded as sent (email is simulated)' : 'Draft saved');
export const answerClarification = (enqId: string, id: string, response: string) => tx(null, (db, c) => {
  const e = get(db.enquiries, enqId); const q = e.clarifications.find((x) => x.id === id)!;
  q.status = 'Answered'; q.response = response;
  c.notify('Clarification answered', `${enqId}: ${response.slice(0, 80)}`, `/enquiries/${enqId}?tab=Clarifications`, 'Medium');
  c.log('Recorded clarification response', enqId, [e.customerId]);
}, 'Response recorded');
export const submitForReview = (enqId: string, override = '') => tx('enquiry.edit', (db, c) => {
  const e = get(db.enquiries, enqId); const comp = completeness(e);
  if (comp.missing.length && !override) refuse(`${comp.missing.length} mandatory item(s) missing — complete them or submit with a recorded justification.`);
  if (comp.missing.length && currentUser().role !== 'process') refuse('Only Process engineering can accept an incomplete enquiry into review.');
  e.status = 'Technical Review'; openReview(db, c, e);
  const r = db.reviews.find((x) => x.enquiryId === enqId)!; r.status = 'In review';
  if (override) r.comments.push({ date: TODAY, by: c.user, text: `Accepted with open items: ${override}` });
  c.log('Submitted for technical review', enqId, [r.id]);
}, 'Sent to technical review queue');
export const reviewAdd = (id: string, list: 'assumptions' | 'scope' | 'utilities' | 'risks' | 'comments', text: string) => tx('enquiry.verify', (db, c) => {
  const r = get(db.reviews, id); if (!text.trim()) refuse('Enter some text.');
  if (list === 'risks') r.risks.push({ text, level: 'Medium' }); else if (list === 'comments') r.comments.push({ date: TODAY, by: c.user, text }); else r[list].push(text);
  if (r.status === 'Queued') r.status = 'In review';
  c.log(`Added ${list.replace(/s$/, '')} to feasibility review`, id, [r.enquiryId]);
}, 'Added');
export const decideFeasibility = (enqId: string, approve: boolean, note: string) => tx('feasibility.decide', (db, c) => {
  const e = get(db.enquiries, enqId); const r = db.reviews.find((x) => x.enquiryId === enqId) ?? refuse('No review exists yet.');
  if (note.trim().length < 5) refuse('Record the basis of your decision.');
  if (approve) {
    const unverified = completeness(e).unverified;
    if (unverified.length) refuse(`${unverified.length} parameter(s) are unverified. Verify the technical data before a feasibility decision.`);
    if (!r.scope.length) refuse('Record the preliminary equipment scope first.');
  }
  r.status = approve ? 'Approved' : 'Rejected';
  r.decision = { by: c.user, date: c.at, outcome: approve ? 'Feasible — proceed to proposal' : 'Not feasible', note };
  e.status = approve ? 'Feasibility Approved' : 'Not Feasible';
  if (approve && c.event('event_feasibility', [enqId, r.id], 'Proposal task created')) { c.task({ title: `Prepare proposal for ${enqId}`, owner: e.salesOwner, link: enqId, source: 'Automation', priority: 'High' }); }
  c.notify(`Feasibility ${approve ? 'approved' : 'rejected'}`, `${enqId} by ${c.user}`, `/enquiries/${enqId}?tab=Feasibility`, 'Medium');
  c.log(`Feasibility ${approve ? 'approved' : 'rejected'}`, enqId, [r.id], 'In review', r.decision.outcome);
}, 'Decision recorded');

// ---------- Proposals & orders ----------
export const createProposal = (enqId: string) => tx('quote.edit', (db, c) => {
  const e = get(db.enquiries, enqId);
  const existing = db.quotes.find((q) => q.enquiryId === enqId); if (existing) return existing.id;
  if (e.status !== 'Feasibility Approved') refuse('A proposal needs an approved feasibility decision.');
  const r = db.reviews.find((x) => x.enquiryId === enqId)!;
  const id = c.id('QT-DEMO'); const p = PRODUCTS[e.product];
  const verified = p.fields.filter((f) => e.params[f.key]?.value).slice(0, 8).map((f) => `${f.label} ${e.params[f.key].value} ${e.params[f.key].unit}`.trim()).join('; ');
  db.quotes.unshift({ id, enquiryId: enqId, customerId: e.customerId, title: `${p.name} — ${e.application}`, product: e.product, status: 'Draft', negotiation: [], revisions: [{
    rev: 'A', date: TODAY, by: c.user, techSummary: `${p.name} for ${cname(db, e.customerId)}, ${e.site}. Objective: ${e.outcome}. Design capacity: ${e.capacity}. Verified inputs: ${verified}.`,
    scope: r.scope.length ? [...r.scope, 'Process & mechanical engineering', 'Erection supervision and commissioning'] : ['Process & mechanical engineering'], optional: ['Advanced data acquisition package'],
    exclusions: ['Civil foundations', 'Utilities up to battery limit', 'Statutory approvals'], customerResp: r.utilities.length ? r.utilities : ['Utilities at battery limit'], assumptions: [...r.assumptions],
    costs: { Engineering: 0, Manufacturing: 0, 'Bought-out equipment': 0, Subcontracting: 0, 'Installation & commissioning': 0, Freight: 0 }, marginPct: 25, taxPct: 18, currency: 'INR',
    payment: [{ milestone: 'Advance with order', pct: 20 }, { milestone: 'Before dispatch', pct: 65 }, { milestone: 'Commissioning', pct: 15 }], deliveryWeeks: 22, warrantyMonths: 12, validity: addDays(TODAY, 45), note: 'AI-assisted first draft from approved template — requires review' }] });
  e.status = 'Proposal';
  c.log('Generated proposal draft', id, [enqId, r.id]);
  return id;
}, 'Draft proposal created from approved data');

const lastRev = (q: Quote) => q.revisions[q.revisions.length - 1];
export const updateRevision = (id: string, patch: Partial<Revision>) => tx('quote.edit', (db, c) => {
  const q = get(db.quotes, id); if (q.status !== 'Draft') refuse('Only a draft revision can be edited. Create a new revision.');
  const before = inr(quoteTotal(lastRev(q))); Object.assign(lastRev(q), patch);
  c.log('Updated proposal draft', id, [q.enquiryId], before, inr(quoteTotal(lastRev(q))));
}, 'Revision saved');
export const newRevision = (id: string, note: string) => tx('quote.edit', (db, c) => {
  const q = get(db.quotes, id); if (['Won', 'Lost'].includes(q.status)) refuse('This quotation is closed.');
  if (q.status === 'Draft') refuse('The current revision is still a draft.');
  const prev = lastRev(q);
  q.revisions.push({ ...structuredClone(prev), rev: String.fromCharCode(prev.rev.charCodeAt(0) + 1), date: TODAY, by: c.user, note, validity: addDays(TODAY, 45) });
  q.status = 'Draft'; delete q.approval; delete q.submitted;
  c.log(`Created revision ${lastRev(q).rev}`, id, [q.enquiryId]);
}, 'New revision created — previous versions retained');
export const submitQuoteApproval = (id: string) => tx('quote.edit', (db, c) => {
  const q = get(db.quotes, id); const r = lastRev(q);
  if (q.status !== 'Draft') refuse('Only drafts can be sent for approval.');
  if (Object.values(r.costs).some((v) => !v)) refuse('Missing commercial inputs: every cost component needs an authorised figure.');
  if (sum(r.payment, (p) => p.pct) !== 100) refuse('Payment milestones must total 100%.');
  q.status = 'In Approval';
  const total = quoteTotal(r); const approver = total > db.settings.quoteApprovalLimit ? 'Arjun Mehta' : 'Priya Nair';
  c.task({ title: `Approve quotation ${id} Rev ${r.rev} (${inr(total)})`, owner: approver, link: id, priority: 'High', source: 'Automation' });
  c.notify('Quotation awaiting approval', `${id} ${inr(total)} routed to ${approver}`, `/proposals/${id}`, 'Medium');
  c.log(`Routed for approval to ${approver}`, id, [q.enquiryId]);
}, 'Routed to the approving authority');
export const approveQuote = (id: string, ok: boolean, note = '') => tx('quote.approve', (db, c) => {
  const q = get(db.quotes, id); if (q.status !== 'In Approval') refuse('This quotation is not awaiting approval.');
  const total = quoteTotal(lastRev(q)); const u = currentUser();
  if (ok && total > (u.approvalLimit ?? 0)) refuse(`${inr(total)} exceeds your approval authority of ${inr(u.approvalLimit ?? 0)}. Route to the Director.`);
  if (ok) { q.status = 'Approved'; q.approval = { by: c.user, date: c.at }; } else { q.status = 'Draft'; q.negotiation.unshift({ date: TODAY, by: c.user, text: `Returned for revision: ${note}` }); }
  db.tasks.filter((t) => t.link === id && t.status === 'Open').forEach((t) => (t.status = 'Done'));
  c.log(ok ? 'Approved quotation' : 'Returned quotation', id, [q.enquiryId], 'In Approval', q.status);
}, ok ? 'Quotation approved' : 'Returned to draft');
export const sendQuote = (id: string) => tx('quote.edit', (db, c) => {
  const q = get(db.quotes, id); if (q.status !== 'Approved') refuse('Authorised approval is required before customer submission.');
  q.status = 'Submitted'; q.submitted = TODAY;
  c.notify('Quotation submitted', `${id} to ${cname(db, q.customerId)} (simulated email)`, `/proposals/${id}`);
  c.log('Submitted to customer', id, [q.customerId]);
}, 'Submission recorded');
export const addNegotiation = (id: string, text: string) => tx('quote.edit', (db, c) => { const q = get(db.quotes, id); q.negotiation.unshift({ date: TODAY, by: c.user, text }); c.log('Added negotiation note', id); }, 'Note added');
export const attachPo = (id: string, no: string, deviate: boolean) => tx('po.review', (db, c) => {
  const q = get(db.quotes, id); const r = lastRev(q);
  if (!['Submitted', 'Won'].includes(q.status)) refuse('A purchase order can be compared once the offer is submitted.');
  const val = `${inr(quoteTotal(r))} + GST`; const adv = r.payment[0];
  const clauses: PoClause[] = [
    { clause: 'Order value', offer: val, po: val, severity: 'Match' },
    { clause: 'Payment terms', offer: r.payment.map((p) => `${p.pct}% ${p.milestone}`).join(', '), po: deviate ? `${Math.max(adv.pct - 10, 0)}% advance, balance 30 days after delivery` : r.payment.map((p) => `${p.pct}% ${p.milestone}`).join(', '), severity: deviate ? 'High' : 'Match' },
    { clause: 'Delivery date', offer: `${r.deliveryWeeks} weeks`, po: `${deviate ? r.deliveryWeeks - 4 : r.deliveryWeeks} weeks`, severity: deviate ? 'High' : 'Match' },
    { clause: 'Warranty', offer: `${r.warrantyMonths} months from commissioning`, po: deviate ? `${r.warrantyMonths + 6} months from dispatch` : `${r.warrantyMonths} months from commissioning`, severity: deviate ? 'Medium' : 'Match' },
    { clause: 'Liquidated damages', offer: 'Not offered', po: deviate ? '0.5% per week, max 5%' : 'Not offered', severity: deviate ? 'High' : 'Match' },
    { clause: 'Taxes & currency', offer: `${r.currency}, GST ${r.taxPct}%`, po: `${r.currency}, GST ${r.taxPct}%`, severity: 'Match' },
  ];
  q.po = { no, date: TODAY, file: no.replace(/\W+/g, '_') + '.pdf', clauses };
  if (deviate) c.task({ title: `Commercial review: PO differences on ${id}`, owner: 'Deepak Agarwal', link: id, priority: 'High', source: 'Automation' });
  c.log(`Attached customer PO ${no}`, id, [q.customerId]);
}, 'PO compared clause by clause');
export const decideClause = (id: string, clause: string, decision: string) => tx('po.review', (db, c) => {
  const q = get(db.quotes, id); const x = q.po!.clauses.find((k) => k.clause === clause)!; x.decision = decision; x.by = c.user;
  if (decision === 'Negotiate') c.task({ title: `Negotiate PO clause "${clause}" on ${id}`, owner: 'Priya Nair', link: id });
  c.log(`PO clause "${clause}": ${decision}`, id);
}, 'Review decision recorded');
export const markQuote = (id: string, won: boolean, reason = '') => tx('quote.edit', (db, c) => {
  const q = get(db.quotes, id); if (q.status !== 'Submitted') refuse('Only submitted quotations can be closed.');
  const e = db.enquiries.find((x) => x.id === q.enquiryId);
  if (won) {
    if (!q.po) refuse('Attach and compare the customer purchase order first.');
    const open = q.po!.clauses.filter((k) => k.severity !== 'Match' && !k.decision);
    if (open.length) refuse(`${open.length} PO difference(s) still need a recorded review decision.`);
    q.status = 'Won'; if (e) e.status = 'Won';
    if (c.event('event_won', [id], 'Order handover checklist created')) q.handover = ['PO reviewed against offer', 'Commercial sign-off', 'Technical handover to project team', 'Project created'].map((item, i) => ({ item, done: i === 0, by: i === 0 ? c.user : undefined, date: i === 0 ? c.at : undefined }));
  } else { if (!reason) refuse('A lost opportunity requires a reason.'); q.status = 'Lost'; q.lostReason = reason; if (e) e.status = 'Lost'; }
  const l = db.leads.find((x) => x.enquiryId === q.enquiryId); if (l) { l.status = won ? 'Converted' : 'Lost'; l.lostReason = won ? undefined : reason; }
  c.log(`Quotation marked ${q.status}`, id, [q.customerId], 'Submitted', q.status);
}, won ? 'Order won — handover checklist opened' : 'Recorded as lost');
export const toggleHandover = (id: string, item: string) => tx('po.review', (db, c) => {
  const q = get(db.quotes, id); const h = q.handover!.find((x) => x.item === item)!; h.done = !h.done; h.by = h.done ? c.user : undefined; h.date = h.done ? c.at : undefined;
  c.log(`Handover "${item}" ${h.done ? 'completed' : 're-opened'}`, id);
});
export const createProject = (quoteId: string) => tx('project.edit', (db, c) => {
  const q = get(db.quotes, quoteId);
  if (q.status !== 'Won') refuse('Only an accepted order can become a project.');
  if (q.projectId) return q.projectId;
  if (q.handover?.some((h) => h.item !== 'Project created' && !h.done)) refuse('Complete the order handover checklist first.');
  const r = lastRev(q); const n = String(40 + db.projects.length).padStart(3, '0'); const id = `UA-DEMO-${n}`; const pre = `UA${n}`;
  const weeks = r.deliveryWeeks * 7; const d = (f: number) => addDays(TODAY, Math.round(weeks * f));
  const value = quoteTotal(r); const woId = `WO-${n}-01`; const docId = `${pre}-GA-001`;
  const act = (i: number, name: string, dept: string, owner: string, s: number, en: number, deps: number[], extra = {}) => ({ id: `${pre}-A${String(i).padStart(2, '0')}`, projectId: id, name, dept, owner, kind: 'task' as const, start: d(s), end: d(en), days: Math.max(1, diffDays(d(en), d(s))), deps: deps.map((x) => `${pre}-A${String(x).padStart(2, '0')}`), ...extra });
  db.activities.push(
    act(1, 'Contract kick-off', 'Project', c.user, 0, 0.05, []), act(2, 'GA drawing approval', 'Design', 'Sameer Kulkarni', 0.05, 0.25, [1], { kind: 'drawing', ref: docId, milestone: true }),
    act(3, 'BOM release & procurement', 'Procurement', 'Neha Joshi', 0.25, 0.55, [2]), act(4, 'Fabrication', 'Manufacturing', 'Vikram Patil', 0.55, 0.82, [3], { kind: 'workorder', ref: woId }),
    act(5, 'Quality release & dossier', 'Quality', 'Anjali Rao', 0.82, 0.92, [4], { kind: 'release' }), act(6, 'Dispatch to site', 'Logistics', 'Imran Shaikh', 0.92, 1, [5], { kind: 'dispatch', ref: `SHP-DEMO-${n}`, milestone: true }),
    act(7, 'Site installation', 'Site', 'Suresh Iyer', 1.02, 1.18, [6], { kind: 'install', ref: `COM-DEMO-${n}` }), act(8, 'Commissioning & acceptance', 'Site', 'Suresh Iyer', 1.19, 1.28, [7], { kind: 'commission', ref: `COM-DEMO-${n}`, milestone: true }));
  db.docs.push({ id: docId, projectId: id, title: `GA drawing — ${PRODUCTS[q.product].short} main equipment`, type: 'GA Drawing', tag: 'EQ-1', discipline: 'Mechanical', mfgGate: true, customerVisible: true, dossier: true, comments: [], sections: [{ title: 'Basis', text: r.techSummary }], revisions: [{ rev: 'A', date: TODAY, by: 'Sameer Kulkarni', status: 'Draft', changes: 'First issue from accepted scope' }] });
  db.workOrders.push({ id: woId, projectId: id, equipment: `${PRODUCTS[q.product].short} main equipment`, tag: 'EQ-1', factory: 'Umbargaon Works (Valsad)', start: d(0.55), end: d(0.82), status: 'Planned', owner: 'Vikram Patil', logs: [], scrapKg: 0, operations: ['Plate cutting', 'Welding', 'Assembly', 'Testing'].map((name, i) => ({ id: `OP-${(i + 1) * 10}`, name, workCenter: 'To be planned', status: 'Pending', plannedHours: 32, actualHours: 0, docGate: i === 0 ? docId : undefined })) });
  db.shipments.push({ id: `SHP-DEMO-${n}`, projectId: id, status: 'Planning', transporter: '', vehicle: '', freight: r.costs.Freight ?? 0, tracking: [], packages: [{ id: 'PKG-1', description: 'Main equipment', weight: 5000, dims: 'To be measured', packed: false }], checklist: [['packlist', 'Packing list verified'], ['photos', 'Packing photographs attached'], ['invoice', 'Commercial invoice & e-way bill prepared'], ['transport', 'Transporter and vehicle confirmed']].map(([k, label]) => ({ id: k, label, done: false })) });
  db.commissionings.push({ id: `COM-DEMO-${n}`, projectId: id, status: 'Planned', team: [], readiness: [{ item: 'Foundation readiness', party: 'Customer', done: false, due: d(0.98) }, { item: 'Utilities at battery limit', party: 'Customer', done: false, due: d(0.98) }], install: [{ name: 'Equipment positioning', done: false }, { name: 'Piping & cabling', done: false }], precom: [{ name: 'Leak test', done: false }, { name: 'Interlock verification', done: false }], tests: [{ name: 'Performance capacity', target: 'As contract', result: '' }], punch: [], reports: [], trainingDone: false });
  db.billing.push(...r.payment.map((p, i) => ({ id: `INV-${n}-${i + 1}`, projectId: id, milestone: `${p.milestone} (${p.pct}%)`, amount: Math.round((value * p.pct) / 100), status: 'Pending' as const, due: d(i / Math.max(r.payment.length - 1, 1)) })));
  const enq = db.enquiries.find((e) => e.id === q.enquiryId);
  db.projects.unshift({ id, customerId: q.customerId, plant: enq?.site ?? '', name: q.title, type: PRODUCTS[q.product].name, product: q.product, value, budget: sum(Object.values(r.costs), (v) => v), pm: c.user, engLead: 'Sameer Kulkarni', procLead: 'Neha Joshi', prodLead: 'Vikram Patil', qaLead: 'Anjali Rao', siteLead: 'Suresh Iyer', contractDate: TODAY, plannedDispatch: d(1), plannedCommissioning: d(1.28), factory: 'Umbargaon Works (Valsad)', quoteId, enquiryId: q.enquiryId, stage: 'Engineering', notes: [],
    closure: ['All dossier documents approved', 'Customer acceptance signed', 'As-built documents issued', 'Final billing raised', 'Equipment passport created'].map((item) => ({ item, done: false })),
    packages: [{ name: 'Engineering', weight: 20, planned: 0, base: 0, gates: [{ activity: `${pre}-A02`, bonus: 100 }] }, { name: 'Procurement', weight: 25, planned: 0, base: 0, gates: [{ activity: `${pre}-A03`, bonus: 100 }] }, { name: 'Manufacturing', weight: 35, planned: 0, base: 0, gates: [], opsDriven: true }, { name: 'Quality & dispatch', weight: 10, planned: 0, base: 0, gates: [] }, { name: 'Site & commissioning', weight: 10, planned: 0, base: 0, gates: [] }] });
  q.projectId = id; q.handover?.forEach((h) => { if (h.item === 'Project created') { h.done = true; h.by = c.user; h.date = c.at; } });
  c.task({ title: `Hold kick-off meeting for ${id}`, owner: c.user, projectId: id, link: id, source: 'Automation' });
  c.notify('Project created', `${id} — milestone plan, GA drawing, work order and dispatch plan generated`, `/projects/${id}`);
  c.log('Project created from accepted order', id, [quoteId, q.customerId]);
  return id;
}, 'Project created with milestone plan');

// ---------- Projects ----------
export const completeActivity = (id: string) => tx('project.edit', (db, c) => {
  const a = get(db.activities, id);
  const nodes = schedule(db, a.projectId);
  const waiting = nodes.find((n) => n.id === id)!.waitingOn;
  if (waiting.length) refuse(`Cannot complete: predecessor ${waiting.join(', ')} is still open.`);
  a.done = TODAY; c.log('Milestone completed', id, [a.projectId]);
}, 'Activity completed');
export const reschedule = (id: string, end: string, reason: string) => tx('project.edit', (db, c) => {
  const a = get(db.activities, id); if (end < a.start) refuse('End date cannot precede the start date.');
  const before = a.end; a.end = end; c.log(`Re-baselined activity: ${reason}`, id, [a.projectId], before, end);
}, 'Baseline updated and dependencies recalculated');
export const addRisk = (projectId: string, v: Record<string, string>) => tx('task.edit', (db, c) => { const id = c.id('RSK'); db.risks.push({ id, projectId, title: v.title, probability: v.probability as 'High', impact: v.impact as 'High', owner: v.owner, mitigation: v.mitigation, status: 'Open' }); c.log('Added risk', id, [projectId]); }, 'Risk registered');
export const closeRisk = (id: string) => tx('project.edit', (db, c) => { const r = get(db.risks, id); r.status = 'Closed'; c.log('Closed risk', id, [r.projectId]); }, 'Risk closed');
export const addChange = (projectId: string, v: Record<string, string>) => tx('task.edit', (db, c) => { const id = c.id('CR'); db.changes.push({ id, projectId, title: v.title, description: v.description, cost: 0, days: 0, status: 'Impact Assessment', raised: TODAY }); c.task({ title: `Impact assessment for ${id}: ${v.title}`, owner: 'Sameer Kulkarni', projectId, link: id, source: 'Automation' }); c.log('Raised change request', id, [projectId]); }, 'Change raised — impact assessment required');
export const assessChange = (id: string, cost: number, days: number, impact: string) => tx('task.edit', (db, c) => { const x = get(db.changes, id); if (!impact) refuse('Describe the impact.'); Object.assign(x, { cost, days, impact, status: 'Awaiting Approval' }); c.log('Recorded impact assessment', id, [x.projectId]); }, 'Assessment recorded');
export const decideChange = (id: string, ok: boolean) => tx('change.approve', (db, c) => { const x = get(db.changes, id); if (x.status !== 'Awaiting Approval') refuse('An impact assessment is required first.'); x.status = ok ? 'Approved' : 'Rejected'; x.approval = { by: c.user, date: c.at }; c.log(`Change ${x.status.toLowerCase()}`, id, [x.projectId], 'Awaiting Approval', x.status); }, 'Decision recorded');
export const addNote = (projectId: string, kind: 'Decision' | 'Action' | 'Meeting', text: string) => tx('task.edit', (db, c) => { get(db.projects, projectId).notes.unshift({ kind, date: TODAY, by: c.user, text }); c.log(`Added ${kind.toLowerCase()} note`, projectId); }, 'Saved');
export const closureCheck = (db: DB, projectId: string) => {
  const p = db.projects.find((x) => x.id === projectId)!;
  const docs = db.docs.filter((d) => d.projectId === projectId && d.dossier);
  const com = db.commissionings.find((x) => x.projectId === projectId);
  const auto: Record<string, boolean> = {
    'All dossier documents approved': docs.every(isApproved), 'Customer acceptance signed': !!com?.acceptance || !!p.closed,
    'Equipment passport created': db.equipment.some((e) => e.projectId === projectId), 'Final billing raised': db.billing.filter((b) => b.projectId === projectId).every((b) => b.status !== 'Pending') || !!p.closed,
  };
  return p.closure.map((x) => ({ ...x, auto: x.item in auto, done: x.item in auto ? auto[x.item] : x.done }));
};
export const toggleClosure = (projectId: string, item: string) => tx('project.edit', (db, c) => { const x = get(db.projects, projectId).closure.find((k) => k.item === item)!; x.done = !x.done; c.log(`Closure item "${item}" ${x.done ? 'done' : 'open'}`, projectId); });
export const closeProject = (projectId: string) => tx('project.edit', (db, c) => { const open = closureCheck(db, projectId).filter((x) => !x.done); if (open.length) refuse(`Closure blocked — ${open.length} mandatory deliverable(s) open: ${open[0].item}.`); const p = get(db.projects, projectId); p.closed = true; p.stage = 'Closed'; c.log('Project closed', projectId); }, 'Project closed');

// ---------- Documents ----------
export const newDocRevision = (id: string, changes: string) => tx('doc.edit', (db, c) => {
  const d = get(db.docs, id); const prev = latestRev(d); prev.status = 'Superseded';
  const rev = /\d/.test(prev.rev) ? String(+prev.rev + 1) : String.fromCharCode(prev.rev.charCodeAt(0) + 1);
  d.revisions.push({ rev, date: TODAY, by: c.user, status: 'Draft', changes });
  c.notify('New document revision', `${id} Rev ${rev} — previous revision superseded`, `/documents/${id}`, 'Medium');
  c.log(`Created Rev ${rev}`, id, [d.projectId], prev.rev, rev);
}, 'New revision created; previous marked superseded');
export const docStep = (id: string, step: 'internal' | 'submit' | 'approve' | 'reject', comment = '') => {
  const perm = step === 'approve' || step === 'reject' ? null : 'doc.edit';
  return tx(perm, (db, c) => {
    const d = get(db.docs, id); const r = latestRev(d); const before = r.status; const u = currentUser();
    if (step === 'internal') { if (r.status !== 'Draft' && r.status !== 'Rejected') refuse('Only a draft can go to internal review.'); r.status = 'Internal Review'; }
    if (step === 'submit') { if (r.status !== 'Internal Review') refuse('Complete internal review first.'); r.status = 'Submitted to Customer'; r.submitted = TODAY; r.expected = addDays(TODAY, db.settings.slaDrawingDays); db.transmittals.unshift({ id: c.id('TRN'), projectId: d.projectId, docs: [id], date: TODAY, to: cname(db, db.projects.find((p) => p.id === d.projectId)!.customerId), by: c.user }); }
    if (step === 'approve' || step === 'reject') {
      const customerStage = r.status === 'Submitted to Customer';
      const internalOnly = r.status === 'Internal Review' && (!d.customerVisible || !d.mfgGate);
      if (!customerStage && !internalOnly) refuse(`Rev ${r.rev} is "${r.status}" and cannot be ${step}d at this stage.`);
      const allowed = customerStage ? ['customer', 'pm'] : ['process', 'design'];
      if (!allowed.includes(u.role)) refuse(customerStage ? 'Customer approval can only be recorded by the customer or the Project Manager.' : 'Internal approval requires an engineering authority.');
      if (u.role === 'customer' && db.projects.find((p) => p.id === d.projectId)?.customerId !== u.orgId) refuse('This document is not part of your project.');
      if (step === 'reject') { if (!comment) refuse('Add a comment explaining the rejection.'); r.status = 'Rejected'; }
      else { r.status = d.mfgGate ? 'Approved for Manufacture' : 'Approved'; r.approvedBy = c.user; r.approvedAt = TODAY; db.tasks.filter((t) => t.link === id && t.status === 'Open').forEach((t) => (t.status = 'Done')); }
      c.notify(`${id} ${r.status}`, `Rev ${r.rev} by ${c.user}`, `/documents/${id}`, step === 'reject' ? 'High' : 'Info');
    }
    if (comment) d.comments.unshift({ date: c.at, by: c.user, text: comment });
    c.log(`Rev ${r.rev}: ${r.status}`, id, [d.projectId], before, r.status);
  }, step === 'approve' ? 'Approval recorded — dependent operations re-evaluated' : 'Document status updated');
};
export const addDocComment = (id: string, text: string) => tx(null, (db, c) => { const d = get(db.docs, id); d.comments.unshift({ date: c.at, by: c.user, text }); c.log('Commented on document', id, [d.projectId]); }, 'Comment added');
export const createDoc = (v: Record<string, string>) => tx('doc.edit', (db, c) => {
  const num = v.projectId.split('-').pop(); const code = ({ 'GA Drawing': 'GA', 'P&ID': 'PID', Datasheet: 'DS', Specification: 'SP', Calculation: 'CAL', Manual: 'OM' } as Record<string, string>)[v.type] ?? 'DOC';
  const id = `UA${num}-${code}-${++db.seq}`;
  const d: Doc = { id, projectId: v.projectId, title: v.title, type: v.type, tag: v.tag, discipline: v.discipline, mfgGate: v.type === 'GA Drawing', customerVisible: true, dossier: true, comments: [], sections: [], revisions: [{ rev: 'A', date: TODAY, by: c.user, status: 'Draft', changes: 'First issue' }] };
  db.docs.push(d); c.log('Registered document', id, [v.projectId]); return id;
}, 'Document registered and numbered');

// ---------- Procurement ----------
export const updatePoDate = (id: string, date: string, note: string) => tx('po.update', (db, c) => {
  const p = get(db.pos, id); if (date < TODAY) refuse('A revised commitment cannot be in the past.'); if (!note.trim()) refuse('Record how the supplier confirmed this date.');
  const before = p.revised ?? p.promised; p.revised = date; p.revision++; p.history.unshift({ date: TODAY, by: c.user, text: `Revised delivery ${date}: ${note}` });
  const node = schedule(db, p.projectId).find((n) => n.kind === 'dispatch');
  c.notify('Supplier commitment changed', `${id} now ${date}. Dispatch forecast ${node?.forecast ?? '—'}${node?.slip ? ` (+${node.slip} d)` : ' (on baseline)'}`, `/projects/${p.projectId}?tab=Milestones`, node?.slip ? 'High' : 'Info');
  c.log('Revised delivery commitment', id, [p.projectId, p.supplierId, ...p.lines.map((l) => l.bomId)], before, date);
}, 'Commitment updated — schedule, material readiness and risk feed recalculated');
export const remindSupplier = (id: string) => tx('po.update', (db, c) => { const p = get(db.pos, id); p.history.unshift({ date: TODAY, by: c.user, text: 'Follow-up sent to supplier (simulated email).' }); c.log('Sent supplier follow-up', id, [p.projectId, p.supplierId]); }, 'Follow-up recorded');
export const receivePo = (id: string, bomId: string, qty: number, heat: string) => tx('stock.edit', (db, c) => {
  const p = get(db.pos, id); const l = p.lines.find((x) => x.bomId === bomId)!;
  if (!qty || qty <= 0 || qty > l.qty - l.received) refuse(`Quantity must be between 1 and ${l.qty - l.received}.`);
  if (!heat.trim()) refuse('Enter the batch, heat or serial reference.');
  if (p.status === 'Pending Approval') refuse('This purchase order has not been approved.');
  l.received += qty; p.status = poOpenQty(p) ? 'Partially Received' : 'Received';
  const b = db.bom.find((x) => x.id === bomId)!;
  const grn = c.id('GRN-DEMO'), lot = c.id('LOT-DEMO'), insp = c.id('INSP');
  db.receipts.push({ id: grn, poId: id, supplierId: p.supplierId, date: TODAY, lines: [{ bomId, qty }], by: c.user, inspectionId: insp, location: 'Umbargaon Quarantine Bay' });
  db.batches.push({ id: lot, item: b.description, bomId, heatNo: heat, grnId: grn, poId: id, supplierId: p.supplierId, qty, uom: b.uom, issued: 0, status: 'Quarantine', location: 'Umbargaon Quarantine Bay', projectId: p.projectId });
  db.inspections.push({ id: insp, projectId: p.projectId, batchId: lot, type: 'Incoming material', title: `Incoming inspection — ${b.description}`, point: 'Review', status: 'Scheduled', date: TODAY, inspector: 'Anjali Rao' });
  db.movements.unshift({ id: c.id('MOV'), date: TODAY, type: 'Receipt', item: b.description, batchId: lot, qty, by: c.user, note: grn });
  p.history.unshift({ date: TODAY, by: c.user, text: `Received ${qty} — ${grn}; held for incoming inspection.` });
  c.task({ title: `Incoming inspection ${insp} for ${grn}`, owner: 'Anjali Rao', projectId: p.projectId, link: insp, source: 'Automation', priority: 'High' });
  c.log('Posted goods receipt', grn, [id, p.projectId, lot]);
  return grn;
}, 'Receipt posted to quarantine — incoming inspection requested');
export const createRequisition = (bomId: string) => tx('req.create', (db, c) => {
  const b = get(db.bom, bomId);
  const open = db.requisitions.find((r) => r.bomIds.includes(bomId) && ['Draft', 'Pending Approval', 'Approved'].includes(r.status));
  if (open) refuse(`${open.id} already covers this item (${open.status}).`);
  const id = c.id('PR-DEMO'); db.requisitions.unshift({ id, projectId: b.projectId, bomIds: [bomId], status: 'Pending Approval', by: c.user, date: TODAY });
  c.task({ title: `Approve requisition ${id}: ${b.description}`, owner: 'Arjun Mehta', projectId: b.projectId, link: id });
  c.log('Raised purchase requisition', id, [bomId, b.projectId]); return id;
}, 'Requisition raised for approval');
export const decideRequisition = (id: string, ok: boolean) => tx('po.approve', (db, c) => {
  const r = get(db.requisitions, id); if (r.status !== 'Pending Approval') refuse('Not awaiting approval.');
  r.status = ok ? 'Approved' : 'Rejected'; r.approval = { by: c.user, date: c.at };
  db.tasks.filter((t) => t.link === id).forEach((t) => (t.status = 'Done'));
  c.log(`Requisition ${r.status}`, id, [r.projectId], 'Pending Approval', r.status);
}, ok ? 'Requisition approved' : 'Requisition rejected');
export const createRfq = (prId: string, supplierIds: string[], deadline: string) => tx('req.create', (db, c) => {
  const r = get(db.requisitions, prId); if (r.status !== 'Approved') refuse('The requisition must be approved first.');
  if (!supplierIds.length) refuse('Select at least one approved supplier.');
  const id = c.id('RFQ-DEMO'); db.rfqs.unshift({ id, projectId: r.projectId, title: r.bomIds.map((b) => db.bom.find((x) => x.id === b)!.description).join(', '), bomIds: r.bomIds, supplierIds, deadline, status: 'Open', quotes: [] });
  r.status = 'Ordered';
  c.notify('RFQ issued (simulated)', `${id} sent to ${supplierIds.length} supplier(s)`, `/procurement/rfq/${id}`);
  c.log('Issued RFQ', id, [prId, r.projectId, ...supplierIds]); return id;
}, 'RFQ issued to selected suppliers');
export const addSupplierQuote = (rfqId: string, supplierId: string, v: Record<string, string>) => tx('supplier.portal', (db, c) => {
  const r = get(db.rfqs, rfqId); if (r.status === 'Awarded') refuse('This RFQ is closed.');
  const b = db.bom.find((x) => x.id === r.bomIds[0])!;
  r.quotes = r.quotes.filter((q) => q.supplierId !== supplierId);
  r.quotes.push({ id: c.id('SQ-DEMO'), supplierId, date: TODAY, item: b.description, spec: v.spec, qty: +v.qty, unitPrice: +v.unitPrice, taxPct: +v.taxPct, deliveryWeeks: +v.deliveryWeeks, payment: v.payment, warranty: v.warranty, exceptions: v.exceptions ? v.exceptions.split(';').map((s) => s.trim()).filter(Boolean) : [] });
  r.status = 'Comparing';
  c.notify('Supplier quotation received', `${rfqId} from ${db.suppliers.find((s) => s.id === supplierId)?.name}`, `/procurement/rfq/${rfqId}`);
  c.log('Recorded supplier quotation', rfqId, [supplierId, r.projectId]);
}, 'Quotation submitted');
export const awardRfq = (rfqId: string, quoteId: string, reason: string) => tx('po.update', (db, c) => {
  const r = get(db.rfqs, rfqId); const q = r.quotes.find((x) => x.id === quoteId)!;
  if (r.status === 'Awarded') refuse('Already awarded.');
  if (q.exceptions.length && !reason) refuse('This offer has technical exceptions — record the acceptance basis.');
  r.status = 'Awarded'; r.awardedTo = q.supplierId;
  const id = c.id('PO-DEMO'); const b = db.bom.find((x) => x.id === r.bomIds[0])!;
  db.pos.unshift({ id, projectId: r.projectId, supplierId: q.supplierId, rfqId, date: TODAY, promised: addDays(TODAY, q.deliveryWeeks * 7), status: 'Pending Approval', revision: 0, critical: b.critical, lines: [{ bomId: b.id, description: b.description, qty: q.qty, price: q.unitPrice, received: 0 }], history: [{ date: TODAY, by: c.user, text: `Drafted from ${quoteId}. ${reason}` }] });
  c.task({ title: `Approve purchase order ${id}`, owner: 'Arjun Mehta', projectId: r.projectId, link: id, priority: 'High' });
  c.log('Awarded RFQ and drafted PO', id, [rfqId, r.projectId, q.supplierId]); return id;
}, 'Draft purchase order sent for approval');
export const approvePo = (id: string) => tx('po.approve', (db, c) => { const p = get(db.pos, id); if (p.status !== 'Pending Approval') refuse('Not awaiting approval.'); p.status = 'Issued'; p.approval = { by: c.user, date: c.at }; p.history.unshift({ date: TODAY, by: c.user, text: 'Approved and issued.' }); const b = db.bom.find((x) => x.id === p.lines[0].bomId); if (b && !db.pos.some((x) => x.id === b.poId && poOpenQty(x) > 0)) b.poId = id; db.tasks.filter((t) => t.link === id).forEach((t) => (t.status = 'Done')); c.log('Purchase order approved', id, [p.projectId, p.supplierId], 'Pending Approval', 'Issued'); }, 'Purchase order approved and issued');
export const acknowledgePo = (id: string) => tx('supplier.portal', (db, c) => { const p = get(db.pos, id); if (p.status !== 'Issued') refuse('Nothing to acknowledge.'); p.status = 'Acknowledged'; p.history.unshift({ date: TODAY, by: c.user, text: 'Supplier acknowledged.' }); c.log('Acknowledged purchase order', id, [p.projectId, p.supplierId]); }, 'Purchase order acknowledged');
export const supplierDateReport = (id: string, date: string, reason: string) => tx('supplier.portal', (db, c) => {
  const p = get(db.pos, id); if (!date || !reason) refuse('Give the new date and the reason.');
  p.supplierNote = `Supplier proposes ${date}: ${reason}`; p.history.unshift({ date: TODAY, by: c.user, text: p.supplierNote });
  c.task({ title: `Confirm supplier date change on ${id} (${date})`, owner: 'Neha Joshi', projectId: p.projectId, link: id, priority: 'High', source: 'Automation' });
  c.notify('Supplier reported delivery change', `${id}: ${date} — buyer confirmation required`, `/procurement/po/${id}`, 'High');
  c.log('Supplier reported delivery change', id, [p.projectId, p.supplierId], p.revised ?? p.promised, date);
}, 'Reported to the buyer for confirmation');
export const registerSupplier = (v: Record<string, string>) => tx(null, (db, c) => {
  const dup = db.suppliers.find((s) => s.gstin.toLowerCase() === v.gstin.toLowerCase() || s.name.toLowerCase() === v.name.toLowerCase());
  if (dup) refuse(`Possible duplicate of ${dup.id} ${dup.name}. Update that record instead.`);
  const id = `SUP-${String(db.suppliers.length + 1).padStart(3, '0')}`;
  const have = (k: string) => (v[k] ? 'Pending' as const : 'Missing' as const);
  db.suppliers.push({ id, name: v.name, category: v.category, city: v.city, contact: v.contact, email: v.email, phone: v.phone, gstin: v.gstin, pan: v.pan, certs: [], status: 'Pending Verification', bank: 'Submitted — unverified', onTime: 0, rejection: 0, approvedFor: [], documents: [{ name: 'GST certificate', status: have('docGst') }, { name: 'PAN copy', status: have('docPan') }, { name: 'ISO certificate', status: have('docIso') }, { name: 'Cancelled cheque', status: have('docCheque') }], history: [{ date: TODAY, by: 'Portal', text: 'Vendor registration submitted.' }] });
  c.task({ title: `Verify vendor registration: ${v.name}`, owner: 'Neha Joshi', link: id, source: 'Automation' });
  if (!v.docGst || !v.docPan || !v.docIso || !v.docCheque) c.notify('Vendor registration has missing documents', v.name, `/procurement/supplier/${id}`, 'Medium');
  c.log('Vendor registration submitted', id); return id;
}, 'Registration submitted for verification');
export const supplierDoc = (id: string, name: string, status: 'Verified' | 'Rejected' | 'Pending', reason = '') => tx(status === 'Pending' ? 'supplier.portal' : 'supplier.approve', (db, c) => {
  const s = get(db.suppliers, id); const d = s.documents.find((x) => x.name === name)!; if (status === 'Rejected' && !reason) refuse('Give a rejection reason.');
  d.status = status; d.reason = reason || undefined; c.log(`${name}: ${status}`, id);
}, 'Document status updated');
export const supplierStatus = (id: string, status: 'Approved' | 'Rejected' | 'Conditional', note: string) => tx('supplier.approve', (db, c) => {
  const s = get(db.suppliers, id); if (status === 'Approved' && s.documents.some((d) => d.status !== 'Verified')) refuse('All registration documents must be verified before approval.');
  const before = s.status; s.status = status; if (status !== 'Rejected') s.approvedFor = [s.category]; s.history.unshift({ date: TODAY, by: c.user, text: `${status}: ${note}` });
  c.log(`Supplier ${status}`, id, [], before, status);
}, `Supplier marked ${status}`);

// ---------- Inventory, certificates ----------
export const verifyCert = (id: string, ok: boolean, remark: string) => tx('cert.verify', (db, c) => {
  const m = get(db.certs, id); if (m.status !== 'Pending Verification') refuse('Certificate already processed.');
  if (!ok && !remark) refuse('Give a rejection reason.');
  m.status = ok ? 'Verified' : 'Rejected'; m.verifiedBy = c.user; m.verifiedAt = c.at;
  const b = db.batches.find((x) => x.id === m.batchId);
  if (b) { b.status = ok ? 'Released' : 'Rejected'; if (ok) { b.location = 'Umbargaon Main Store'; db.stock.forEach((s) => { if (s.location === 'Umbargaon Quarantine Bay' && s.description.startsWith(b.item.split(' ').slice(0, 2).join(' '))) s.location = 'Umbargaon Main Store'; }); } }
  db.tasks.filter((t) => t.link === id && t.status === 'Open').forEach((t) => (t.status = 'Done'));
  c.log(`Certificate ${m.status}${remark ? ': ' + remark : ''}`, id, [m.projectId, m.batchId], 'Pending Verification', m.status);
}, ok ? 'Verified — lot released and quality checklist updated' : 'Certificate rejected — lot blocked');
export const issueMaterial = (batchId: string, woId: string, qty: number) => tx('stock.edit', (db, c) => {
  const b = get(db.batches, batchId);
  if (b.status !== 'Released') refuse(`Lot is in "${b.status}". Inspection hold prevents issue of unapproved stock.`);
  if (!qty || qty <= 0 || qty > b.qty - b.issued) refuse(`Available quantity is ${b.qty - b.issued} ${b.uom}.`);
  b.issued += qty; db.movements.unshift({ id: c.id('MOV'), date: TODAY, type: 'Issue', item: b.item, batchId, qty, woId, by: c.user, note: 'Issued to work order' });
  c.log(`Issued ${qty} ${b.uom} to ${woId}`, batchId, [woId, b.projectId]);
}, 'Material issued with traceability');
export const stockMove = (id: string, type: 'Transfer' | 'Adjustment' | 'Return' | 'Reservation', qty: number, note: string, location?: string) => tx('stock.edit', (db, c) => {
  const s = get(db.stock, id); if (!note) refuse('A reason is required for the audit trail.');
  const before = `${s.onHand} ${s.uom} @ ${s.location} (reserved ${s.reserved})`;
  if (type === 'Transfer') { if (!location || location === s.location) refuse('Choose a different destination.'); s.location = location!; }
  if (type === 'Adjustment') { if (qty < s.reserved) refuse('Counted quantity is below reserved stock — release reservations first.'); s.onHand = qty; }
  if (type === 'Return') s.onHand += qty;
  if (type === 'Reservation') { if (qty <= 0 || qty > s.onHand - s.reserved) refuse(`Only ${s.onHand - s.reserved} ${s.uom} unreserved.`); s.reserved += qty; }
  db.movements.unshift({ id: c.id('MOV'), date: TODAY, type, item: s.description, qty, by: c.user, note });
  c.log(`Stock ${type.toLowerCase()}`, id, [], before, `${s.onHand} ${s.uom} @ ${s.location} (reserved ${s.reserved})`);
}, 'Stock movement posted');

// ---------- Manufacturing ----------
export const opAction = (woId: string, opId: string, action: 'start' | 'complete' | 'rework', hours = 0) => tx('wo.execute', (db, c) => {
  const w = get(db.workOrders, woId); const o: Operation = w.operations.find((x) => x.id === opId)!;
  if (w.status === 'On Hold') refuse('Work order is on quality hold.');
  if (action !== 'rework') {
    const prior = w.operations.slice(0, w.operations.indexOf(o)).find((x) => x.status !== 'Done');
    if (prior) refuse(`Routing sequence: finish ${prior.id} ${prior.name} first.`);
    const b = opBlockers(db, w, o); if (b.length) refuse(`Blocked: ${b[0].text}.`);
  }
  const before = o.status;
  if (action === 'start') { o.status = 'In Progress'; w.status = 'In Progress'; }
  if (action === 'complete') { if (hours <= 0) refuse('Enter the actual labour hours.'); o.status = 'Done'; o.actualHours = hours; o.completed = TODAY; o.by = c.user; if (w.operations.every((x) => x.status === 'Done')) c.notify(`${w.id} ready for closure`, `All operations complete on ${w.equipment}`, `/manufacturing/${w.id}`); }
  if (action === 'rework') { o.status = 'Rework'; w.status = 'In Progress'; db.costs.push({ id: c.id('CST'), projectId: w.projectId, category: 'Rework', type: 'Actual', amount: 18_000, date: TODAY, ref: w.id, note: `Rework on ${o.name}` }); }
  c.log(`${o.id} ${o.name}: ${o.status}`, woId, [w.projectId], before, o.status);
}, action === 'complete' ? 'Operation completed — project progress updated' : 'Operation updated');
export const releaseWo = (woId: string) => tx('wo.execute', (db, c) => { const w = get(db.workOrders, woId); if (w.status !== 'Planned') refuse('Already released.'); const o = nextOp(w); const b = o ? opBlockers(db, w, o) : []; if (b.length) refuse(`Release preconditions not met: ${b[0].text}.`); w.status = 'Released'; c.log('Work order released', woId, [w.projectId], 'Planned', 'Released'); }, 'Work order released');
export const closeWo = (woId: string) => tx('wo.execute', (db, c) => { const w = get(db.workOrders, woId); if (w.operations.some((o) => o.status !== 'Done')) refuse('All operations must be complete.'); if (db.ncrs.some((n) => n.woId === woId && n.status !== 'Closed')) refuse('Close open NCRs first.'); w.status = 'Complete'; w.actualEnd = TODAY; c.log('Work order closed', woId, [w.projectId]); }, 'Work order closed');
export const shiftLog = (woId: string, shift: string, text: string, scrap: number) => tx('wo.execute', (db, c) => { const w = get(db.workOrders, woId); if (!text) refuse('Describe the shift progress.'); w.logs.unshift({ date: TODAY, by: `${shift} · ${c.user}`, text }); w.scrapKg += scrap || 0; c.log('Shift report logged', woId, [w.projectId]); }, 'Shift report saved');

// ---------- Quality ----------
export const recordInspection = (id: string, pass: boolean, result: string) => tx('inspection.record', (db, c) => {
  const i = get(db.inspections, id); if (i.status === 'Passed') refuse('Inspection already signed off.'); if (!result.trim()) refuse('Record the observed result.');
  if (pass && i.type.includes('hydrotest')) {
    const cert = db.certs.find((m) => m.projectId === i.projectId && m.status !== 'Verified'); if (cert) refuse(`Hydrotest precondition: ${cert.id} is ${cert.status}.`);
    const wo = db.workOrders.find((w) => w.projectId === i.projectId && w.operations.some((o) => o.status !== 'Done')); if (wo) refuse(`Final inspection precondition: ${wo.id} still has open operations.`);
  }
  i.status = pass ? 'Passed' : 'Failed'; i.result = result; i.signedBy = c.user; i.signedAt = c.at;
  if (i.batchId) { const b = db.batches.find((x) => x.id === i.batchId)!; const cert = b.certId ? db.certs.find((m) => m.id === b.certId) : undefined;
    if (pass && b.status === 'Quarantine' && (!cert || cert.status === 'Verified')) { b.status = 'Released'; b.location = 'Umbargaon Main Store'; const bom = db.bom.find((x) => x.id === b.bomId)!; bom.stockQty = Math.min(bom.qty, bom.stockQty + b.qty); bom.reserved = bom.stockQty; c.notify('Material released to project', `${b.item} · ${b.id} reserved for ${bom.woIds.join(', ')}`, `/projects/${b.projectId}?tab=Material`); }
    if (!pass) b.status = 'Rejected'; }
  db.tasks.filter((t) => t.link === id && t.status === 'Open').forEach((t) => (t.status = 'Done'));
  if (!pass && c.event('event_inspection_fail', [id], 'Hold applied and NCR raised')) {
    const w = db.workOrders.find((x) => x.id === i.woId); if (w) w.status = 'On Hold';
    const n = c.id('NCR-DEMO'); db.ncrs.unshift({ id: n, projectId: i.projectId, woId: i.woId, inspectionId: id, title: `${i.title}: ${result}`, severity: i.point === 'Hold' ? 'Major' : 'Minor', owner: 'Vikram Patil', due: addDays(TODAY, 5), status: 'Open', rootCause: '', action: '' });
    c.task({ title: `Corrective action for ${n}`, owner: 'Vikram Patil', projectId: i.projectId, link: n, priority: 'High', source: 'Automation' });
    c.notify('Inspection failed — item on hold', `${id} raised ${n}`, `/quality?tab=NCRs&open=${n}`, 'High');
  }
  c.log(`Inspection ${i.status}`, id, [i.projectId, i.woId ?? '', i.batchId ?? ''], 'Scheduled', i.status);
}, pass ? 'Inspection passed and signed' : 'Failure recorded');
export const scheduleInspection = (v: Record<string, string>) => tx('inspection.record', (db, c) => { const w = get(db.workOrders, v.woId); const id = c.id('INSP'); db.inspections.push({ id, projectId: w.projectId, woId: w.id, type: v.type, title: v.title, point: v.point as 'Hold', status: 'Scheduled', date: v.date, inspector: c.user }); c.log('Inspection requested', id, [w.projectId, w.id]); return id; }, 'Inspection scheduled');
export const updateNcr = (id: string, v: { rootCause: string; action: string; status: 'Action In Progress' | 'Reinspection' | 'Closed' }) => tx(v.status === 'Closed' ? 'inspection.record' : 'ncr.action', (db, c) => {
  const n = get(db.ncrs, id); if (!v.rootCause || !v.action) refuse('Root cause and corrective action are required.');
  const before = n.status; if (v.status === 'Closed' && n.status !== 'Reinspection') refuse('Reinspection must be recorded before closure.');
  Object.assign(n, v);
  if (v.status === 'Closed') { n.closedBy = c.user; n.closedAt = c.at; const w = db.workOrders.find((x) => x.id === n.woId); if (w?.status === 'On Hold') w.status = 'In Progress';
    const i = db.inspections.find((x) => x.id === n.inspectionId); if (i) { i.status = 'Passed'; i.result = `${i.result ?? ''} Reinspection satisfactory.`; i.signedBy = c.user; i.signedAt = c.at; }
    db.tasks.filter((t) => t.link === id).forEach((t) => (t.status = 'Done')); }
  c.log(`NCR ${v.status}`, id, [n.projectId, n.woId ?? ''], before, v.status);
}, 'NCR updated');
export const calibrate = (id: string) => tx('inspection.record', (db, c) => { const x = get(db.calibrations, id); x.last = TODAY; x.due = addDays(TODAY, 180); c.log('Calibration recorded', id); }, 'Calibration recorded; next due in 180 days');
export const qualityRelease = (projectId: string) => tx('quality.release', (db, c) => {
  const p = get(db.projects, projectId); if (p.qualityRelease) refuse('Already released.');
  const wo = db.workOrders.filter((w) => w.projectId === projectId).find((w) => w.status !== 'Complete'); if (wo) refuse(`Release blocked: ${wo.id} is not complete.`);
  const d = dossier(db, projectId).items.filter((i) => !i.ok); if (d.length) refuse(`Release blocked: ${d.length} dossier item(s) open — ${d[0].id} (${d[0].issue}).`);
  p.qualityRelease = { by: c.user, date: c.at }; p.stage = 'Ready for Dispatch';
  c.notify('Quality release issued', `${projectId} cleared for dispatch preparation`, `/dispatch`, 'Info');
  c.log('Issued final quality release', projectId);
}, 'Quality release recorded');

// ---------- Dispatch ----------
export const packToggle = (id: string, pkg: string) => tx('dispatch.edit', (db, c) => { const s = get(db.shipments, id); if (s.status !== 'Planning') refuse('Packing is locked after release.'); const k = s.packages.find((x) => x.id === pkg)!; k.packed = !k.packed; c.log(`${k.description} ${k.packed ? 'packed' : 'unpacked'}`, id, [s.projectId]); });
export const checkToggle = (id: string, item: string) => tx('dispatch.edit', (db, c) => { const s = get(db.shipments, id); if (s.status !== 'Planning') refuse('Checklist is locked after release.'); const k = s.checklist.find((x) => x.id === item)!; if (item === 'transport' && !k.done && (!s.transporter || !s.vehicle)) refuse('Enter transporter and vehicle details first.'); k.done = !k.done; k.by = k.done ? c.user : undefined; k.date = k.done ? c.at : undefined; c.log(`${k.label}: ${k.done ? 'done' : 're-opened'}`, id, [s.projectId]); });
export const setTransport = (id: string, transporter: string, vehicle: string, freight: number) => tx('dispatch.edit', (db, c) => { const s = get(db.shipments, id); if (!transporter || !vehicle) refuse('Transporter and vehicle are required.'); Object.assign(s, { transporter, vehicle, freight }); c.log('Updated transport details', id, [s.projectId]); }, 'Transport details saved');
export const authorizeDispatch = (id: string) => tx('dispatch.authorize', (db, c) => { const s = get(db.shipments, id); if (s.status !== 'Planning') refuse('Already released.'); const r = dispatchChecks(db, s.projectId); if (!r.ready) refuse(`Release blocked: ${r.checks.filter((x) => !x.ok).length} requirement(s) open — ${r.checks.find((x) => !x.ok)!.label}.`); s.status = 'Released'; s.release = { by: c.user, date: c.at }; c.log('Dispatch authorised', id, [s.projectId], 'Planning', 'Released'); }, 'Dispatch released');
export const confirmDispatch = (id: string) => tx('dispatch.edit', (db, c) => {
  const s = get(db.shipments, id); if (s.status !== 'Released') refuse('Dispatch must be authorised before it can be confirmed.');
  s.status = 'In Transit'; s.dispatched = TODAY; s.tracking.unshift({ date: c.at, by: s.transporter, text: 'Departed works' });
  const p = get(db.projects, s.projectId); p.stage = 'In Transit';
  if (c.event('event_dispatch', [id, p.id], 'Milestone updated; PM and customer notified; installation task created')) {
    c.notify('Equipment dispatched', `${p.id}: PM ${p.pm} notified`, `/dispatch/${id}`);
    c.notify('Customer notification (simulated)', `${cname(db, p.customerId)} informed of dispatch`, `/dispatch/${id}`);
    c.task({ title: `Plan installation mobilisation for ${p.id}`, owner: p.siteLead, projectId: p.id, link: p.id, source: 'Automation', priority: 'High' });
  }
  c.log('Dispatch confirmed', id, [p.id], 'Released', 'In Transit');
}, 'Dispatch confirmed — milestone and notifications updated');
export const recordDelivery = (id: string, receivedBy: string, damage: string) => tx('dispatch.edit', (db, c) => { const s = get(db.shipments, id); if (s.status !== 'In Transit') refuse('Shipment is not in transit.'); if (!receivedBy) refuse('Enter the customer acknowledgement name.'); s.status = 'Delivered'; s.delivered = TODAY; s.receivedBy = receivedBy; s.damage = damage || undefined; s.tracking.unshift({ date: c.at, by: receivedBy, text: 'Proof of delivery acknowledged' }); if (damage) { c.task({ title: `Investigate transit damage / shortage on ${id}`, owner: 'Imran Shaikh', projectId: s.projectId, link: id, priority: 'High' }); } c.log('Proof of delivery recorded', id, [s.projectId]); }, 'Delivery recorded');

// ---------- Commissioning ----------
export const comToggle = (id: string, list: 'readiness' | 'install' | 'precom', index: number) => tx('site.edit', (db, c) => {
  const x = get(db.commissionings, id);
  if (list !== 'readiness') { const s = db.shipments.find((k) => k.projectId === x.projectId); if (s?.status !== 'Delivered') refuse('Equipment has not been delivered to site yet.'); }
  if (list === 'precom' && x.install.some((i) => !i.done)) refuse('Complete installation work packages first.');
  const item = x[list][index]; item.done = !item.done;
  x.status = x.precom.every((i) => i.done) ? 'Commissioning' : x.install.some((i) => i.done) ? 'Installation' : x.status;
  c.log(`${'name' in item ? item.name : item.item}: ${item.done ? 'complete' : 'open'}`, id, [x.projectId]);
});
export const mobilise = (id: string, engineer: string) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); if (!x.team.includes(engineer)) x.team.push(engineer); if (x.status === 'Planned') x.status = 'Mobilised'; c.task({ title: `Site mobilisation: ${engineer} to ${x.projectId}`, owner: engineer, projectId: x.projectId, link: id }); c.log(`Mobilised ${engineer}`, id, [x.projectId]); }, 'Engineer assigned and mobilisation task created');
export const testResult = (id: string, index: number, result: string) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); if (x.precom.some((i) => !i.done)) refuse('Complete pre-commissioning checks first.'); if (!result) refuse('Enter a measured result.'); x.tests[index].result = result; c.log(`Test result ${x.tests[index].name}: ${result}`, id, [x.projectId]); }, 'Test result recorded');
export const addPunch = (id: string, text: string) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); if (!text) refuse('Describe the item.'); x.punch.push({ id: c.id('PL'), text, status: 'Open' }); c.log('Punch item added', id, [x.projectId]); }, 'Punch item added');
export const closePunch = (id: string, pid: string) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); const k = x.punch.find((y) => y.id === pid)!; k.status = 'Closed'; k.closedBy = c.user; c.log(`Punch item closed: ${k.text}`, id, [x.projectId]); }, 'Punch item closed');
export const saveSiteReport = (id: string, r: Omit<import('../data/types').SiteReport, 'date' | 'by'>) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); x.reports.unshift({ date: TODAY, by: c.user, ...r }); if (r.customer && !/^(none|—|-|)$/i.test(r.customer)) c.task({ title: `Customer dependency: ${r.customer.slice(0, 80)}`, owner: 'Rohit Sharma', projectId: x.projectId, link: id }); c.log('Daily site report submitted', id, [x.projectId]); }, 'Site report submitted');
export const training = (id: string) => tx('site.edit', (db, c) => { const x = get(db.commissionings, id); x.trainingDone = true; c.log('Customer training recorded', id, [x.projectId]); }, 'Training recorded');
export const acceptCommissioning = (id: string, signatory: string) => tx('site.accept', (db, c) => {
  const x = get(db.commissionings, id); if (x.acceptance) refuse('Already accepted.');
  const open = [x.install.some((i) => !i.done) && 'installation work', x.precom.some((i) => !i.done) && 'pre-commissioning', x.tests.some((t) => !t.result) && 'test results', x.punch.some((p) => p.status === 'Open') && 'punch list', !x.trainingDone && 'customer training'].filter(Boolean);
  if (open.length) refuse(`Acceptance blocked — outstanding: ${open.join(', ')}.`);
  if (!signatory) refuse('Enter the customer signatory.');
  x.status = 'Accepted'; x.acceptance = { by: c.user, date: c.at, customerSignatory: signatory };
  const p = get(db.projects, x.projectId); p.stage = 'Warranty';
  if (c.event('event_commission', [id, p.id], 'Equipment passport, warranty and maintenance plan created')) {
    const months = db.quotes.find((q) => q.id === p.quoteId)?.revisions.slice(-1)[0].warrantyMonths ?? 12;
    const ship = db.shipments.find((s) => s.projectId === p.id);
    for (const w of db.workOrders.filter((k) => k.projectId === p.id)) {
      if (db.equipment.some((e) => e.woId === w.id)) continue;
      const eid = c.id('EQ-DEMO'); const boms = db.bom.filter((b) => b.woIds.includes(w.id));
      const eq: Equipment = { id: eid, tag: w.tag, serial: `UAC-${p.product}-26-${db.seq}`, category: p.product, model: w.equipment, customerId: p.customerId, site: p.plant, projectId: p.id, woId: w.id, mfgDate: w.actualEnd ?? TODAY, dispatchDate: ship?.dispatched ?? TODAY, commDate: TODAY, warrantyStart: TODAY, warrantyEnd: addDays(TODAY, Math.round(months * 30.4)),
        components: boms.map((b) => { const lot = db.batches.find((l) => l.bomId === b.id); return { name: b.description, batchId: lot?.id, supplier: db.suppliers.find((s) => s.id === lot?.supplierId)?.name ?? 'In stock', serial: lot?.heatNo ?? '—' }; }), docs: db.docs.filter((d) => d.projectId === p.id && d.dossier).map((d) => d.id),
        maintenance: [{ task: 'First preventive maintenance inspection', interval: 90, next: addDays(TODAY, 90) }, { task: 'Annual health check', interval: 365, next: addDays(TODAY, 365) }], history: [{ date: TODAY, type: 'Commissioned', text: `Accepted by ${signatory}.`, ref: id }] };
      db.equipment.unshift(eq);
      c.log('Equipment passport created', eid, [p.id, w.id, id]);
    }
    c.notify('Handover complete — warranty activated', `${p.id}: equipment passports created`, '/equipment');
  }
  c.log('Customer acceptance recorded', id, [p.id]);
}, 'Accepted — equipment handover workflow completed');

// ---------- Service ----------
export const createTicket = (v: Record<string, string>, photos: string[] = []) => tx('ticket.raise', (db, c) => {
  const e = get(db.equipment, v.equipmentId); const u = currentUser();
  if (u.role === 'customer' && e.customerId !== u.orgId) refuse('That equipment is not registered to your company.');
  const sev = v.severity as Ticket['severity']; const days = { Critical: 0, High: 1, Medium: 2, Low: 4 }[sev];
  const id = c.id('SR-DEMO'); const warranty = e.warrantyEnd >= TODAY;
  const repeat = db.tickets.filter((t) => t.equipmentId === e.id && diffDays(TODAY, t.created) <= 365);
  db.tickets.unshift({ id, equipmentId: e.id, customerId: e.customerId, title: v.title, description: v.description + (photos.length ? ` [Photos: ${photos.join(', ')}]` : ''), severity: sev, status: 'Assigned', warranty, created: TODAY, slaDue: addDays(TODAY, days), owner: 'Kavita Menon', parts: [], updates: [{ date: c.at, by: c.user, text: `Ticket raised. Warranty check: ${warranty ? 'in warranty' : `expired ${e.warrantyEnd} — chargeable unless covered by AMC`}.` }] });
  e.history.unshift({ date: TODAY, type: 'Service ticket', text: v.title, ref: id });
  if (repeat.length) c.task({ title: `Root-cause review: repeat issue on ${e.tag}`, owner: 'Dr. Kiran Deshpande', link: id, priority: 'High', source: 'Automation' });
  c.notify('New service ticket', `${id} ${sev} — assigned to Kavita Menon`, `/service/${id}`, sev === 'Critical' || sev === 'High' ? 'High' : 'Medium');
  c.log('Service ticket raised', id, [e.id, e.customerId]); return id;
}, 'Ticket raised, owner and SLA assigned');
export const ticketUpdate = (id: string, patch: { status?: Ticket['status']; text: string; visit?: string; owner?: string; rootCause?: string; resolution?: string }) => tx('ticket.edit', (db, c) => {
  const t = get(db.tickets, id); const before = t.status;
  if (patch.status === 'Resolved' && (!patch.rootCause || !patch.resolution)) refuse('Root cause and resolution are required.');
  if (patch.status === 'Visit Scheduled' && !patch.visit) refuse('Choose a visit date.');
  const { text, ...rest } = patch; Object.assign(t, Object.fromEntries(Object.entries(rest).filter(([, v]) => v)));
  t.firstResponse ??= TODAY; if (patch.status === 'Resolved') t.resolvedOn = TODAY;
  t.updates.unshift({ date: c.at, by: c.user, text });
  if (patch.status === 'Resolved') db.equipment.find((e) => e.id === t.equipmentId)?.history.unshift({ date: TODAY, type: 'Service resolved', text: patch.resolution!, ref: id });
  c.log('Service ticket updated', id, [t.equipmentId], before, t.status);
}, 'Ticket updated');
export const issueSpare = (ticketId: string, partId: string, qty: number) => tx('spare.edit', (db, c) => { const t = get(db.tickets, ticketId); const s = get(db.spares, partId); if (!qty || qty > s.stock) refuse(`Only ${s.stock} in stock.`); s.stock -= qty; s.usage.unshift({ date: TODAY, ref: ticketId, qty }); t.parts.push({ partId, qty }); db.equipment.find((e) => e.id === t.equipmentId)?.history.unshift({ date: TODAY, type: 'Component replaced', text: `${qty} × ${s.name}`, ref: ticketId }); c.log(`Issued ${qty} × ${s.partNo}`, ticketId, [partId, t.equipmentId]); }, 'Part issued to ticket');
export const signoffTicket = (id: string, name: string, rating: number) => tx(null, (db, c) => { const t = get(db.tickets, id); if (t.status !== 'Resolved') refuse('Ticket must be resolved first.'); if (!['customer', 'service'].includes(currentUser().role)) refuse('Sign-off is recorded by the customer or service team.'); if (!name) refuse('Enter the signatory.'); t.signoff = name; t.rating = rating; t.status = 'Closed'; c.log('Customer sign-off recorded', id, [t.equipmentId], 'Resolved', 'Closed'); }, 'Sign-off recorded; ticket closed');
export const amcVisit = (id: string, i: number) => tx('ticket.edit', (db, c) => { const a = get(db.amcs, id); a.schedule[i].done = true; a.equipmentIds.forEach((eid) => { const e = db.equipment.find((x) => x.id === eid); if (e) { e.history.unshift({ date: TODAY, type: 'Preventive visit', text: 'AMC visit completed', ref: id }); e.maintenance.forEach((m) => { if (diffDays(m.next, TODAY) <= 30) { m.last = TODAY; m.next = addDays(TODAY, m.interval); } }); } }); c.log('AMC visit completed', id, a.equipmentIds); }, 'Visit completed; maintenance dates advanced');
export const proposeRenewal = (id: string) => tx('ticket.edit', (db, c) => { const a = get(db.amcs, id); a.renewalProposed = true; c.task({ title: `Send AMC renewal proposal ${id} (${inr(a.value * 1.06)})`, owner: 'Priya Nair', link: id }); c.log('Renewal proposal drafted', id, a.equipmentIds); }, 'Renewal proposal drafted at +6% (illustrative)');
export const spareOrder = (customerId: string, partId: string, qty: number) => tx('spare.edit', (db, c) => { const e = db.equipment.find((x) => x.customerId === customerId); const id = c.id('SO-DEMO'); db.spareOrders.unshift({ id, customerId, partId, qty, status: 'Quoted', date: TODAY, warranty: !!e && e.warrantyEnd >= TODAY }); c.log('Spare quotation created', id, [partId, customerId]); }, 'Spare quotation created');
export const advanceSpareOrder = (id: string) => tx('spare.edit', (db, c) => { const o = get(db.spareOrders, id); if (o.status === 'Quoted') o.status = 'Confirmed'; else if (o.status === 'Confirmed') { const s = get(db.spares, o.partId); if (s.stock < o.qty) refuse('Insufficient stock to dispatch.'); s.stock -= o.qty; s.usage.unshift({ date: TODAY, ref: id, qty: o.qty }); o.status = 'Dispatched'; } c.log(`Spare order ${o.status}`, id, [o.partId]); }, 'Order updated');
export const replenishSpare = (id: string, qty: number) => tx('spare.edit', (db, c) => { const s = get(db.spares, id); if (!qty || qty < 1) refuse('Enter a quantity.'); s.stock += qty; c.log(`Replenished ${qty}`, id); }, 'Stock replenished');
export const ackAlarm = (key: string, equipment: string) => tx('telemetry.ack', (db, c) => { db.alarmAcks[key] = { by: c.user, at: c.at }; c.log('Acknowledged simulated plant alarm', equipment, [key]); }, 'Alarm acknowledged');
export const invoiceStep = (id: string) => tx('finance.edit', (db, c) => { const b = get(db.billing, id); const before = b.status; if (b.status === 'Pending') { const a = db.activities.find((x) => x.id === b.activity); if (a) { const n = schedule(db, a.projectId).find((x) => x.id === a.id); if (!n?.doneOn) refuse(`Billing milestone not achieved yet (${a.name}).`); } b.status = 'Invoiced'; } else if (b.status === 'Invoiced') b.status = 'Paid'; c.log(`Billing ${b.status}`, id, [b.projectId], before, b.status); }, 'Billing status updated');

// ---------- Automation & administration ----------
export const toggleRule = (id: string) => tx('rule.edit', (db, c) => { const r = get(db.rules, id); r.enabled = !r.enabled; c.log(`Rule ${r.enabled ? 'enabled' : 'disabled'}`, id); }, 'Rule updated');
export const saveRule = (id: string | null, v: Record<string, string>) => tx('rule.edit', (db, c) => {
  if (id) { Object.assign(get(db.rules, id), { name: v.name, owner: v.owner, escalationDays: +v.escalationDays, channel: v.channel, conditions: v.conditions, action: v.action }); c.log('Edited automation rule', id); }
  else { const nid = c.id('RUL'); db.rules.push({ id: nid, category: v.category, name: v.name, trigger: v.trigger as never, conditions: v.conditions, action: v.action, owner: v.owner, channel: v.channel, escalationDays: +v.escalationDays, approval: 'None', failure: 'Log failure and notify system administrator', enabled: true, fired: [] }); c.log('Created automation rule', nid); }
}, 'Rule saved');
export const runNow = (id: string) => tx('rule.edit', (db, c) => { const r = get(db.rules, id); if (!r.enabled) refuse('Enable the rule before running it.'); r.fired = []; const before = db.ruleLog.length; runRules(db, c); if (!db.ruleLog.slice(0, db.ruleLog.length - before).some((l) => l.ruleId === id)) db.ruleLog.unshift({ id: c.id('LOG'), at: c.at, ruleId: id, records: [], result: 'No match', detail: r.trigger.startsWith('event') ? 'Event rules run when the business event occurs' : 'No records currently meet the condition' }); c.log('Ran automation rule', id); }, 'Rule evaluated — see execution log');
export const toggleUser = (id: string) => tx('user.manage', (db, c) => { const u = get(db.users, id); if (u.name === c.user) refuse('You cannot deactivate yourself.'); u.active = !u.active; c.log(`User ${u.active ? 'activated' : 'deactivated'}`, id); }, 'User updated');
export const addUser = (v: Record<string, string>) => tx('user.manage', (db, c) => { const id = c.id('USR'); db.users.push({ id, name: v.name, email: v.email, role: v.role as never, title: v.title, active: true }); c.log('User created', id); }, 'User created');
export const masterAdd = (list: string, value: string) => tx('master.edit', (db, c) => { if (!value.trim()) refuse('Enter a value.'); if (db.master[list].some((x) => x.toLowerCase() === value.trim().toLowerCase())) refuse('That value already exists.'); db.master[list].push(value.trim()); c.log(`Added "${value}" to ${list}`, 'MASTER'); }, 'Added');
export const masterRemove = (list: string, value: string) => tx('master.edit', (db, c) => { db.master[list] = db.master[list].filter((x) => x !== value); c.log(`Removed "${value}" from ${list}`, 'MASTER'); }, 'Removed');
export const saveSettings = (v: Record<string, string>) => tx('master.edit', (db, c) => { const s = db.settings; const before = JSON.stringify(s); Object.assign(s, { slaDrawingDays: +v.slaDrawingDays, slaCertDays: +v.slaCertDays, costVarianceThreshold: +v.costVarianceThreshold, quoteApprovalLimit: +v.quoteApprovalLimit, leadSlaDays: +v.leadSlaDays }); db.users.forEach((u) => { if (u.role === 'sales') u.approvalLimit = s.quoteApprovalLimit; }); c.log('Updated system settings', 'SETTINGS', [], before, JSON.stringify(s)); }, 'Settings saved — rules re-evaluated');
export const markRead = (id?: string) => tx(null, (db) => { db.notifications.forEach((n) => { if (!id || n.id === id) n.read = true; }); });

export type { WorkOrder };
