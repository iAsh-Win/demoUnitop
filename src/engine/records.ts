// One ID, one authoritative record: resolves any ID to its screen, label and status.
import type { DB } from '../data/types';
import { latestRev, schedule } from './schedule';
import { health } from './schedule';

export interface RecordInfo { id: string; type: string; label: string; to: string; status?: string; customerId?: string; supplierId?: string }

export function allRecords(db: DB): RecordInfo[] {
  const cn = (id: string) => db.customers.find((c) => c.id === id)?.name ?? id;
  const r: RecordInfo[] = [];
  const add = (x: RecordInfo) => r.push(x);
  db.customers.forEach((c) => add({ id: c.id, type: 'Customer', label: c.name, to: `/crm/${c.id}`, customerId: c.id }));
  db.leads.forEach((l) => add({ id: l.id, type: 'Lead', label: `${l.company} — ${l.application}`, to: `/crm?tab=Leads&open=${l.id}`, status: l.status }));
  db.enquiries.forEach((e) => add({ id: e.id, type: 'Enquiry', label: `${cn(e.customerId)} — ${e.application}`, to: `/enquiries/${e.id}`, status: e.status }));
  db.reviews.forEach((e) => add({ id: e.id, type: 'Feasibility', label: `Feasibility review for ${e.enquiryId}`, to: `/enquiries/${e.enquiryId}?tab=Feasibility`, status: e.status }));
  db.quotes.forEach((q) => add({ id: q.id, type: 'Quotation', label: `${cn(q.customerId)} — ${q.title}`, to: `/proposals/${q.id}`, status: q.status }));
  db.projects.forEach((p) => {
    add({ id: p.id, type: 'Project', label: `${cn(p.customerId)} — ${p.name}`, to: `/projects/${p.id}`, status: health(db, p).status, customerId: p.customerId });
    add({ id: 'FIN-' + p.id, type: 'Project finance', label: `${p.id} margin`, to: `/projects/${p.id}?tab=Finance` });
    schedule(db, p.id).forEach((n) => add({ id: n.id, type: 'Milestone', label: n.name, to: `/projects/${p.id}?tab=Milestones&node=${n.id}`, status: n.status }));
  });
  db.tasks.forEach((t) => add({ id: t.id, type: 'Task', label: t.title, to: `/projects?tab=Tasks&open=${t.id}`, status: t.status }));
  db.risks.forEach((t) => add({ id: t.id, type: 'Risk', label: t.title, to: `/projects/${t.projectId}?tab=Risks`, status: t.status }));
  db.changes.forEach((t) => add({ id: t.id, type: 'Change request', label: t.title, to: `/projects/${t.projectId}?tab=Risks`, status: t.status }));
  db.docs.forEach((d) => add({ id: d.id, type: 'Document', label: d.title, to: `/documents/${d.id}`, status: latestRev(d).status }));
  db.transmittals.forEach((t) => add({ id: t.id, type: 'Transmittal', label: `Transmittal to ${t.to}`, to: `/documents?tab=Transmittals` }));
  db.bom.forEach((b) => add({ id: b.id, type: 'BOM item', label: b.description, to: `/projects/${b.projectId}?tab=Material&item=${b.id}` }));
  db.suppliers.forEach((s) => add({ id: s.id, type: 'Supplier', label: s.name, to: `/procurement/supplier/${s.id}`, status: s.status, supplierId: s.id }));
  db.requisitions.forEach((s) => add({ id: s.id, type: 'Requisition', label: `Requisition for ${s.projectId}`, to: `/procurement?tab=Requisitions`, status: s.status }));
  db.rfqs.forEach((s) => add({ id: s.id, type: 'RFQ', label: s.title, to: `/procurement/rfq/${s.id}`, status: s.status }));
  db.pos.forEach((p) => add({ id: p.id, type: 'Purchase order', label: p.lines[0].description, to: `/procurement/po/${p.id}`, status: p.status, supplierId: p.supplierId }));
  db.receipts.forEach((g) => add({ id: g.id, type: 'Goods receipt', label: `Receipt against ${g.poId}`, to: `/inventory?tab=Receipts&open=${g.id}` }));
  db.batches.forEach((b) => add({ id: b.id, type: 'Material lot', label: `${b.item} · heat ${b.heatNo}`, to: `/inventory?tab=Lots+%26+heat+numbers&open=${b.id}`, status: b.status }));
  db.certs.forEach((c) => add({ id: c.id, type: 'Certificate', label: `${c.type} · heat ${c.heatNo}`, to: `/quality?tab=Certificates&open=${c.id}`, status: c.status }));
  db.stock.forEach((s) => add({ id: s.id, type: 'Stock item', label: s.description, to: `/inventory?tab=Stock&open=${s.id}` }));
  db.workOrders.forEach((w) => add({ id: w.id, type: 'Work order', label: `${w.equipment} (${w.tag})`, to: `/manufacturing/${w.id}`, status: w.status }));
  db.inspections.forEach((i) => add({ id: i.id, type: 'Inspection', label: i.title, to: `/quality?tab=Inspections&open=${i.id}`, status: i.status }));
  db.ncrs.forEach((i) => add({ id: i.id, type: 'NCR', label: i.title, to: `/quality?tab=NCRs&open=${i.id}`, status: i.status }));
  db.calibrations.forEach((i) => add({ id: i.id, type: 'Calibration', label: i.instrument, to: `/quality?tab=Calibration` }));
  db.shipments.forEach((s) => add({ id: s.id, type: 'Shipment', label: `Dispatch for ${s.projectId}`, to: `/dispatch/${s.id}`, status: s.status }));
  db.commissionings.forEach((s) => add({ id: s.id, type: 'Commissioning', label: `Site execution for ${s.projectId}`, to: `/commissioning/${s.id}`, status: s.status }));
  db.equipment.forEach((e) => add({ id: e.id, type: 'Equipment', label: `${e.tag} · ${e.model}`, to: `/equipment/${e.id}`, status: e.serial, customerId: e.customerId }));
  db.tickets.forEach((t) => add({ id: t.id, type: 'Service ticket', label: t.title, to: `/service/${t.id}`, status: t.status, customerId: t.customerId }));
  db.amcs.forEach((a) => add({ id: a.id, type: 'AMC', label: `AMC — ${cn(a.customerId)}`, to: `/service?tab=AMC+contracts&open=${a.id}` }));
  db.spares.forEach((s) => add({ id: s.id, type: 'Spare part', label: `${s.partNo} ${s.name}`, to: `/spares?open=${s.id}` }));
  db.spareOrders.forEach((s) => add({ id: s.id, type: 'Spare order', label: `Spare order — ${cn(s.customerId)}`, to: `/spares?tab=Customer+orders`, status: s.status }));
  db.billing.forEach((b) => add({ id: b.id, type: 'Billing milestone', label: `${b.projectId} — ${b.milestone}`, to: `/projects/${b.projectId}?tab=Finance`, status: b.status }));
  db.procedures.forEach((s) => add({ id: s.id, type: 'Procedure', label: s.title, to: `/knowledge?open=${s.id}` }));
  return r;
}

let cache: { db: DB; map: Map<string, RecordInfo>; list: RecordInfo[] } | null = null;
export function index(db: DB) {
  if (cache?.db !== db) { const list = allRecords(db); cache = { db, list, map: new Map(list.map((x) => [x.id, x])) }; }
  return cache;
}
export const info = (db: DB, id: string) => index(db).map.get(id);
export function search(db: DB, q: string, limit = 12) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return index(db).list.filter((r) => { const h = `${r.id} ${r.type} ${r.label} ${r.status ?? ''}`.toLowerCase(); return terms.every((t) => h.includes(t)); }).slice(0, limit);
}
