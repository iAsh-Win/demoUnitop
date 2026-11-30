// Dependency Impact Engine: forecast dates are derived from linked records and configured task relationships.
import type { Activity, DB, DocRevision, Doc, PurchaseOrder, Project } from '../data/types';
import { TODAY, addDays, diffDays, maxDate } from './core';

export const latestRev = (d: Doc): DocRevision => d.revisions[d.revisions.length - 1];
export const isApproved = (d?: Doc) => !!d && latestRev(d).status.startsWith('Approved');

export const poOpenQty = (p: PurchaseOrder) => p.lines.reduce((s, l) => s + l.qty - l.received, 0);
/** Revised date if recorded; otherwise the promise, or an indicative four-day estimate once it is missed. */
export const poEta = (p: PurchaseOrder) => p.revised ?? (p.promised >= TODAY ? p.promised : addDays(TODAY, 4));
export const poLateDays = (p: PurchaseOrder) => (poOpenQty(p) > 0 && p.promised < TODAY ? diffDays(TODAY, p.promised) : 0);

export function doneDate(db: DB, a: Activity): string | undefined {
  if (a.done) return a.done;
  switch (a.kind) {
    case 'drawing': { const d = db.docs.find((x) => x.id === a.ref); return isApproved(d) ? latestRev(d!).approvedAt : undefined; }
    case 'cert': { const c = db.certs.find((x) => x.id === a.ref); return c?.status === 'Verified' ? c.verifiedAt?.slice(0, 10) : undefined; }
    case 'po': { const p = db.pos.find((x) => x.id === a.ref); return p && poOpenQty(p) === 0 ? db.receipts.filter((r) => r.poId === p.id).map((r) => r.date).pop() ?? TODAY : undefined; }
    case 'workorder': { const w = db.workOrders.find((x) => x.id === a.ref); return w?.status === 'Complete' ? w.actualEnd : undefined; }
    case 'inspection': { const i = db.inspections.find((x) => x.id === a.ref); return i?.status === 'Passed' ? i.signedAt?.slice(0, 10) : undefined; }
    case 'release': return db.projects.find((p) => p.id === a.projectId)?.qualityRelease?.date.slice(0, 10);
    case 'dispatch': return db.shipments.find((s) => s.projectId === a.projectId)?.dispatched;
    case 'install': { const c = db.commissionings.find((x) => x.projectId === a.projectId); return c && c.install.length && c.install.every((i) => i.done) ? TODAY : undefined; }
    case 'commission': return db.commissionings.find((x) => x.projectId === a.projectId)?.acceptance?.date.slice(0, 10);
    default: return undefined;
  }
}

export type NodeStatus = 'Done' | 'Overdue' | 'At Risk' | 'Blocked' | 'In Progress' | 'Planned';
export interface Node extends Activity { forecast: string; doneOn?: string; status: NodeStatus; slip: number; waitingOn: string[]; why: string }

export function schedule(db: DB, projectId: string): Node[] {
  const acts = db.activities.filter((a) => a.projectId === projectId);
  const memo = new Map<string, Node>();
  const visit = (a: Activity): Node => {
    const hit = memo.get(a.id);
    if (hit) return hit;
    const preds = a.deps.map((d) => acts.find((x) => x.id === d)).filter(Boolean).map((x) => visit(x!));
    const doneOn = doneDate(db, a);
    const waitingOn = preds.filter((p) => !p.doneOn).map((p) => p.id);
    const predEnd = maxDate(...preds.map((p) => p.doneOn ?? p.forecast));
    let forecast = doneOn ?? a.end;
    let why = '';
    if (!doneOn) {
      if (a.kind === 'drawing') {
        const r = db.docs.find((x) => x.id === a.ref);
        const expected = r ? latestRev(r).expected ?? addDays(TODAY, 3) : a.end;
        forecast = maxDate(a.end, expected, addDays(TODAY, 1), predEnd);
        why = r ? `Rev ${latestRev(r).rev} is "${latestRev(r).status}"` : '';
      } else if (a.kind === 'po') {
        const p = db.pos.find((x) => x.id === a.ref);
        forecast = maxDate(a.end, p ? poEta(p) : a.end, predEnd);
        why = p ? (poLateDays(p) ? `${p.id} is ${poLateDays(p)} days past supplier commitment` : `${p.id} expected ${poEta(p)}`) : '';
      } else if (a.kind === 'cert') {
        forecast = maxDate(a.end, addDays(TODAY, 1), predEnd);
        why = `${a.ref} awaiting verification`;
      } else {
        let remaining = a.days;
        // Future work starts no earlier than its planned start.

        if (a.kind === 'workorder') {
          const w = db.workOrders.find((x) => x.id === a.ref);
          if (w?.operations.length) remaining = Math.max(1, Math.ceil((a.days * w.operations.filter((o) => o.status !== 'Done').length) / w.operations.length));
        }
        forecast = maxDate(a.end, addDays(maxDate(TODAY, predEnd), remaining));
        const driver = preds.filter((p) => !p.doneOn).sort((x, y) => y.forecast.localeCompare(x.forecast))[0];
        why = forecast > a.end && driver ? `Driven by "${driver.name}" (forecast ${driver.forecast})` : forecast > a.end ? 'Remaining work exceeds baseline' : '';
      }
    }
    const slip = Math.max(0, diffDays(forecast, a.end));
    const status: NodeStatus = doneOn ? 'Done'
      : slip > 0 ? (a.end < TODAY ? 'Overdue' : 'At Risk')
      : a.start <= TODAY ? (waitingOn.length ? 'Blocked' : 'In Progress') : 'Planned';
    const node: Node = { ...a, forecast, doneOn, status, slip, waitingOn, why };
    memo.set(a.id, node);
    return node;
  };
  return acts.map(visit);
}

export function downstream(nodes: Node[], id: string): Node[] {
  const out = new Set<string>();
  const walk = (x: string) => nodes.filter((n) => n.deps.includes(x)).forEach((n) => { if (!out.has(n.id)) { out.add(n.id); walk(n.id); } });
  walk(id);
  return nodes.filter((n) => out.has(n.id));
}

export function progress(db: DB, p: Project) {
  const nodes = schedule(db, p.id);
  const ops = db.workOrders.filter((w) => w.projectId === p.id).flatMap((w) => w.operations);
  const opsPct = ops.length ? (ops.filter((o) => o.status === 'Done').length / ops.length) * 100 : 0;
  const packages = p.packages.map((k) => {
    let actual = k.opsDriven ? (p.closed || p.stage === 'Commissioning' ? 100 : opsPct) : k.base + k.gates.reduce((s, g) => s + (nodes.find((n) => n.id === g.activity)?.doneOn ? g.bonus : 0), 0);
    const done = (kind: string) => nodes.some((n) => n.kind === kind && n.doneOn);
    if (k.name === 'Quality & dispatch') actual = done('dispatch') ? 100 : done('release') ? Math.max(actual, 80) : actual;
    if (k.name === 'Site & commissioning') actual = done('commission') ? 100 : done('install') ? Math.max(actual, 60) : actual;
    return { ...k, actual: Math.min(100, Math.round(actual)) };
  });
  return {
    packages,
    planned: Math.round(packages.reduce((s, k) => s + (k.planned * k.weight) / 100, 0)),
    actual: Math.round(packages.reduce((s, k) => s + (k.actual * k.weight) / 100, 0)),
  };
}

export type Health = 'On Track' | 'At Risk' | 'Delayed' | 'Completed';
export function health(db: DB, p: Project) {
  const nodes = schedule(db, p.id);
  const dispatch = nodes.find((n) => n.kind === 'dispatch');
  const finalNode = nodes.find((n) => n.kind === 'commission') ?? nodes[nodes.length - 1];
  const dispatchSlip = dispatch && !dispatch.doneOn ? Math.max(0, diffDays(dispatch.forecast, p.plannedDispatch)) : 0;
  const finalSlip = finalNode && !finalNode.doneOn ? Math.max(0, diffDays(finalNode.forecast, p.plannedCommissioning)) : 0;
  const overdue = nodes.filter((n) => n.status === 'Overdue');
  const status: Health = p.closed ? 'Completed' : Math.max(dispatchSlip, finalSlip) > 14 ? 'Delayed' : dispatchSlip > 0 || finalSlip > 0 || overdue.length ? 'At Risk' : 'On Track';
  const risk = status === 'Delayed' || (status === 'At Risk' && p.value > 2e7) ? 'High' : status === 'At Risk' ? 'Medium' : 'Low';
  return { status, risk, nodes, dispatch, dispatchSlip, finalSlip, overdue, ...progress(db, p) };
}
