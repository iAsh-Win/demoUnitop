import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Lock, X, Inbox, Loader2, Sparkles, Clock3 } from 'lucide-react';
import { useDb, useStore, useUser, can, PERMS, ROLE_NAMES, switchUser } from '../store/store';
import { info } from '../engine/records';
import { fmtStamp } from '../engine/core';

const TONES: [RegExp, string][] = [
  [/^(done|complete|completed|approved|approved for manufacture|verified|passed|released|received|on track|paid|accepted|won|converted|delivered|closed|resolved|active|success|covered|match|ready|dispatched|answered|awarded|accept|feasibility approved)$/i, 'good'],
  [/^(overdue|delayed|failed|rejected|lost|critical|high|blocked|shortage|not feasible|missing|short|on hold|major)$/i, 'bad'],
  [/^(at risk|pending|pending verification|pending approval|submitted to customer|in approval|clarification|medium|quarantine|quarantine hold|late supply|awaiting approval|conditional|rework|partially received|invoiced|impact assessment|internal review|visit scheduled|action in progress|reinspection|negotiate|minor|skipped)$/i, 'warn'],
  [/^(in progress|submitted|acknowledged|issued|technical review|in review|proposal|qualified|assigned|open|ordered|comparing|in transit|installation|commissioning|mobilised|ready for review|on order|confirmed|quoted|new|contacted|sent)$/i, 'info'],
];
export const tone = (s: string) => TONES.find(([r]) => r.test(s))?.[1] ?? 'mute';
export const Badge = ({ children, t }: { children: ReactNode; t?: string }) => <span className={`badge ${t ?? tone(String(children))}`}><i />{children}</span>;

/** Linked record ID. Every ID in the platform opens its authoritative record. */
export function Ref({ id, label, plain }: { id?: string; label?: ReactNode; plain?: boolean }) {
  const db = useDb();
  if (!id) return <span className="muted">—</span>;
  const r = info(db, id);
  if (!r) return <span className="mono">{label ?? id}</span>;
  return <Link className={plain ? 'ref-plain' : 'ref'} to={r.to} title={`${r.type}: ${r.label}`} onClick={(e) => e.stopPropagation()}>{label ?? id}</Link>;
}
export const useOpen = () => { const db = useDb(); const nav = useNavigate(); return (id: string) => { const r = info(db, id); if (r) nav(r.to); }; };

export function Page({ title, sub, crumbs, actions, children }: { title: ReactNode; sub?: ReactNode; crumbs?: [string, string?][]; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="page">
      {crumbs && <nav className="crumbs" aria-label="Breadcrumb">{crumbs.map(([l, to], i) => <span key={l}>{i > 0 && <ChevronRight size={13} />}{to ? <Link to={to}>{l}</Link> : <b>{l}</b>}</span>)}</nav>}
      <header className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="actions">{actions}</div></header>
      {children}
    </div>
  );
}
export const Card = ({ title, action, children, flush, className = '', sub }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) => (
  <section className={`card ${className}`}>
    {title && <header className="card-head"><div><h3>{title}</h3>{sub && <small>{sub}</small>}</div><div className="actions">{action}</div></header>}
    <div className={flush ? 'card-flush' : 'card-body'}>{children}</div>
  </section>
);
export function Stat({ label, value, note, to, t, onClick }: { label: string; value: ReactNode; note?: ReactNode; to?: string; t?: 'good' | 'warn' | 'bad'; onClick?: () => void }) {
  const inner = (<><span className="stat-label">{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</>);
  return to ? <Link className={`stat ${t ?? ''}`} to={to}>{inner}</Link> : <div className={`stat ${t ?? ''} ${onClick ? 'click' : ''}`} onClick={onClick}>{inner}</div>;
}
export const Empty = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => <div className="empty"><Inbox size={26} /><b>{title}</b>{hint && <span>{hint}</span>}{action}</div>;
export const Spinner = ({ label }: { label?: string }) => <span className="spin"><Loader2 size={15} className="rot" />{label}</span>;
export const Progress = ({ value, planned, label }: { value: number; planned?: number; label?: boolean }) => (
  <div className="progress-wrap"><div className="progress" title={`Actual ${value}%${planned !== undefined ? ` · planned ${planned}%` : ''}`}><i style={{ width: `${value}%` }} />{planned !== undefined && <em style={{ left: `${planned}%` }} />}</div>{label && <span>{value}%</span>}</div>
);
export const KV = ({ items, cols = 2 }: { items: [string, ReactNode][]; cols?: number }) => <dl className="kv" style={{ ['--cols' as string]: cols }}>{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v === '' || v === undefined || v === null ? '—' : v}</dd></div>)}</dl>;

export function Btn({ children, onClick, perm, kind = 'default', size, disabled, title, icon, type = 'button' }: { children?: ReactNode; onClick?: () => void; perm?: string; kind?: 'primary' | 'default' | 'ghost' | 'danger' | 'good'; size?: 'sm'; disabled?: boolean; title?: string; icon?: ReactNode; type?: 'button' | 'submit' }) {
  const user = useUser(); const db = useDb(); const assist = useStore((s) => s.presenterAssist);
  const [ask, setAsk] = useState(false);
  const locked = perm ? !can(perm, user) : false;
  const candidates = locked ? db.users.filter((u) => u.active && PERMS[perm!].roles.includes(u.role)) : [];
  return (<>
    <button type={type} className={`btn ${kind} ${size ?? ''} ${locked ? 'locked' : ''}`} disabled={disabled} aria-label={!children ? title : undefined}
      title={locked ? `Requires: ${PERMS[perm!].roles.map((r) => ROLE_NAMES[r]).join(', ')}` : title}
      onClick={type === 'submit' ? undefined : (e) => { e.stopPropagation(); if (locked) setAsk(true); else onClick?.(); }}>{locked ? <Lock size={13} /> : icon}{children}</button>
    {ask && <Modal title="Authorisation required" onClose={() => setAsk(false)}>
      <p><b>{PERMS[perm!].label}</b> is restricted. You are signed in as {user.name} ({ROLE_NAMES[user.role]}), who does not hold this authority. Nothing has been changed.</p>
      {assist ? <><p className="muted">Demo presenter assist — switch to an authorised persona, then perform the action:</p>
        <div className="persona-list">{candidates.map((u) => <button key={u.id} className="persona" onClick={() => { switchUser(u.id); setAsk(false); }}><span className="avatar">{u.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span><span><b>{u.name}</b><small>{u.title}</small></span></button>)}</div></>
        : <p className="muted">Ask {candidates.map((u) => u.name).join(' or ')} to complete this step.</p>}
    </Modal>}
  </>);
}

export function Modal({ title, onClose, children, wide, footer }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onClick={(e) => e.stopPropagation()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
        <div className="modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>, document.body);
}
export function Drawer({ title, sub, onClose, children }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.modal') && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="overlay side" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog"><header><div><h2>{title}</h2>{sub && <small>{sub}</small>}</div><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></header><div className="drawer-body">{children}</div></aside>
    </div>
  );
}
/** `?open=ID` drives record drawers so that links and notifications land on the exact record. */
export function useDrawer() {
  const [p, setP] = useSearchParams();
  const set = (id?: string) => setP((q) => { const n = new URLSearchParams(q); if (id) n.set('open', id); else n.delete('open'); return n; }, { replace: true });
  return [p.get('open') ?? undefined, set] as const;
}

export function Tabs({ tabs, children, counts }: { tabs: string[]; children: (tab: string) => ReactNode; counts?: Record<string, number> }) {
  const [p, setP] = useSearchParams();
  const cur = tabs.includes(p.get('tab') ?? '') ? p.get('tab')! : tabs[0];
  return (<>
    <div className="tabs" role="tablist">{tabs.map((t) => <button key={t} role="tab" aria-selected={t === cur} className={t === cur ? 'on' : ''} onClick={() => setP({ tab: t }, { replace: true })}>{t}{counts?.[t] !== undefined && <span>{counts[t]}</span>}</button>)}</div>
    <div key={cur} className="tab-body">{children(cur)}</div>
  </>);
}

export interface FieldDef { name: string; label: string; type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox' | 'email' | 'tel'; options?: (string | [string, string])[]; required?: boolean; value?: string; hint?: string; full?: boolean; min?: number; pattern?: [RegExp, string]; placeholder?: string }
export function validate(fields: FieldDef[], v: Record<string, string>) {
  const e: Record<string, string> = {};
  for (const f of fields) {
    const x = (v[f.name] ?? '').trim();
    if (f.required && !x) e[f.name] = f.type === 'checkbox' ? 'Please confirm' : 'Required';
    else if (x && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) e[f.name] = 'Enter a valid email address';
    else if (x && f.type === 'tel' && !/^\+?[\d\s\-]{8,16}$/.test(x)) e[f.name] = 'Enter a valid phone number';
    else if (x && f.type === 'number' && (Number.isNaN(+x) || +x < (f.min ?? 0))) e[f.name] = `Enter a number ≥ ${f.min ?? 0}`;
    else if (x && f.pattern && !f.pattern[0].test(x)) e[f.name] = f.pattern[1];
  }
  return e;
}
export function Input({ f, value, onChange, error }: { f: FieldDef; value: string; onChange: (v: string) => void; error?: string }) {
  const props = { id: 'f-' + f.name, name: f.name, value, placeholder: f.placeholder, 'aria-invalid': !!error, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <label className={`field ${f.full || f.type === 'textarea' || f.type === 'checkbox' ? 'full' : ''} ${error ? 'err' : ''}`}>
      {f.type !== 'checkbox' && <span>{f.label}{f.required && <em>*</em>}</span>}
      {f.type === 'select' ? <select {...props}><option value="">Select…</option>{f.options?.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}</select>
        : f.type === 'textarea' ? <textarea rows={3} {...props} />
          : f.type === 'checkbox' ? <span className="check"><input type="checkbox" name={f.name} checked={value === 'yes'} onChange={(e) => onChange(e.target.checked ? 'yes' : '')} />{f.label}{f.required && <em>*</em>}</span>
            : <input {...props} type={f.type === 'number' ? 'text' : f.type ?? 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} />}
      {error ? <small className="error">{error}</small> : f.hint && <small>{f.hint}</small>}
    </label>
  );
}
export function FormModal({ title, fields, submit, onSubmit, onClose, intro, wide }: { title: string; fields: FieldDef[]; submit?: string; onSubmit: (v: Record<string, string>) => unknown; onClose: () => void; intro?: ReactNode; wide?: boolean }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ''])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const go = (ev: React.FormEvent) => {
    ev.preventDefault(); const e = validate(fields, v); setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    setTimeout(() => { const r = onSubmit(v); setBusy(false); if (r !== undefined && r !== false) onClose(); }, 280);
  };
  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      {intro}
      <form onSubmit={go} noValidate>
        <div className="form-grid">{fields.map((f) => <Input key={f.name} f={f} value={v[f.name] ?? ''} error={errors[f.name]} onChange={(x) => setV((s) => ({ ...s, [f.name]: x }))} />)}</div>
        <div className="form-foot"><Btn kind="ghost" onClick={onClose}>Cancel</Btn><Btn kind="primary" type="submit" disabled={busy}>{busy ? <Spinner label="Saving" /> : submit ?? 'Save'}</Btn></div>
      </form>
    </Modal>
  );
}
/** Button that opens a validated form; permission is checked before the form opens. */
export function FormBtn({ label, perm, kind, size, icon, ...form }: { label: ReactNode; perm?: string; kind?: 'primary' | 'default' | 'ghost' | 'danger' | 'good'; size?: 'sm'; icon?: ReactNode } & Omit<Parameters<typeof FormModal>[0], 'onClose'>) {
  const [open, setOpen] = useState(false);
  return (<><Btn perm={perm} kind={kind} size={size} icon={icon} onClick={() => setOpen(true)}>{label}</Btn>{open && <FormModal {...form} onClose={() => setOpen(false)} />}</>);
}

export function Activity({ ids, limit = 12 }: { ids: string[]; limit?: number }) {
  const db = useDb();
  const items = useMemo(() => db.audit.filter((a) => ids.includes(a.record) || a.related.some((r) => r && ids.includes(r))).sort((a, b) => b.at.localeCompare(a.at) || +b.id.slice(4) - +a.id.slice(4)).slice(0, limit), [db, ids.join(), limit]);
  if (!items.length) return <Empty title="No activity yet" hint="Saved changes to this record appear here with user and timestamp." />;
  return <ol className="timeline">{items.map((a) => <li key={a.id}><i /><div><b>{a.action}</b>{a.after && <span className="delta">{a.before && <s>{a.before.slice(0, 60)}</s>} → {a.after.slice(0, 90)}</span>}<small>{a.user} · {fmtStamp(a.at)} · <Ref id={a.record} /></small></div></li>)}</ol>;
}
export const History = ({ ids }: { ids: string[] }) => <Card title={<><Clock3 size={15} /> Activity history</>}><Activity ids={ids} /></Card>;

export const Ai = ({ title = 'AI recommendation', children, action }: { title?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="ai-note"><header><Sparkles size={15} /><b>{title}</b><span>Demo AI · rules on saved records · human review required</span></header><div>{children}</div>{action && <footer>{action}</footer>}</section>
);
/** Simulated processing steps for AI features. */
export function useSteps(steps: string[], ms = 420) {
  const [i, setI] = useState(-1);
  useEffect(() => { if (i < 0 || i >= steps.length) return; const t = setTimeout(() => setI(i + 1), ms); return () => clearTimeout(t); }, [i]);
  return { running: i >= 0 && i < steps.length, done: i >= steps.length, index: i, start: () => setI(0), reset: () => setI(-1), steps };
}
export const Steps = ({ s }: { s: ReturnType<typeof useSteps> }) => <ul className="steps">{s.steps.map((x, i) => <li key={x} className={i < s.index ? 'done' : i === s.index ? 'on' : ''}>{i === s.index ? <Loader2 size={14} className="rot" /> : <i />}{x}</li>)}</ul>;
