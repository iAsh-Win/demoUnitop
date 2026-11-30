// Controlled retrieval over saved records. Deterministic intents; no value is invented.
import type { DB, User } from '../data/types';
import { TODAY, addDays, diffDays, fmtDate, inr, sum } from './core';
import { activeExceptions, completeness, dossier, finance, materialRadar, woState } from './analytics';
import { health, latestRev, poLateDays, schedule, downstream, isApproved } from './schedule';
import { PRODUCTS } from './products';
import { info } from './records';

export interface Answer {
  intent: string; direct: string; points: string[]; records: string[]; assumptions: string[];
  next: { label: string; to?: string; task?: { title: string; owner: string; projectId?: string; link?: string }; email?: { to: string; subject: string; body: string } }[];
}
export const SUGGESTED = [
  'Why is project UA-DEMO-026 at risk?', 'Which projects have milestones at risk this month?', 'Which delayed supplier deliveries affect manufacturing?', 'Which drawings are awaiting customer approval?',
  'Which active projects have incomplete quality dossiers?', 'Which equipment is approaching warranty expiry?', 'What are the open service cases for Northwind?', "Summarize this week's manufacturing progress",
  'Prepare a project review for management', 'What information is still missing from this CRP enquiry?', 'Compare the current supplier offer with the approved specification', 'Which projects have a cost variance above the threshold?',
];

const A = (intent: string, direct: string, extra: Partial<Answer> = {}): Answer => ({ intent, direct, points: [], records: [], assumptions: [`Records as saved on the demo date, ${fmtDate(TODAY)}.`], next: [], ...extra });
const cname = (db: DB, id: string) => db.customers.find((c) => c.id === id)?.name ?? id;

export function ask(db: DB, q: string, user: User): Answer {
  const s = q.toLowerCase();
  const active = db.projects.filter((p) => !p.closed);
  const idMatch = q.match(/\b(UA-DEMO-\d+|PO-DEMO-\d+|WO-\d{3}-\d+|ENQ-DEMO-\d+|QT-DEMO-\d+|SR-DEMO-\d+|EQ-DEMO-\d+|UA\d{3}-[A-Z]+-\d+|MTC-DEMO-\d+)\b/i)?.[0]?.toUpperCase();
  const customer = db.customers.find((c) => !c.duplicateFlag && s.includes(c.name.toLowerCase().split(' ')[0]));
  const project = db.projects.find((p) => p.id === idMatch) ?? (customer ? db.projects.find((p) => p.customerId === customer.id && !p.closed) : undefined);

  if (/(why|risk|delay|status|what.*happening|behind)/.test(s) && project) {
    const h = health(db, project); const ex = activeExceptions(db).filter((e) => e.projectId === project.id && e.area !== 'Finance');
    if (!ex.length && h.status === 'On Track') return A('Project risk', `${project.id} (${cname(db, project.customerId)}) is on track: actual ${h.actual}% against planned ${h.planned}%, dispatch forecast ${fmtDate(h.dispatch?.forecast)}.`, { records: [project.id] });
    const lines = ex.map((e) => { const node = h.nodes.find((n) => n.ref === e.ref); const dn = node ? downstream(h.nodes, node.id).filter((n) => n.slip || n.milestone).slice(0, 3).map((n) => n.name) : []; return `${e.title}. ${e.detail}${dn.length ? ` Dependent: ${dn.join(' → ')}.` : ''} Next action owner: ${e.owner}.`; });
    return A('Project risk', `${project.id} is ${h.status.toUpperCase()}: actual progress ${h.actual}% against planned ${h.planned}%. Forecast dispatch is ${fmtDate(h.dispatch?.forecast)} against a baseline of ${fmtDate(project.plannedDispatch)}${h.dispatchSlip ? ` (+${h.dispatchSlip} days)` : ''}. ${ex.length} recorded cause(s) support this.`, {
      points: lines, records: [project.id, ...new Set(ex.map((e) => e.ref).filter((r) => info(db, r))), ...(h.dispatch ? [h.dispatch.id] : [])],
      assumptions: [`Records as saved on ${fmtDate(TODAY)}.`, 'Forecasts follow the configured task dependencies and remaining durations; they are not a statistical prediction.', 'A missed supplier promise without a revised date is assumed to need at least four more days.'],
      next: [...ex.slice(0, 3).map((e) => ({ label: `Create task: ${e.actions[0].label} (${e.owner})`, task: { title: `${e.actions[0].label} — ${e.title}`, owner: e.owner, projectId: project.id, link: e.ref } })),
        { label: 'Draft customer status email', email: { to: db.customers.find((c) => c.id === project.customerId)!.contacts[0].email, subject: `${project.id} — schedule status`, body: `Dear ${db.customers.find((c) => c.id === project.customerId)!.contacts[0].name},\n\nProgress on ${project.name} stands at ${h.actual}% against a planned ${h.planned}%.\n${db.docs.some((d) => d.projectId === project.id && latestRev(d).status === 'Submitted to Customer') ? 'We request your approval of the pending drawing revision so that dependent fabrication can proceed.\n' : ''}We are reviewing the dispatch date and will confirm it in writing.\n\nRegards,\n${user.name}` } },
        { label: 'Open dependency view', to: `/projects/${project.id}?tab=Milestones` }],
    });
  }
  if (/milestone/.test(s)) {
    const rows = active.flatMap((p) => schedule(db, p.id)).filter((n) => n.milestone && ['Overdue', 'At Risk'].includes(n.status) && n.end <= addDays(TODAY, 45));
    return A('Milestones at risk', rows.length ? `${rows.length} milestone(s) are overdue or at risk in the current window.` : 'No milestones are currently at risk.', { points: rows.map((n) => `${n.projectId} · ${n.name}: baseline ${fmtDate(n.end)}, forecast ${fmtDate(n.forecast)} (+${n.slip} d). ${n.why}. Owner: ${n.owner}.`), records: rows.map((n) => n.id), next: [{ label: 'Open Control Tower', to: '/control-tower' }] });
  }
  if (/(supplier|deliver|material|short)/.test(s) && !/offer|compare/.test(s)) {
    const rows = materialRadar(db).filter((m) => ['Late Supply', 'Shortage'].includes(m.status));
    return A('Supply impact', rows.length ? `${rows.length} material line(s) are late or uncovered and linked to manufacturing.` : 'No late or uncovered material is currently affecting manufacturing.', { points: rows.map((m) => `${m.description} (${m.projectId}) — ${m.status}${m.po && poLateDays(m.po) ? `, ${m.po.id} ${poLateDays(m.po)} days late` : ''}${m.eta ? `, expected ${fmtDate(m.eta)}` : ''}, required ${fmtDate(m.requiredBy)}. Affects ${m.woIds.join(', ')}${m.impact.length ? `; exposes ${m.impact[0].name}` : ''}.`), records: [...new Set(rows.flatMap((m) => [m.po?.id ?? m.id, ...m.woIds]))], next: rows.slice(0, 2).map((m) => ({ label: `Create buyer task: ${m.description.split(',')[0]}`, task: { title: `Recover supply: ${m.description}`, owner: 'Neha Joshi', projectId: m.projectId, link: m.po?.id ?? m.id } })) });
  }
  if (/(drawing|document).*(await|pending|approv)|(await|pending).*(drawing|approval)/.test(s)) {
    const rows = db.docs.filter((d) => latestRev(d).status === 'Submitted to Customer');
    return A('Pending approvals', rows.length ? `${rows.length} document(s) await customer approval.` : 'No documents are awaiting customer approval.', { points: rows.map((d) => { const r = latestRev(d); return `${d.id} Rev ${r.rev} — ${d.title}; submitted ${fmtDate(r.submitted)} (${diffDays(TODAY, r.submitted!)} days). Source: revision register.`; }), records: rows.map((d) => d.id), next: rows.slice(0, 2).map((d) => ({ label: `Create reminder task for ${d.id}`, task: { title: `Chase approval of ${d.id}`, owner: 'Sameer Kulkarni', projectId: d.projectId, link: d.id } })) });
  }
  if (/dossier|certificate|quality/.test(s)) {
    const rows = active.map((p) => ({ p, d: dossier(db, p.id) })).filter((x) => x.d.total && x.d.score < 100);
    return A('Quality dossiers', `${rows.length} active project(s) have incomplete quality dossiers.`, { points: rows.map((x) => `${x.p.id}: ${x.d.done}/${x.d.total} items (${x.d.score}%). Open: ${x.d.items.filter((i) => !i.ok).slice(0, 4).map((i) => `${i.id} (${i.issue})`).join(', ')}.`), records: rows.flatMap((x) => [x.p.id, ...x.d.items.filter((i) => !i.ok).slice(0, 3).map((i) => i.id)]), assumptions: ['Completeness is a checklist calculation; the authorised quality team decides whether requirements are satisfied.'], next: [{ label: 'Open Quality dossier', to: '/quality?tab=Dossier+%26+release' }] });
  }
  if (/warrant/.test(s)) {
    const rows = db.equipment.map((e) => ({ e, d: diffDays(e.warrantyEnd, TODAY) })).filter((x) => x.d <= 90).sort((a, b) => a.d - b.d);
    return A('Warranty', `${rows.filter((x) => x.d >= 0).length} equipment warranty(ies) end within 90 days; ${rows.filter((x) => x.d < 0).length} already expired.`, { points: rows.map((x) => `${x.e.id} ${x.e.tag} (${cname(db, x.e.customerId)}): ${x.d >= 0 ? `ends in ${x.d} days` : `expired ${-x.d} days ago`} — ${fmtDate(x.e.warrantyEnd)}.`), records: rows.map((x) => x.e.id), next: rows.filter((x) => x.d >= 0).slice(0, 2).map((x) => ({ label: `Propose AMC for ${x.e.tag}`, task: { title: `AMC proposal for ${x.e.id}`, owner: 'Kavita Menon', link: x.e.id } })) });
  }
  if (/service|ticket|case|complaint/.test(s)) {
    const rows = db.tickets.filter((t) => !['Closed'].includes(t.status) && (!customer || t.customerId === customer.id));
    return A('Service cases', rows.length ? `${rows.length} open service case(s)${customer ? ` for ${customer.name}` : ''}.` : `No open service cases${customer ? ` for ${customer.name}` : ''}.`, { points: rows.map((t) => `${t.id} [${t.severity}] ${t.title} — ${t.status}, SLA ${fmtDate(t.slaDue)}, owner ${t.owner}, ${t.warranty ? 'warranty' : 'chargeable'}.`), records: rows.flatMap((t) => [t.id, t.equipmentId]), next: rows.slice(0, 1).map((t) => ({ label: 'Open ticket with troubleshooting sources', to: `/service/${t.id}` })) });
  }
  if (/manufactur|production|work.?order|bottleneck/.test(s)) {
    const wos = db.workOrders.filter((w) => w.status !== 'Planned' && w.status !== 'Complete');
    return A('Manufacturing progress', `${wos.length} work order(s) are open; ${wos.filter((w) => woState(db, w).display === 'Blocked').length} blocked at their next operation.`, { points: wos.map((w) => { const x = woState(db, w); return `${w.id} ${w.equipment}: ${w.operations.filter((o) => o.status === 'Done').length}/${w.operations.length} operations, next "${x.op?.name ?? 'closure'}" — ${x.display}${x.blockers[0] ? `: ${x.blockers[0].text}` : ''}.`; }), records: wos.map((w) => w.id), next: [{ label: 'Open manufacturing board', to: '/manufacturing' }] });
  }
  if (/(management|review|summary|portfolio|weekly report)/.test(s)) {
    const hs = active.map((p) => ({ p, h: health(db, p) })); const ex = activeExceptions(db).filter((e) => e.severity === 'High');
    return A('Management review', `Portfolio of ${active.length} active projects: ${hs.filter((x) => x.h.status === 'On Track').length} on track, ${hs.filter((x) => x.h.status !== 'On Track').length} at risk or delayed. ${ex.length} high-priority exception(s). ${db.tickets.filter((t) => !['Closed', 'Resolved'].includes(t.status)).length} open service ticket(s).`, { points: [...hs.map((x) => `${x.p.id} ${cname(db, x.p.customerId)} — ${x.h.status}; ${x.h.actual}% vs ${x.h.planned}% planned; dispatch ${fmtDate(x.h.dispatch?.forecast)}.`), ...ex.map((e) => `HIGH: ${e.projectId ?? e.area} — ${e.title} (owner ${e.owner}).`)], records: [...hs.map((x) => x.p.id), ...new Set(ex.map((e) => e.ref).filter((r) => info(db, r)))], next: [{ label: 'Open reports', to: '/reports' }] });
  }
  if (/missing|incomplete|enquiry/.test(s)) {
    const e = db.enquiries.find((x) => x.id === idMatch) ?? db.enquiries.find((x) => x.status === 'Clarification' && s.includes(x.product.toLowerCase())) ?? db.enquiries.find((x) => x.status === 'Clarification' && (!customer || x.customerId === customer.id));
    if (!e) return A('Enquiry completeness', 'No enquiry in the clarification queue matches that question.');
    const c = completeness(e);
    return A('Enquiry completeness', `${e.id} (${PRODUCTS[e.product].short}, ${cname(db, e.customerId)}) is ${c.score}% complete: ${c.done} of ${c.total} checklist items. ${c.missing.length} missing, ${c.unverified.length} awaiting verification.`, { points: c.missing.map((m) => `Missing ${m.kind.toLowerCase()}: ${m.label}`), records: [e.id], assumptions: ['Score = completed mandatory checklist items ÷ total. Missing chemistry is never inferred.'], next: [{ label: 'Draft clarification request', to: `/enquiries/${e.id}?tab=Clarifications` }] });
  }
  if (/offer|quot.*(compare|spec)|compare|specification/.test(s)) {
    const r = db.rfqs.find((x) => x.quotes.length > 1) ?? db.rfqs[0];
    if (!r?.quotes.length) return A('Offer comparison', 'No supplier quotations are recorded to compare.');
    const spec = db.docs.find((d) => d.type === 'Datasheet' && d.projectId === r.projectId);
    return A('Offer comparison', `${r.id} — ${r.title}: ${r.quotes.length} offers. ${r.quotes.filter((x) => x.exceptions.length).length} contain technical exceptions, so prices are not directly like-for-like.`, { points: r.quotes.map((x) => `${db.suppliers.find((k) => k.id === x.supplierId)?.name}: ${inr(x.qty * x.unitPrice)} + ${x.taxPct}% tax, ${x.deliveryWeeks} weeks. ${x.exceptions.length ? 'Exceptions: ' + x.exceptions.join('; ') : 'No stated exceptions.'}`), records: [r.id, ...(spec ? [spec.id] : []), ...r.quotes.map((x) => x.supplierId)], assumptions: [`Specification source: ${spec ? `${spec.id} Rev ${latestRev(spec).rev}, "${spec.sections[1]?.title ?? spec.sections[0]?.title}"` : 'project BOM'}.`, 'Engineering must accept any deviation before award.'], next: [{ label: 'Open comparison matrix', to: `/procurement/rfq/${r.id}` }] });
  }
  if (/cost|margin|variance|budget|profit/.test(s)) {
    if (!['exec', 'finance', 'pm', 'sales', 'admin'].includes(user.role)) return A('Access restricted', 'Your role is not authorised to view cost and margin data.', { assumptions: ['Answers respect role permissions.'] });
    const rows = active.map((p) => ({ p, f: finance(db, p) })).filter((x) => x.f.variancePct > db.settings.costVarianceThreshold);
    return A('Cost variance', rows.length ? `${rows.length} project(s) exceed the ${db.settings.costVarianceThreshold}% variance threshold.` : `No project exceeds the ${db.settings.costVarianceThreshold}% threshold.`, { points: rows.flatMap((x) => [`${x.p.id}: variance ${inr(x.f.variance)} (${x.f.variancePct}%); margin ${x.f.baselineMarginPct}% → ${x.f.marginPct}%.`, ...x.f.drivers.map((d) => `↳ ${d.label}: ${inr(d.amount)} — ${d.assumption} [${d.evidence}]`)]), records: rows.flatMap((x) => ['FIN-' + x.p.id, ...x.f.drivers.map((d) => d.evidence).filter((r) => info(db, r))]), next: [{ label: 'Open project costing', to: '/finance' }] });
  }
  if (idMatch) {
    const r = info(db, idMatch);
    if (r) {
      const doc = db.docs.find((d) => d.id === r.id);
      return A('Record summary', `${r.type} ${r.id}: ${r.label}${r.status ? ` — status ${r.status}` : ''}.`, { points: doc ? [`Latest revision ${latestRev(doc).rev}; latest approved: ${[...doc.revisions].reverse().find((x) => x.status.startsWith('Approved'))?.rev ?? (isApproved(doc) ? latestRev(doc).rev : 'none currently in force')}.`] : db.audit.filter((a) => a.record === r.id).slice(-4).map((a) => `${fmtDate(a.at)} ${a.user}: ${a.action}`), records: [r.id], next: [{ label: `Open ${r.type.toLowerCase()}`, to: r.to }] });
    }
  }
  if (customer) {
    const p = db.projects.filter((x) => x.customerId === customer.id), t = db.tickets.filter((x) => x.customerId === customer.id && x.status !== 'Closed');
    return A('Account summary', `${customer.name}: ${p.length} project(s), ${db.enquiries.filter((e) => e.customerId === customer.id).length} enquiry(ies), ${t.length} open service case(s), ${inr(sum(p, (x) => x.value))} recorded order value.`, { records: [customer.id, ...p.map((x) => x.id), ...t.map((x) => x.id)], next: [{ label: 'Generate account brief', to: `/crm/${customer.id}?tab=Account+brief` }] });
  }
  return A('Not found', 'I could not match that question to authorised records, so I will not guess. Try one of the suggested questions, or mention a record ID or customer name.', { assumptions: ['The demo assistant uses fixed retrieval intents over saved records.'] });
}

export function knowledge(db: DB, q: string) {
  const words = q.toLowerCase().split(/[^a-z0-9\-]+/).filter((w) => w.length > 2 && !['the', 'what', 'which', 'are', 'for', 'this', 'and', 'how', 'does', 'between', 'with'].includes(w));
  const idm = db.docs.find((d) => q.toUpperCase().includes(d.id)) ?? db.docs.find((d) => d.tag && q.toUpperCase().includes(d.tag));
  const hits: { source: string; revision: string; section: string; text: string; score: number }[] = [];
  for (const d of db.docs) for (const sec of d.sections) {
    const h = `${d.id} ${d.title} ${d.tag} ${sec.title} ${sec.text}`.toLowerCase();
    const score = words.reduce((s, w) => s + (h.includes(w) ? 1 : 0), 0) + (idm?.id === d.id ? 3 : 0);
    if (score > 1 || (idm?.id === d.id)) hits.push({ source: d.id, revision: latestRev(d).rev + ' · ' + latestRev(d).status, section: sec.title, text: sec.text, score });
  }
  for (const p of db.procedures) for (const sec of p.sections) {
    const h = `${p.title} ${p.keywords.join(' ')} ${sec.title} ${sec.text}`.toLowerCase();
    const score = words.reduce((s, w) => s + (h.includes(w) ? 1 : 0) + (p.keywords.includes(w) ? 1 : 0), 0);
    if (score > 1) hits.push({ source: p.id, revision: p.revision + ' · Approved', section: sec.title, text: sec.text, score });
  }
  hits.sort((a, b) => b.score - a.score);
  let summary = '';
  if (idm && /latest|approved revision/i.test(q)) { const a = [...idm.revisions].reverse().find((r) => r.status.startsWith('Approved')); summary = a ? `Latest approved revision of ${idm.id} is Rev ${a.rev} (${a.status}, ${fmtDate(a.approvedAt)}). Latest issued is Rev ${latestRev(idm).rev} — ${latestRev(idm).status}.` : `${idm.id} has no approved revision in force. Latest is Rev ${latestRev(idm).rev} — ${latestRev(idm).status}.`; }
  else if (idm && /chang|differ/i.test(q)) summary = `Revision history of ${idm.id}: ${idm.revisions.map((r) => `Rev ${r.rev} (${fmtDate(r.date)}) — ${r.changes}`).join(' | ')}`;
  else if (/pending|awaiting/i.test(q)) { const p = db.docs.filter((d) => latestRev(d).status === 'Submitted to Customer'); summary = p.length ? `Awaiting customer approval: ${p.map((d) => `${d.id} Rev ${latestRev(d).rev}`).join(', ')}.` : 'No documents are awaiting customer approval.'; }
  return { summary, hits: hits.slice(0, 4), doc: idm?.id };
}
