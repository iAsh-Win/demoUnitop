import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Radar, Sparkles, BellRing, Users2, FlaskConical, FileSignature, ScrollText, Globe2, FolderKanban, DraftingCompass, Truck, Boxes, Factory, BadgeCheck, PackageCheck, HardHat,
  Cpu, Headset, Cog, Activity as Pulse, IndianRupee, BarChart3, Workflow, BookOpen, ShieldCheck, Database, History, Search, Bell, Plus, Menu, ChevronDown, Moon, Sun, LogOut, Presentation, X, ArrowLeft, ArrowRight, Handshake, PanelLeftClose, PanelLeftOpen, RotateCcw, ChevronRight, ChevronsUpDown,
} from 'lucide-react';
import { useStore, useDb, useUser, switchUser, ROLE_NAMES, askConfirm, resetDemo, can } from '../store/store';
import * as A from '../store/actions';
import { search } from '../engine/records';
import { activeExceptions } from '../engine/analytics';
import { addDays, fmtDate, fmtStamp, TODAY } from '../engine/core';
import { Btn, Empty, FormModal, Modal, Badge, type FieldDef } from '../ui/kit';
import { ticketFields } from '../pages/service';
import { productOptions } from '../pages/crm';
import { Solar } from '../ui/solar';
import logo from '../assets/logo.png';
import mark from '../assets/mark.png';

type Item = [string, string, typeof Radar];
export const NAV: [string, Item[]][] = [
  ['Command Center', [['/', 'Executive Overview', LayoutDashboard], ['/control-tower', 'Project Control Tower', Radar], ['/copilot', 'AI Operations Copilot', Sparkles], ['/alerts', 'Alerts & Escalations', BellRing]]],
  ['Commercial', [['/crm', 'CRM & Accounts', Users2], ['/enquiries', 'Technical Enquiries', FlaskConical], ['/proposals', 'Proposals & Quotations', FileSignature], ['/orders', 'Orders & Contracts', ScrollText], ['/customer-portal', 'Customer Portal', Globe2]]],
  ['Engineering & Execution', [['/projects', 'Project Management', FolderKanban], ['/documents', 'Engineering & Documents', DraftingCompass], ['/procurement', 'Procurement & Suppliers', Truck], ['/supplier-portal', 'Supplier Portal', Handshake], ['/inventory', 'Inventory & Traceability', Boxes], ['/manufacturing', 'Manufacturing', Factory], ['/quality', 'Quality & Compliance', BadgeCheck], ['/dispatch', 'Dispatch & Logistics', PackageCheck], ['/commissioning', 'Commissioning', HardHat]]],
  ['After-Sales', [['/equipment', 'Installed Base', Cpu], ['/service', 'Service Desk & AMC', Headset], ['/spares', 'Spare Parts', Cog], ['/monitoring', 'Plant Monitoring', Pulse]]],
  ['Business Intelligence', [['/finance', 'Finance & Costing', IndianRupee], ['/reports', 'Reports & Analytics', BarChart3], ['/automation', 'Automation Center', Workflow], ['/knowledge', 'AI Knowledge Assistant', BookOpen]]],
  ['Administration', [['/users', 'Users & Permissions', ShieldCheck], ['/master-data', 'Master Data', Database], ['/audit', 'Audit & Settings', History]]],
];

/* Sidebar icon (Solar duotone) for each route — presentation only. */
const NAV_SOLAR: Record<string, string> = {
  '/': 'overview', '/control-tower': 'tower', '/copilot': 'copilot', '/alerts': 'alerts', '/crm': 'crm', '/enquiries': 'enquiries', '/proposals': 'proposals',
  '/orders': 'orders', '/customer-portal': 'customer', '/projects': 'projects', '/documents': 'documents', '/procurement': 'procurement', '/supplier-portal': 'supplier',
  '/inventory': 'inventory', '/manufacturing': 'manufacturing', '/quality': 'quality', '/dispatch': 'dispatch', '/commissioning': 'commissioning', '/equipment': 'equipment',
  '/service': 'service', '/spares': 'spares', '/monitoring': 'monitoring', '/finance': 'finance', '/reports': 'reports', '/automation': 'automation', '/knowledge': 'knowledge',
  '/users': 'users', '/master-data': 'master', '/audit': 'audit',
};

export const TOUR: { title: string; to: string; user: string; show: string }[] = [
  { title: 'Executive Overview', to: '/', user: 'USR-01', show: 'Portfolio health and the Management Exception Feed. Click any KPI to open its records; open the HIGH pump exception and its recommended actions.' },
  { title: 'Technical Enquiry — AI extraction', to: '/enquiries/ENQ-DEMO-062?tab=Documents+%26+AI+extraction', user: 'USR-02', show: 'Click “Extract parameters”. Point out values beside the source, the g/L unit warning and the low-confidence silica value. Accept the selected values and watch completeness rise.' },
  { title: 'Technical Review — what is missing', to: '/enquiries/ENQ-DEMO-062?tab=Clarifications', user: 'USR-03', show: 'Click “Draft from missing items” to produce the clarification request, then mark it sent.' },
  { title: 'Feasibility → Proposal', to: '/enquiries/ENQ-DEMO-063?tab=Feasibility', user: 'USR-03', show: 'First verify values in Technical data, approve feasibility, then (as Sales) create the proposal draft. Show missing commercial inputs and approval routing.' },
  { title: 'Project Control Tower', to: '/projects/UA-DEMO-026?tab=Milestones', user: 'USR-05', show: 'Select the drawing and pump nodes — downstream tasks highlight. This is the configured dependency graph, not an AI guess.' },
  { title: 'Procurement — delayed pump', to: '/procurement/po/PO-DEMO-0412', user: 'USR-06', show: 'Four days late. Show the supplier update, the approved alternative and the what-if date preview (try 18 Dec).' },
  { title: 'Manufacturing — blocked work order', to: '/manufacturing/WO-026-02', user: 'USR-08', show: 'Nozzle welding is blocked by the unapproved drawing Rev C. Try to start it — the system refuses.' },
  { title: 'Quality — outstanding certificate', to: '/quality?tab=Certificates&open=MTC-DEMO-117', user: 'USR-09', show: 'Review heat values and verify. The lot leaves quarantine and the quality checklist updates.' },
  { title: 'AI Operations Copilot', to: '/copilot?q=Why%20is%20project%20UA-DEMO-026%20at%20risk%3F', user: 'USR-01', show: 'The answer cites records, states assumptions and offers actions. Create a follow-up task straight from it.' },
  { title: 'Action workflow', to: '/procurement/po/PO-DEMO-0412', user: 'USR-06', show: 'Apply a new supplier commitment, then open Overview and Alerts: PO, material readiness, work order, risk feed and dashboard all moved. Also approve the drawing (as Rohit) on UA026-GA-201.' },
  { title: 'Dispatch release gate', to: '/dispatch/SHP-DEMO-026', user: 'USR-05', show: 'Press “Authorise release” — it is blocked with the exact open requirements, each linked to its source.' },
  { title: 'Equipment Passport', to: '/equipment/EQ-DEMO-0081', user: 'USR-12', show: 'Manufacturing, warranty, AMC, service history and spares in one record. Close with the open vibration ticket and approved troubleshooting procedure.' },
];

export function startTour() { useStore.setState({ tour: 0 }); switchUser(TOUR[0].user); }

function Tour() {
  const tour = useStore((s) => s.tour); const nav = useNavigate(); const db = useDb(); const user = useUser(); const [min, setMin] = useState(false);
  const first = useRef(true);
  useEffect(() => { if (tour === null) return; if (first.current) { first.current = false; if (tour !== 0) return; } nav(TOUR[tour].to); setMin(false); }, [tour]);
  if (tour === null) return null;
  const s = TOUR[tour]; const who = db.users.find((u) => u.id === s.user)!;
  const go = (i: number) => { useStore.setState({ tour: i }); if (useStore.getState().userId !== TOUR[i].user) switchUser(TOUR[i].user); };
  if (min) return <button className="tour-chip" onClick={() => setMin(false)}><Presentation size={15} />Demo {tour + 1}/{TOUR.length}</button>;
  return (
    <aside className="tour">
      <header><span>Guided demo · {tour + 1} of {TOUR.length}</span><button className="icon-btn" onClick={() => setMin(true)} aria-label="Minimise guide"><ChevronDown size={15} /></button><button className="icon-btn" onClick={() => useStore.setState({ tour: null })} aria-label="End guided demo"><X size={15} /></button></header>
      <div className="tour-bar"><i style={{ width: `${((tour + 1) / TOUR.length) * 100}%` }} /></div>
      <h4>{s.title}</h4><p>{s.show}</p>
      {user.id !== s.user && <button className="link" onClick={() => switchUser(s.user)}>Act as {who.name} ({ROLE_NAMES[who.role]})</button>}
      <footer><Btn size="sm" disabled={!tour} icon={<ArrowLeft size={13} />} onClick={() => go(tour - 1)}>Back</Btn><Btn size="sm" kind="ghost" onClick={() => nav(s.to)}>Go to screen</Btn><span className="grow" />{tour < TOUR.length - 1 ? <Btn size="sm" kind="primary" onClick={() => go(tour + 1)}>Next<ArrowRight size={13} /></Btn> : <Btn size="sm" kind="good" onClick={() => useStore.setState({ tour: null })}>Finish</Btn>}</footer>
    </aside>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const db = useDb(); const nav = useNavigate(); const [q, setQ] = useState(''); const [i, setI] = useState(0);
  const hits = useMemo(() => search(db, q, 14), [db, q]);
  const pages = NAV.flatMap((n) => n[1]).filter(([, l]) => q && l.toLowerCase().includes(q.toLowerCase())).slice(0, 4);
  const all = [...pages.map(([to, label]) => ({ id: label, type: 'Module', label, to, status: undefined as string | undefined })), ...hits];
  const go = (to: string) => { nav(to); onClose(); };
  return (
    <div className="overlay palette-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Global search">
        <label><Search size={17} /><input autoFocus value={q} placeholder="Search customers, projects, equipment, documents, orders…" onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(i + 1, all.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter' && all[i]) go(all[i].to); }} /><kbd>Esc</kbd></label>
        <div>{!q ? <div className="palette-hint"><p>Try:</p>{['Aster', 'UA-DEMO-026', 'pump', 'UA026-GA', 'ATFD', 'certificate'].map((s) => <button key={s} onClick={() => setQ(s)}>{s}</button>)}</div>
          : !all.length ? <Empty title={`No records match “${q}”`} /> : all.map((r, k) => <button key={r.type + r.id} className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={() => go(r.to)}><small>{r.type}</small><span><b>{r.label}</b>{r.type !== 'Module' && <em className="mono">{r.id}</em>}</span>{r.status && <Badge>{r.status}</Badge>}</button>)}</div>
      </div>
    </div>
  );
}

function Menu_({ label, children, className = '' }: { label: ReactNode; children: (close: () => void) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); document.addEventListener('mousedown', h); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); }; }, []);
  return <div className={`menu ${className}`} ref={ref}><button className="menu-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{label}</button>{open && <div className="menu-pop">{children(() => setOpen(false))}</div>}</div>;
}

const initials = (n: string) => n.replace(/^Dr\. /, '').split(' ').map((x) => x[0]).slice(0, 2).join('');

function QuickCreate() {
  const db = useDb(); const nav = useNavigate(); const [form, setForm] = useState<'task' | 'ticket' | 'lead' | null>(null);
  const owners = db.users.filter((u) => u.active && !['customer', 'supplier'].includes(u.role)).map((u) => u.name);
  const leadF: FieldDef[] = [{ name: 'company', label: 'Company', required: true }, { name: 'contact', label: 'Contact', required: true }, { name: 'source', label: 'Source', type: 'select', options: db.master['Lead sources'], required: true }, { name: 'product', label: 'Product', type: 'select', options: productOptions, required: true }, { name: 'application', label: 'Application', required: true, full: true }, { name: 'value', label: 'Estimated value (₹)', type: 'number' }, { name: 'decisionDate', label: 'Decision date', type: 'date', required: true, value: addDays(TODAY, 60) }];
  return (<>
    <Menu_ className="quick" label={<><Plus size={16} /><span>Create</span></>}>{(close) => <>
      <button onClick={() => { close(); nav('/enquiries/new'); }}><FlaskConical size={15} />Technical enquiry</button>
      <button onClick={() => { close(); setForm('lead'); }}><Users2 size={15} />Lead</button>
      <button onClick={() => { close(); setForm('task'); }}><FolderKanban size={15} />Task</button>
      <button onClick={() => { close(); setForm('ticket'); }}><Headset size={15} />Service ticket</button></>}</Menu_>
    {form === 'lead' && <FormModal title="Capture lead" fields={leadF} onClose={() => setForm(null)} onSubmit={(v) => { const id = A.createLead(v); if (id) nav(`/crm?tab=Leads&open=${id}`); return id; }} />}
    {form === 'task' && <FormModal title="Create task" onClose={() => setForm(null)} fields={[{ name: 'title', label: 'Task', required: true, full: true }, { name: 'owner', label: 'Owner', type: 'select', options: owners, required: true }, { name: 'due', label: 'Due', type: 'date', required: true, value: addDays(TODAY, 3) }, { name: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'], required: true, value: 'Medium' }, { name: 'projectId', label: 'Project', type: 'select', options: db.projects.map((p) => p.id) }]} onSubmit={(v) => { const id = A.addTask({ title: v.title, owner: v.owner, due: v.due, priority: v.priority as 'High', projectId: v.projectId || undefined, link: v.projectId || undefined }); if (id) nav(`/projects?tab=Tasks&open=${id}`); return id; }} />}
    {form === 'ticket' && <FormModal title="New service ticket" onClose={() => setForm(null)} fields={ticketFields(db.equipment.map((e) => [e.id, `${db.customers.find((c) => c.id === e.customerId)?.name} · ${e.tag}`]))} onSubmit={(v) => { const id = A.createTicket(v, v.photo ? [v.photo] : []); if (id) nav(`/service/${id}`); return id; }} />}
  </>);
}

function UserMenu() {
  const db = useDb(); const user = useUser(); const nav = useNavigate();
  return (
    <Menu_ className="user" label={<><span className="avatar">{initials(user.name)}</span><span className="who"><b>{user.name}</b><small>{ROLE_NAMES[user.role]}</small></span><ChevronsUpDown size={14} /></>}>{(close) => <>
      <h5>Switch demo persona</h5>
      <div className="persona-scroll">{db.users.filter((u) => u.active).map((u) => <button key={u.id} className={u.id === user.id ? 'on' : ''} onClick={() => { close(); switchUser(u.id); nav(u.role === 'customer' ? '/customer-portal' : u.role === 'supplier' ? '/supplier-portal' : '/'); }}><span className="avatar sm">{initials(u.name)}</span><span><b>{u.name}</b><small>{ROLE_NAMES[u.role]}</small></span></button>)}</div>
      <hr />
      <button onClick={() => { close(); askConfirm({ title: 'Reset the demo scenario?', body: 'All changes made in this browser are discarded and the starting data is restored.', danger: true, confirm: 'Reset demo', onConfirm: resetDemo }); }}><RotateCcw size={15} />Reset demo data</button>
      <button onClick={() => { close(); useStore.setState({ loggedIn: false, tour: null }); nav('/'); }}><LogOut size={15} />Sign out</button></>}</Menu_>
  );
}

class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.error ? <div className="page"><Empty title="This screen hit an unexpected error" hint="Your saved records are unaffected. Go back, or reset the demo data from the user menu." action={<button className="btn primary" onClick={() => { this.setState({ error: false }); window.location.hash = '#/'; }}>Return to overview</button>} /></div> : this.props.children; }
}

export function Shell({ children }: { children: ReactNode }) {
  const db = useDb(); const user = useUser(); const loc = useLocation(); const nav = useNavigate();
  const collapsed = useStore((s) => s.collapsed); const theme = useStore((s) => s.theme); const tour = useStore((s) => s.tour);
  const [mobile, setMobile] = useState(false); const [palette, setPalette] = useState(false);
  const [ctxProject, setCtx] = useState<string>(() => sessionStorage.getItem('ctx') ?? '');
  const main = useRef<HTMLElement>(null);
  const external = user.role === 'customer' || user.role === 'supplier';
  const home = user.role === 'customer' ? '/customer-portal' : '/supplier-portal';
  const sections = external ? [[user.role === 'customer' ? 'Customer access' : 'Supplier access', NAV.flatMap((n) => n[1]).filter((i) => i[0] === home)] as [string, Item[]]] : NAV;
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!external) setPalette(true); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [external]);
  useEffect(() => { setMobile(false); main.current?.scrollTo(0, 0); const m = loc.pathname.match(/^\/projects\/(UA-DEMO-\d+)/); if (m) { setCtx(m[1]); sessionStorage.setItem('ctx', m[1]); } }, [loc.pathname]);
  useEffect(() => { if (external && loc.pathname !== home) nav(home, { replace: true }); }, [external, loc.pathname]);
  const ex = activeExceptions(db).length;
  const unread = db.notifications.filter((n) => !n.read).length;
  const counts: Record<string, number> = { '/alerts': ex, '/enquiries': db.enquiries.filter((e) => e.status === 'Clarification').length, '/service': db.tickets.filter((t) => !['Resolved', 'Closed'].includes(t.status)).length };
  const section = NAV.find(([, items]) => items.some(([to]) => (to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(to))));
  const module = section?.[1].find(([to]) => (to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(to)));
  const blocked = external && loc.pathname !== home;
  return (
    <div className={`app ${collapsed ? 'collapsed' : ''} ${mobile ? 'nav-open' : ''} ${tour !== null ? 'touring' : ''}`}>
      <aside className="sidebar">
        <div className="side-top">
          <Link className="ws" to={external ? home : '/'} title="Unitop Project Intelligence"><img className="ws-logo" src={logo} alt="Unitop Aquacare" /><img className="logo-mark" src={mark} alt="Unitop" /></Link>
          <button className="side-toggle" onClick={() => useStore.setState({ collapsed: !collapsed })} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button>
        </div>
        {!external ? <button className="side-search" onClick={() => setPalette(true)} title="Search (Ctrl K)"><Search size={15} /><span>Search</span><kbd>Ctrl K</kbd></button> : <span className="portal-tag">Secure portal view</span>}
        <nav aria-label="Modules">{sections.map(([name, items]) => <div key={name}><h6>{name}</h6>{items.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} title={label}><Solar name={NAV_SOLAR[to] ?? 'overview'} /><span>{label}</span>{!external && !!counts[to] && <em>{counts[to]}</em>}</NavLink>)}</div>)}</nav>
        <div className="side-foot"><UserMenu /></div>
      </aside>
      <div className="scrim" onClick={() => setMobile(false)} />
      <div className="main">
        <header className="topbar">
          <button className="icon-btn burger" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu size={20} /></button>
          <nav className="top-crumbs" aria-label="Location"><span>{section?.[0] ?? 'Unitop'}</span>{module && <><ChevronRight size={14} /><b>{module[1]}</b></>}</nav>
          {!external && ctxProject && can('project.edit') !== undefined && db.projects.some((p) => p.id === ctxProject) && <span className="ctx-chip">Project <Link to={`/projects/${ctxProject}`}>{ctxProject}</Link><button aria-label="Clear project context" onClick={() => { setCtx(''); sessionStorage.removeItem('ctx'); }}><X size={12} /></button></span>}
          <span className="grow" />
          <span className="demo-flag" title="Demo · illustrative synthetic data">Demo data · {fmtDate(TODAY)}</span>
          {!external && <button className="tour-start" onClick={() => (tour === null ? startTour() : useStore.setState({ tour: null }))}><Presentation size={15} /><span>{tour === null ? 'Guided demo' : 'End guide'}</span></button>}
          {!external && <QuickCreate />}
          <button className="icon-btn" aria-label="Toggle light or dark theme" title="Toggle theme" onClick={() => useStore.setState({ theme: theme === 'light' ? 'dark' : 'light' })}>{theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}</button>
          {!external && <Menu_ className="notif" label={<><Bell size={17} aria-label="Notifications" />{unread > 0 && <i>{unread > 9 ? '9+' : unread}</i>}</>}>{(close) => <>
            <header><b>Notifications</b>{unread > 0 && <button className="link" onClick={() => A.markRead()}>Mark all read</button>}</header>
            <div className="notif-list">{!db.notifications.length && <Empty title="No notifications" />}{db.notifications.slice(0, 20).map((n) => <button key={n.id} className={n.read ? '' : 'unread'} onClick={() => { close(); A.markRead(n.id); nav(n.link); }}><i className={n.severity.toLowerCase()} /><span><b>{n.title}</b><small>{n.body}</small><em>{fmtStamp(n.at)}</em></span></button>)}</div>
            <Link to="/alerts?tab=Notifications" onClick={close} className="link">View all</Link></>}</Menu_>}
        </header>
        <main className="workspace" ref={main}><div className="route-bar" key={loc.pathname} /><Boundary key={loc.pathname + user.id}>{blocked ? null : children}</Boundary>
          <footer className="foot">Unitop Project Intelligence · conceptual prototype prepared by TechSentinals LLP for Unitop Aquacare Limited · customers, people, vendors, orders and equipment shown are fictional.</footer></main>
      </div>
      {palette && <Palette onClose={() => setPalette(false)} />}
      <Tour />
    </div>
  );
}

export function Overlays() {
  const toasts = useStore((s) => s.toasts); const confirm = useStore((s) => s.confirm); const [input, setInput] = useState('');
  const close = () => { useStore.setState({ confirm: null }); setInput(''); };
  return (<>
    {confirm && <Modal title={confirm.title} onClose={close}><p>{confirm.body}</p>{confirm.ask && <label className="field full"><span>{confirm.ask}</span><textarea value={input} onChange={(e) => setInput(e.target.value)} /></label>}<div className="form-foot"><Btn kind="ghost" onClick={close}>Cancel</Btn><Btn kind={confirm.danger ? 'danger' : 'primary'} disabled={!!confirm.ask && !input.trim()} onClick={() => { confirm.onConfirm(input); close(); }}>{confirm.confirm ?? 'Confirm'}</Btn></div></Modal>}
    <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}><i>{t.tone === 'success' ? '✓' : t.tone === 'error' ? '!' : 'i'}</i><span>{t.text}</span><button aria-label="Dismiss" onClick={() => useStore.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) }))}><X size={13} /></button></div>)}</div>
  </>);
}
