// Derived operational intelligence: everything here is calculated from saved records.
import type { DB, Enquiry, Operation, Project, TriggerKey, WorkOrder } from '../data/types';
import { TODAY, addDays, diffDays, fmtDate, inr, sum } from './core';
import { PRODUCTS } from './products';
import { downstream, health, isApproved, latestRev, poEta, poLateDays, poOpenQty, schedule } from './schedule';

export function completeness(e: Enquiry) {
  const p = PRODUCTS[e.product];
  const checks = [
    ...p.fields.filter((f) => f.req).map((f) => ({ id: f.key, label: f.label, kind: 'Parameter' as const, ok: !!e.params[f.key]?.value, verified: !!e.params[f.key]?.verified })),
    ...p.docs.map((d) => ({ id: d, label: d, kind: 'Document' as const, ok: e.attachments.some((a) => a.kind === d || (a.kind === 'Water analysis report' && /report|analysis/i.test(d))), verified: true })),
  ];
  const done = checks.filter((c) => c.ok).length;
  return { checks, done, total: checks.length, score: checks.length ? Math.round((done / checks.length) * 100) : 100, missing: checks.filter((c) => !c.ok), unverified: checks.filter((c) => c.ok && !c.verified) };
}

/** Rules that flag possible unit or value inconsistencies without changing anything. */
export function dataFlags(e: Enquiry) {
  const out: string[] = [];
  const v = (k: string) => { const p = e.params[k]; if (!p?.value) return undefined; const n = parseFloat(p.value); return Number.isNaN(n) ? undefined : p.unit === 'g/L' ? n * 1000 : n; };
  for (const [k, p] of Object.entries(e.params)) if (p.unit === 'g/L' && ['tds', 'tss', 'cod', 'bod'].includes(k)) out.push(`${k.toUpperCase()} is recorded in g/L while other concentrations use mg/L — confirm before design use.`);
  const tds = v('tds'), cl = v('chloride'), so4 = v('sulphate'), ph = v('ph'), cod = v('cod'), bod = v('bod');
  if (tds && (cl ?? 0) + (so4 ?? 0) > tds) out.push('Chloride + sulphate exceed TDS — values conflict.');
  if (ph !== undefined && (ph < 0 || ph > 14)) out.push('pH is outside 0–14.');
  if (cod && bod && bod > cod) out.push('BOD exceeds COD — please recheck the report.');
  return out;
}

export function opBlockers(db: DB, wo: WorkOrder, op: Operation) {
  const out: { text: string; ref: string; owner: string }[] = [];
  if (op.docGate) {
    const d = db.docs.find((x) => x.id === op.docGate);
    if (d && !isApproved(d)) out.push({ text: `Drawing ${d.id} Rev ${latestRev(d).rev} not approved (${latestRev(d).status})`, ref: d.id, owner: 'Sameer Kulkarni' });
  }
  for (const m of op.materialGate ?? []) {
    const b = db.bom.find((x) => x.id === m);
    if (b && b.stockQty < b.qty) out.push({ text: `Material short: ${b.description} (${b.stockQty}/${b.qty} ${b.uom})`, ref: b.poId ?? b.id, owner: 'Neha Joshi' });
  }
  if (db.ncrs.some((n) => n.woId === wo.id && n.status !== 'Closed' && n.severity === 'Major')) {
    const n = db.ncrs.find((x) => x.woId === wo.id && x.status !== 'Closed')!;
    out.push({ text: `Open major NCR ${n.id}`, ref: n.id, owner: n.owner });
  }
  return out;
}
export const nextOp = (wo: WorkOrder) => wo.operations.find((o) => o.status !== 'Done');
export function woState(db: DB, wo: WorkOrder) {
  const op = nextOp(wo);
  const blockers = op ? opBlockers(db, wo, op) : [];
  // Blockers further down the route are surfaced early so owners can act before the operation is reached.
  const upcoming = wo.operations.filter((o) => o.status !== 'Done' && o !== op).flatMap((o) => opBlockers(db, wo, o));
  const unissuable = wo.operations.some((o) => o.status !== 'Done' && o.materialGate?.some((m) => { const b = db.bom.find((x) => x.id === m); return b && b.stockQty < b.qty; }));
  const insp = db.inspections.filter((i) => i.woId === wo.id);
  return {
    op, blockers, upcoming,
    material: unissuable ? 'Short' : 'Ready',
    drawing: wo.operations.some((o) => o.docGate && o.status !== 'Done' && !isApproved(db.docs.find((d) => d.id === o.docGate))) ? 'Pending' : 'Approved',
    inspection: insp.some((i) => i.status === 'Failed') && db.ncrs.some((n) => n.woId === wo.id && n.status !== 'Closed') ? 'On Hold' : insp.length && insp.every((i) => i.status === 'Passed') ? 'Passed' : insp.length ? 'Pending' : '—',
    display: wo.status === 'Complete' ? 'Complete' : wo.status === 'On Hold' ? 'On Hold' : blockers.length ? 'Blocked' : wo.status,
  };
}

export function materialRadar(db: DB, projectId?: string) {
  return db.bom.filter((b) => !projectId || b.projectId === projectId).map((b) => {
    const pos = db.pos.filter((p) => p.lines.some((l) => l.bomId === b.id));
    const open = sum(pos, (p) => sum(p.lines.filter((l) => l.bomId === b.id), (l) => l.qty - l.received));
    const po = pos.find((p) => poOpenQty(p) > 0) ?? pos[0];
    const eta = po && open > 0 ? poEta(po) : undefined;
    const quarantined = db.batches.some((x) => x.bomId === b.id && x.status === 'Quarantine');
    const uncovered = Math.max(0, b.qty - b.stockQty - open);
    const status = b.stockQty >= b.qty ? (quarantined ? 'Quarantine Hold' : 'Covered') : uncovered > 0 ? 'Shortage' : eta && (eta > b.requiredBy || (po && poLateDays(po))) ? 'Late Supply' : 'On Order';
    const nodes = schedule(db, b.projectId);
    const woNode = nodes.find((n) => b.woIds.includes(n.ref ?? ''));
    const impact = status === 'Covered' ? [] : woNode ? downstream(nodes, woNode.id).filter((n) => n.milestone) : [];
    return { ...b, open, uncovered, po, eta, status, supplier: db.suppliers.find((s) => s.id === po?.supplierId)?.name ?? '— not ordered', impact };
  });
}

export function dossier(db: DB, projectId: string) {
  const items = [
    ...db.docs.filter((d) => d.projectId === projectId && d.dossier).map((d) => ({ id: d.id, category: 'Approved document', name: d.title, ok: isApproved(d), issue: `Rev ${latestRev(d).rev} — ${latestRev(d).status}` })),
    ...db.certs.filter((c) => c.projectId === projectId).map((c) => ({ id: c.id, category: 'Material certificate', name: `${c.type} · heat ${c.heatNo}`, ok: c.status === 'Verified', issue: c.status })),
    ...db.inspections.filter((i) => i.projectId === projectId).map((i) => ({ id: i.id, category: i.type.includes('hydro') ? 'Test record' : 'Inspection report', name: i.title, ok: i.status === 'Passed' && !!i.signedBy, issue: i.status === 'Passed' ? 'Missing signature' : i.status })),
    ...db.ncrs.filter((n) => n.projectId === projectId).map((n) => ({ id: n.id, category: 'Non-conformance', name: n.title, ok: n.status === 'Closed', issue: n.status })),
  ];
  const done = items.filter((i) => i.ok).length;
  return { items, done, total: items.length, score: items.length ? Math.round((done / items.length) * 100) : 0 };
}

export function dispatchChecks(db: DB, projectId: string) {
  const p = db.projects.find((x) => x.id === projectId)!;
  const ship = db.shipments.find((s) => s.projectId === projectId);
  const wos = db.workOrders.filter((w) => w.projectId === projectId);
  const holds = db.inspections.filter((i) => i.projectId === projectId && i.point === 'Hold' && i.status !== 'Passed');
  const certs = db.certs.filter((c) => c.projectId === projectId && c.status !== 'Verified');
  const ncr = db.ncrs.filter((n) => n.projectId === projectId && n.status !== 'Closed');
  const checks: { label: string; ok: boolean; detail: string; ref: string; group: string }[] = [
    { group: 'Manufacturing', label: 'All work orders complete', ok: wos.length > 0 && wos.every((w) => w.status === 'Complete'), detail: `${wos.filter((w) => w.status === 'Complete').length}/${wos.length} complete`, ref: wos.find((w) => w.status !== 'Complete')?.id ?? p.id },
    { group: 'Quality', label: 'Hold-point inspections passed', ok: !holds.length, detail: holds.length ? `${holds.length} pending` : 'All passed', ref: holds[0]?.id ?? p.id },
    { group: 'Quality', label: 'Material certificates verified', ok: !certs.length, detail: certs.length ? `${certs[0].id} ${certs[0].status}` : 'All verified', ref: certs[0]?.id ?? p.id },
    { group: 'Quality', label: 'No open non-conformances', ok: !ncr.length, detail: ncr.length ? `${ncr[0].id} open` : 'None open', ref: ncr[0]?.id ?? p.id },
    { group: 'Quality', label: 'Authorised quality release', ok: !!p.qualityRelease, detail: p.qualityRelease ? `${p.qualityRelease.by}, ${p.qualityRelease.date}` : 'Not released', ref: p.id },
    { group: 'Logistics', label: 'All packages packed', ok: !!ship?.packages.every((k) => k.packed), detail: `${ship?.packages.filter((k) => k.packed).length ?? 0}/${ship?.packages.length ?? 0} packed`, ref: ship?.id ?? p.id },
    ...(ship?.checklist ?? []).map((c) => ({ group: 'Logistics', label: c.label, ok: c.done, detail: c.done ? `${c.by ?? 'Recorded'}${c.date ? ', ' + c.date : ''}` : 'Pending', ref: ship!.id })),
  ];
  return { checks, ready: checks.every((c) => c.ok), done: checks.filter((c) => c.ok).length };
}

export function genealogy(db: DB, woId: string) {
  const wo = db.workOrders.find((w) => w.id === woId);
  if (!wo) return [];
  const boms = db.bom.filter((b) => b.woIds.includes(woId));
  return boms.map((b) => {
    const batches = db.batches.filter((x) => x.bomId === b.id);
    return {
      bom: b,
      chains: batches.map((batch) => ({
        batch, issue: db.movements.filter((m) => m.batchId === batch.id && m.type === 'Issue'), grn: db.receipts.find((r) => r.id === batch.grnId),
        po: db.pos.find((p) => p.id === batch.poId), supplier: db.suppliers.find((s) => s.id === batch.supplierId),
        cert: db.certs.find((c) => c.id === batch.certId), inspection: db.inspections.find((i) => i.batchId === batch.id),
      })),
    };
  });
}

const BUDGET_SPLIT: Record<string, number> = { Engineering: 0.087, Material: 0.4, 'Bought-out equipment': 0.28, 'Fabrication & labour': 0.14, Subcontracting: 0.044, Freight: 0.028, 'Site & commissioning': 0.021, Rework: 0 };
const ESTIMATE_RATE: Record<string, number> = { 'BOM-026-020': 420 };
export function finance(db: DB, p: Project) {
  const costs = db.costs.filter((c) => c.projectId === p.id);
  const lines = Object.entries(BUDGET_SPLIT).map(([category, s]) => ({
    category, budget: Math.round(p.budget * s),
    actual: sum(costs.filter((c) => c.category === category && c.type === 'Actual'), (c) => c.amount),
    committed: sum(costs.filter((c) => c.category === category && c.type === 'Commitment'), (c) => c.amount),
  }));
  const drivers: { label: string; amount: number; evidence: string; assumption: string }[] = [];
  for (const po of db.pos.filter((x) => x.projectId === p.id)) for (const l of po.lines) {
    const est = ESTIMATE_RATE[l.bomId];
    if (est && l.price > est) drivers.push({ label: 'Material price above estimate', amount: (l.price - est) * l.qty, evidence: po.id, assumption: `₹${l.price}/kg ordered vs ₹${est}/kg estimated × ${l.qty} kg` });
  }
  const rework = sum(costs.filter((c) => c.category === 'Rework'), (c) => c.amount);
  if (rework) drivers.push({ label: 'Unplanned rework', amount: rework, evidence: p.id, assumption: 'Booked rework cost entries' });
  const h = health(db, p);
  if (h.dispatchSlip) drivers.push({ label: 'Schedule slip standby cost', amount: h.dispatchSlip * 35_000, evidence: h.dispatch!.id, assumption: `${h.dispatchSlip} days × ₹35,000/day (configured standby assumption)` });
  for (const c of db.changes.filter((x) => x.projectId === p.id && x.status === 'Approved')) drivers.push({ label: 'Approved scope change', amount: c.cost, evidence: c.id, assumption: 'Cost booked; price variation not yet agreed' });
  const ship = db.shipments.find((s) => s.projectId === p.id);
  const freightBudget = lines.find((l) => l.category === 'Freight')!.budget;
  if (ship && ship.freight > freightBudget * 1.02) drivers.push({ label: 'Freight variation', amount: ship.freight - freightBudget, evidence: ship.id, assumption: 'Current freight estimate vs budget line' });
  const variance = sum(drivers, (d) => d.amount);
  const eac = p.budget + variance;
  const actual = sum(lines, (l) => l.actual), committed = sum(lines, (l) => l.committed);
  const billing = db.billing.filter((b) => b.projectId === p.id);
  const received = sum(billing.filter((b) => b.status === 'Paid'), (b) => b.amount);
  const overdue = billing.filter((b) => b.status === 'Invoiced' && b.due < TODAY);
  return { lines, drivers, variance, variancePct: +((variance / p.budget) * 100).toFixed(1), eac, actual, committed, margin: p.value - eac, marginPct: +(((p.value - eac) / p.value) * 100).toFixed(1), baselineMarginPct: +(((p.value - p.budget) / p.value) * 100).toFixed(1), billing, received, overdue };
}

export interface Exception {
  key: string; trigger: TriggerKey; severity: 'High' | 'Medium' | 'Low'; area: string; projectId?: string;
  title: string; detail: string; ref: string; owner: string; since: string; impact?: string; actions: { label: string; ref: string }[];
}

export function exceptions(db: DB): Exception[] {
  const out: Exception[] = [];
  const add = (e: Exception) => out.push(e);
  const projName = (id?: string) => db.projects.find((p) => p.id === id);

  for (const po of db.pos) {
    const late = poLateDays(po);
    if (!late) continue;
    const nodes = schedule(db, po.projectId);
    const node = nodes.find((n) => n.ref === po.id);
    const wo = db.workOrders.find((w) => db.bom.some((b) => po.lines.some((l) => l.bomId === b.id) && b.woIds.includes(w.id)));
    const disp = nodes.find((n) => n.kind === 'dispatch');
    add({ key: `po:${po.id}`, trigger: 'po_overdue', severity: po.critical ? 'High' : 'Medium', area: 'Procurement', projectId: po.projectId, ref: po.id, owner: 'Neha Joshi', since: po.promised,
      title: `${po.lines[0].description.split(',')[0]} is ${late} day${late > 1 ? 's' : ''} late`,
      detail: `${po.id} from ${db.suppliers.find((s) => s.id === po.supplierId)?.name} was committed for ${fmtDate(po.promised)}. ${po.revised ? `Revised commitment ${fmtDate(po.revised)}.` : 'No written revised date is recorded.'}${wo ? ` The item is required for ${wo.id} (${wo.equipment}).` : ''}`,
      impact: node && disp && disp.slip ? `Dispatch forecast ${fmtDate(disp.forecast)} (+${disp.slip} days)` : 'No dispatch milestone impact at current forecast',
      actions: [{ label: 'Confirm revised supplier commitment', ref: po.id }, { label: 'Check approved alternative suppliers', ref: po.rfqId ?? po.supplierId }, ...(wo ? [{ label: 'Review dependent assembly schedule', ref: wo.id }] : []), { label: 'Review milestone impact', ref: disp?.id ?? po.projectId }] });
  }

  for (const d of db.docs) {
    const r = latestRev(d);
    if (r.status !== 'Submitted to Customer' || !r.submitted) continue;
    const age = diffDays(TODAY, r.submitted);
    if (age <= db.settings.slaDrawingDays) continue;
    const ops = db.workOrders.flatMap((w) => w.operations.filter((o) => o.docGate === d.id && o.status !== 'Done').map((o) => ({ w, o })));
    add({ key: `dwg:${d.id}:${r.rev}`, trigger: 'drawing_sla', severity: ops.length ? 'High' : 'Medium', area: 'Engineering', projectId: d.projectId, ref: d.id, owner: 'Sameer Kulkarni', since: addDays(r.submitted, db.settings.slaDrawingDays),
      title: `${d.id} Rev ${r.rev} awaiting customer approval (${age} days)`, detail: `${d.title}. Approval SLA is ${db.settings.slaDrawingDays} days.${ops.length ? ` ${ops.map((x) => `${x.w.id} · ${x.o.name}`).join('; ')} cannot start without it.` : ''}`,
      impact: ops.length ? 'Fabrication operation blocked' : 'Downstream engineering waiting',
      actions: [{ label: 'Send approval reminder', ref: d.id }, ...ops.slice(0, 2).map((x) => ({ label: `Review blocked ${x.w.id}`, ref: x.w.id }))] });
  }

  for (const c of db.certs.filter((x) => x.status === 'Pending Verification')) {
    const age = diffDays(TODAY, c.received);
    if (age <= db.settings.slaCertDays) continue;
    add({ key: `cert:${c.id}`, trigger: 'cert_pending', severity: 'Medium', area: 'Quality', projectId: c.projectId, ref: c.id, owner: 'Anjali Rao', since: addDays(c.received, db.settings.slaCertDays),
      title: `Material certificate ${c.id} pending verification (${age} days)`, detail: `Heat ${c.heatNo}, lot ${c.batchId} is held in quarantine. Final hydrotest and dossier depend on it.`, impact: 'Quality checklist and quality release blocked',
      actions: [{ label: 'Verify certificate', ref: c.id }, { label: 'Open material lot', ref: c.batchId }] });
  }

  for (const m of materialRadar(db)) {
    if (m.status !== 'Shortage') continue;
    add({ key: `short:${m.id}`, trigger: 'material_shortage', severity: m.critical ? 'High' : 'Medium', area: 'Procurement', projectId: m.projectId, ref: m.id, owner: 'Neha Joshi', since: TODAY,
      title: `Uncovered demand: ${m.description}`, detail: `${m.uncovered} ${m.uom} not covered by stock or open purchase orders. Required by ${fmtDate(m.requiredBy)} for ${m.woIds.join(', ')}.`, impact: m.impact.length ? `Exposes ${m.impact[0].name}` : undefined,
      actions: [{ label: 'Raise purchase requisition', ref: m.id }, { label: 'Review work order', ref: m.woIds[0] }] });
  }

  for (const p of db.projects.filter((x) => !x.closed)) {
    const h = health(db, p);
    if (h.dispatchSlip) add({ key: `slip:${p.id}`, trigger: 'dispatch_slip', severity: h.dispatchSlip >= 3 ? 'High' : 'Medium', area: 'Project', projectId: p.id, ref: h.dispatch!.id, owner: p.pm, since: TODAY,
      title: `Planned dispatch needs review — forecast +${h.dispatchSlip} days`, detail: `Baseline ${fmtDate(p.plannedDispatch)}, forecast ${fmtDate(h.dispatch!.forecast)}. ${h.dispatch!.why}.`, impact: 'Billing milestone before dispatch may move',
      actions: [{ label: 'Open dependency view', ref: h.dispatch!.id }, { label: 'Open project', ref: p.id }] });
  }

  for (const q of db.quotes.filter((x) => x.status === 'Submitted')) {
    const left = diffDays(q.revisions[q.revisions.length - 1].validity, TODAY);
    if (left <= 10) add({ key: `quote:${q.id}`, trigger: 'quote_expiry', severity: 'Medium', area: 'Commercial', ref: q.id, owner: 'Priya Nair', since: TODAY, title: `Quotation ${q.id} ${left < 0 ? 'has expired' : `expires in ${left} days`}`, detail: `${q.title} for ${db.customers.find((c) => c.id === q.customerId)?.name}.`, actions: [{ label: 'Follow up or revise', ref: q.id }] });
  }
  for (const l of db.leads) if (['New', 'Contacted', 'Qualified'].includes(l.status) && l.nextDue < TODAY) {
    add({ key: `lead:${l.id}:${l.nextDue}`, trigger: 'lead_followup', severity: 'Low', area: 'Commercial', ref: l.id, owner: l.owner, since: l.nextDue, title: `Overdue follow-up: ${l.company}`, detail: `${l.nextAction} was due ${fmtDate(l.nextDue)}.`, actions: [{ label: 'Open lead', ref: l.id }] });
  }
  for (const e of db.enquiries.filter((x) => x.status === 'Clarification')) {
    const c = completeness(e);
    if (c.missing.length) add({ key: `enq:${e.id}`, trigger: 'enquiry_incomplete', severity: 'Low', area: 'Engineering', ref: e.id, owner: e.techOwner, since: e.created, title: `${e.id} incomplete — ${c.missing.length} mandatory inputs missing`, detail: `${c.score}% complete: ${c.missing.slice(0, 3).map((m) => m.label).join(', ')}${c.missing.length > 3 ? '…' : ''}`, actions: [{ label: 'Draft clarification', ref: e.id }] });
  }
  for (const n of db.ncrs) if (n.status !== 'Closed' && n.due < TODAY) {
    add({ key: `ncr:${n.id}`, trigger: 'ncr_overdue', severity: n.severity === 'Major' ? 'High' : 'Medium', area: 'Quality', projectId: n.projectId, ref: n.id, owner: n.owner, since: n.due, title: `Corrective action overdue: ${n.id}`, detail: `${n.title}. Due ${fmtDate(n.due)}.`, actions: [{ label: 'Update corrective action', ref: n.id }] });
  }
  for (const t of db.tickets) if (!['Resolved', 'Closed'].includes(t.status) && ['Critical', 'High'].includes(t.severity)) {
    add({ key: `sr:${t.id}`, trigger: 'ticket_escalate', severity: t.severity === 'Critical' || t.slaDue <= TODAY ? 'High' : 'Medium', area: 'Service', ref: t.id, owner: t.owner, since: t.created, title: `${t.severity} service ticket: ${t.title}`, detail: `${db.customers.find((c) => c.id === t.customerId)?.name}, equipment ${t.equipmentId}. Response SLA ${fmtDate(t.slaDue)}.`, actions: [{ label: 'Open ticket', ref: t.id }, { label: 'Open equipment passport', ref: t.equipmentId }] });
  }
  for (const q of db.equipment) {
    const left = diffDays(q.warrantyEnd, TODAY);
    if (left >= 0 && left <= 60) add({ key: `wty:${q.id}`, trigger: 'warranty_expiry', severity: 'Low', area: 'Service', ref: q.id, owner: 'Kavita Menon', since: TODAY, title: `Warranty ends in ${left} days — ${q.tag}`, detail: `${q.model} at ${q.site}.`, actions: [{ label: 'Open equipment', ref: q.id }] });
    for (const m of q.maintenance) if (diffDays(m.next, TODAY) <= 14) add({ key: `pm:${q.id}:${m.next}:${m.task}`, trigger: 'maintenance_due', severity: 'Low', area: 'Service', ref: q.id, owner: 'Kavita Menon', since: TODAY, title: `Maintenance due ${fmtDate(m.next)} — ${q.tag}`, detail: m.task, actions: [{ label: 'Plan visit', ref: q.id }] });
  }
  for (const a of db.amcs) { const left = diffDays(a.end, TODAY); if (left <= 45 && !a.renewalProposed) add({ key: `amc:${a.id}`, trigger: 'amc_renewal', severity: 'Medium', area: 'Service', ref: a.id, owner: 'Kavita Menon', since: TODAY, title: `AMC ${a.id} renewal due in ${left} days`, detail: `${db.customers.find((c) => c.id === a.customerId)?.name} · ${inr(a.value)} per year.`, actions: [{ label: 'Prepare renewal proposal', ref: a.id }] }); }
  for (const s of db.spares) if (s.stock < s.reorder) add({ key: `spare:${s.id}`, trigger: 'low_spare', severity: 'Low', area: 'Service', ref: s.id, owner: 'Mahesh Pawar', since: TODAY, title: `Spare below reorder level: ${s.name}`, detail: `${s.stock} in stock, reorder at ${s.reorder}.`, actions: [{ label: 'Open spare', ref: s.id }] });
  for (const b of db.billing) if (b.status === 'Invoiced' && b.due < TODAY) add({ key: `ar:${b.id}`, trigger: 'receivable', severity: 'Medium', area: 'Finance', projectId: b.projectId, ref: b.id, owner: 'Deepak Agarwal', since: b.due, title: `Receivable overdue ${inr(b.amount)}`, detail: `${b.milestone} on ${projName(b.projectId)?.id}, due ${fmtDate(b.due)}.`, actions: [{ label: 'Open project finance', ref: b.id }] });
  for (const p of db.projects.filter((x) => !x.closed)) { const f = finance(db, p); if (f.variancePct > db.settings.costVarianceThreshold) add({ key: `cost:${p.id}`, trigger: 'cost_variance', severity: 'Medium', area: 'Finance', projectId: p.id, ref: 'FIN-' + p.id, owner: 'Deepak Agarwal', since: TODAY, title: `Cost variance ${f.variancePct}% above ${db.settings.costVarianceThreshold}% threshold`, detail: f.drivers.map((d) => `${d.label} ${inr(d.amount)}`).join('; '), actions: [{ label: 'Review margin drivers', ref: 'FIN-' + p.id }] }); }

  const rank = { High: 0, Medium: 1, Low: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity] || (a.projectId === 'UA-DEMO-026' ? -1 : 1) - (b.projectId === 'UA-DEMO-026' ? -1 : 1));
}

export const activeExceptions = (db: DB) => exceptions(db).filter((e) => !db.alerts.find((a) => a.key === e.key)?.resolved);
