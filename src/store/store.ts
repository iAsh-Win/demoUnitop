import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DB, RoleKey, Task, TriggerKey, User, Notification } from '../data/types';
import { seed } from '../data/seed';
import { exceptions } from '../engine/analytics';
import { addDays, nowStamp, TODAY } from '../engine/core';

export const ROLE_NAMES: Record<RoleKey, string> = {
  exec: 'Executive management', sales: 'Sales', process: 'Process engineering', design: 'Design engineering', pm: 'Project management', procurement: 'Procurement',
  stores: 'Stores', production: 'Manufacturing', quality: 'Quality', dispatch: 'Dispatch & logistics', site: 'Site & commissioning', service: 'Service', finance: 'Finance',
  customer: 'Customer', supplier: 'Supplier', admin: 'System administrator',
};
const INTERNAL: RoleKey[] = ['exec', 'sales', 'process', 'design', 'pm', 'procurement', 'stores', 'production', 'quality', 'dispatch', 'site', 'service', 'finance', 'admin'];

export const PERMS: Record<string, { label: string; roles: RoleKey[] }> = {
  'alert.manage': { label: 'Manage alerts', roles: INTERNAL },
  'task.edit': { label: 'Create and complete tasks', roles: INTERNAL },
  'lead.edit': { label: 'Manage CRM and leads', roles: ['sales', 'exec'] },
  'enquiry.edit': { label: 'Edit technical enquiries', roles: ['sales', 'process', 'exec'] },
  'enquiry.verify': { label: 'Verify technical data', roles: ['process'] },
  'feasibility.decide': { label: 'Decide feasibility', roles: ['process'] },
  'quote.edit': { label: 'Prepare quotations', roles: ['sales'] },
  'quote.approve': { label: 'Approve quotations (within limit)', roles: ['sales', 'exec'] },
  'po.review': { label: 'Review customer PO clauses', roles: ['sales', 'finance', 'exec'] },
  'project.edit': { label: 'Manage projects and schedule', roles: ['pm', 'exec'] },
  'change.approve': { label: 'Approve change requests', roles: ['pm', 'exec'] },
  'doc.edit': { label: 'Revise and issue documents', roles: ['design', 'process'] },
  'doc.approve.internal': { label: 'Approve internal documents', roles: ['process', 'design'] },
  'doc.approve.customer': { label: 'Record customer approval', roles: ['customer', 'pm'] },
  'po.update': { label: 'Update supplier commitments', roles: ['procurement'] },
  'po.approve': { label: 'Approve requisitions and purchase orders', roles: ['exec'] },
  'req.create': { label: 'Raise requisitions and RFQs', roles: ['procurement', 'design', 'stores'] },
  'supplier.approve': { label: 'Qualify suppliers', roles: ['procurement', 'quality'] },
  'supplier.portal': { label: 'Act as supplier', roles: ['supplier', 'procurement'] },
  'stock.edit': { label: 'Post stock movements', roles: ['stores'] },
  'cert.verify': { label: 'Verify material certificates', roles: ['quality'] },
  'wo.execute': { label: 'Execute work orders', roles: ['production'] },
  'inspection.record': { label: 'Record inspections and NCRs', roles: ['quality'] },
  'ncr.action': { label: 'Update corrective actions', roles: ['quality', 'production'] },
  'quality.release': { label: 'Issue quality release', roles: ['quality'] },
  'dispatch.edit': { label: 'Prepare dispatch', roles: ['dispatch'] },
  'dispatch.authorize': { label: 'Authorise dispatch release', roles: ['pm', 'exec'] },
  'site.edit': { label: 'Run installation and commissioning', roles: ['site'] },
  'site.accept': { label: 'Record customer acceptance', roles: ['site', 'customer'] },
  'ticket.edit': { label: 'Manage service tickets', roles: ['service'] },
  'ticket.raise': { label: 'Raise service tickets', roles: ['service', 'customer', 'sales'] },
  'spare.edit': { label: 'Manage spare parts', roles: ['service', 'stores'] },
  'telemetry.ack': { label: 'Acknowledge plant alarms', roles: ['service', 'site', 'process'] },
  'finance.view': { label: 'View commercial and cost data', roles: ['exec', 'finance', 'pm', 'sales', 'admin'] },
  'finance.edit': { label: 'Update billing and costs', roles: ['finance'] },
  'bank.view': { label: 'View supplier banking details', roles: ['finance', 'exec'] },
  'rule.edit': { label: 'Configure automation', roles: ['admin', 'exec'] },
  'user.manage': { label: 'Manage users', roles: ['admin'] },
  'master.edit': { label: 'Edit master data and settings', roles: ['admin'] },
};

export interface Toast { id: number; text: string; tone: 'success' | 'error' | 'info'; link?: string }
export interface Confirm { title: string; body: string; confirm?: string; danger?: boolean; ask?: string; onConfirm: (input: string) => void }

interface UIState {
  db: DB; userId: string; loggedIn: boolean; theme: 'light' | 'dark'; collapsed: boolean; tour: number | null; presenterAssist: boolean;
  toasts: Toast[]; confirm: Confirm | null;
}

const initialState = (): UIState => ({ db: freshDb(), userId: 'USR-01', loggedIn: false, theme: 'light', collapsed: false, tour: null, presenterAssist: true, toasts: [], confirm: null });

export const useStore = create<UIState>()(
  persist(
    initialState,
    {
      name: 'unitop-pi-demo', version: 3,
      partialize: (s) => ({ db: s.db, userId: s.userId, loggedIn: s.loggedIn, theme: s.theme, collapsed: s.collapsed, tour: s.tour, presenterAssist: s.presenterAssist }) as UIState,
      migrate: () => initialState(),
    },
  ),
);

export const useDb = () => useStore((s) => s.db);
export const currentUser = (): User => { const s = useStore.getState(); return s.db.users.find((u) => u.id === s.userId) ?? s.db.users[0]; };
export const useUser = () => { const id = useStore((s) => s.userId); const db = useDb(); return db.users.find((u) => u.id === id) ?? db.users[0]; };
export const can = (perm: string, user: User = currentUser()) => !!PERMS[perm]?.roles.includes(user.role) && user.active;

let tid = 1;
export function toast(text: string, tone: Toast['tone'] = 'success', link?: string) {
  const id = tid++;
  useStore.setState((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone, link }] }));
  setTimeout(() => useStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), tone === 'error' ? 6500 : 4200);
}
export const askConfirm = (confirm: Confirm) => useStore.setState({ confirm });
export function switchUser(userId: string) {
  useStore.setState({ userId });
  const u = useStore.getState().db.users.find((x) => x.id === userId)!;
  toast(`Now acting as ${u.name} · ${ROLE_NAMES[u.role]}`, 'info');
}

// ---------- Transaction context: every change is audited and then evaluated by the automation rules ----------
export interface Ctx {
  user: string; at: string;
  id: (prefix: string) => string;
  log: (action: string, record: string, related?: string[], before?: string, after?: string) => void;
  notify: (title: string, body: string, link: string, severity?: Notification['severity']) => void;
  task: (t: Partial<Task> & { title: string; owner: string }) => Task;
  event: (trigger: TriggerKey, records: string[], detail: string) => boolean;
}

function context(db: DB, user: string): Ctx {
  const at = nowStamp();
  const ctx: Ctx = {
    user, at,
    id: (prefix) => `${prefix}-${++db.seq}`,
    log: (action, record, related = [], before, after) => db.audit.push({ id: `AUD-${++db.seq}`, at, user, action, record, related, before, after }),
    notify: (title, body, link, severity = 'Info') => db.notifications.unshift({ id: `NTF-${++db.seq}`, at, title, body, link, severity, read: false }),
    task: (t) => {
      const task: Task = { id: `TSK-${++db.seq}`, due: addDays(TODAY, 2), status: 'Open', priority: 'Medium', source: 'Manual', created: TODAY, ...t };
      db.tasks.unshift(task); return task;
    },
    event: (trigger, records, detail) => {
      const rules = db.rules.filter((r) => r.trigger === trigger);
      for (const r of rules) db.ruleLog.unshift({ id: `LOG-${++db.seq}`, at, ruleId: r.id, records, result: r.enabled ? 'Success' : 'Skipped', detail: r.enabled ? detail : 'Rule is disabled' });
      return rules.some((r) => r.enabled);
    },
  };
  return ctx;
}

/** Evaluates condition rules against current records and maintains the exception history. */
export function runRules(db: DB, ctx: Ctx, quiet = false) {
  const live = exceptions(db);
  const keys = new Set(live.map((e) => e.key));
  for (const e of live) {
    const snapshot = { title: e.title, severity: e.severity, projectId: e.projectId, ref: e.ref };
    const meta = db.alerts.find((a) => a.key === e.key);
    if (!meta) db.alerts.push({ key: e.key, snapshot });
    else { meta.snapshot = snapshot; if (meta.resolved?.by === 'System') delete meta.resolved; }
  }
  for (const m of db.alerts) if (!keys.has(m.key) && !m.resolved) {
    m.resolved = { by: 'System', at: ctx.at, note: 'Condition cleared in source records — resolved automatically' };
    if (!quiet) ctx.notify('Exception cleared', m.snapshot?.title ?? m.key, '/alerts?tab=History', 'Info');
  }
  let created = 0;
  for (const rule of db.rules.filter((r) => r.enabled)) {
    for (const e of live.filter((x) => x.trigger === rule.trigger && !rule.fired.includes(x.key))) {
      rule.fired.push(e.key);
      if (db.alerts.find((a) => a.key === e.key)?.resolved) continue;
      const exists = db.tasks.some((t) => t.status === 'Open' && t.link === e.ref);
      if (!exists) ctx.task({ title: `${e.actions[0]?.label ?? 'Review'}: ${e.title}`, owner: rule.owner, projectId: e.projectId, link: e.ref, priority: e.severity, source: 'Automation', note: `Created by ${rule.id} · escalates after ${rule.escalationDays} day(s)`, due: addDays(TODAY, Math.min(rule.escalationDays, 5)) });
      ctx.notify(e.title, `${rule.name}: ${exists ? 'owner notified' : 'task assigned to'} ${rule.owner}`, '/alerts?open=' + encodeURIComponent(e.key), e.severity);
      db.ruleLog.unshift({ id: `LOG-${++db.seq}`, at: ctx.at, ruleId: rule.id, records: [e.ref, e.projectId ?? ''].filter(Boolean), result: 'Success', detail: e.title });
      created++;
    }
  }
  return created;
}

function freshDb(): DB {
  const db = seed();
  const ctx = context(db, 'Automation engine');
  runRules(db, ctx, true);
  db.notifications.forEach((n, i) => { n.at = '2026-11-30 08:00'; n.read = i > 5; });
  db.ruleLog.forEach((l) => (l.at = '2026-11-30 08:00'));
  return db;
}

export const resetDemo = () => { useStore.setState({ db: freshDb(), tour: null }); toast('Demo data restored to its starting scenario'); };

class Refused extends Error {}
/** Throw inside a transaction to reject it with a message; nothing is saved. */
export const refuse = (msg: string): never => { throw new Refused(msg); };

export function tx<T>(perm: string | null, fn: (db: DB, ctx: Ctx) => T, success?: string): T | undefined {
  const user = currentUser();
  if (perm && !can(perm, user)) {
    toast(`Not authorised: "${PERMS[perm].label}" requires ${PERMS[perm].roles.map((r) => ROLE_NAMES[r]).join(' or ')}.`, 'error');
    return undefined;
  }
  const db = structuredClone(useStore.getState().db);
  const ctx = context(db, user.name);
  try {
    const result = fn(db, ctx);
    runRules(db, ctx);
    db.notifications = db.notifications.slice(0, 80);
    db.ruleLog = db.ruleLog.slice(0, 200);
    useStore.setState({ db });
    if (success) toast(success);
    return result ?? (true as T);
  } catch (e) {
    if (e instanceof Refused) { toast(e.message, 'error'); return undefined; }
    console.error(e); toast('Something went wrong while saving. No changes were made.', 'error'); return undefined;
  }
}
