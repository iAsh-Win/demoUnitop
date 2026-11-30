import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Mail, Mic, Send, Sparkles, Trash2, CheckCircle2 } from 'lucide-react';
import { useDb, useUser, useStore, toast } from '../store/store';
import * as A from '../store/actions';
import { ask, knowledge, SUGGESTED, type Answer } from '../engine/copilot';
import { info } from '../engine/records';
import { latestRev } from '../engine/schedule';
import { Badge, Btn, Card, Empty, FormModal, Modal, Page, Ref, Spinner, useDrawer, Drawer } from '../ui/kit';

interface Msg { q: string; a?: Answer; done: string[] }
let thread: Msg[] = []; // kept while navigating to evidence and back
let threadOwner = '';

function Typed({ text, live, onDone }: { text: string; live: boolean; onDone: () => void }) {
  const [n, setN] = useState(live ? 0 : text.length);
  useEffect(() => { if (n >= text.length) { onDone(); return; } const t = setTimeout(() => setN(n + 6), 16); return () => clearTimeout(t); }, [n]);
  return <p className="ans">{text.slice(0, n)}</p>;
}

function AnswerView({ m, live, onAct }: { m: Msg; live: boolean; onAct: (label: string) => void }) {
  const db = useDb(); const a = m.a!;
  const [ready, setReady] = useState(!live);
  const [mail, setMail] = useState<Answer['next'][number]['email'] | null>(null);
  return (
    <div className="answer">
      <header><Sparkles size={15} /><b>{a.intent}</b></header>
      <Typed text={a.direct} live={live} onDone={() => setReady(true)} />
      {ready && <div className="fade-in">
        {a.points.length > 0 && <><h5>Relevant dates, statuses and evidence</h5><ul>{a.points.map((p) => <li key={p}>{p}</li>)}</ul></>}
        {a.records.length > 0 && <><h5>Supporting records</h5><div className="rec-chips">{[...new Set(a.records)].map((id) => { const r = info(db, id); return r ? <Link key={id} to={r.to}><small>{r.type}</small><b>{id.replace('FIN-', '')}</b>{r.status && <Badge>{r.status}</Badge>}</Link> : null; })}</div></>}
        <h5>Assumptions</h5><ul className="muted">{a.assumptions.map((p) => <li key={p}>{p}</li>)}</ul>
        {a.next.length > 0 && <><h5>Suggested next actions</h5><div className="btn-row">{a.next.map((n) => m.done.includes(n.label) ? <span key={n.label} className="stamp"><CheckCircle2 size={14} />{n.label} — done</span>
          : n.to ? <Link key={n.label} className="btn default sm" to={n.to}>{n.label}<ArrowRight size={13} /></Link>
            : n.task ? <Btn key={n.label} size="sm" perm="task.edit" onClick={() => { if (A.addTask({ ...n.task!, due: '2026-12-02', priority: 'High', source: 'AI' })) onAct(n.label); }}>{n.label}</Btn>
              : <Btn key={n.label} size="sm" icon={<Mail size={13} />} onClick={() => setMail(n.email!)}>{n.label}</Btn>)}</div></>}
      </div>}
      {mail && <FormModal title="Review email draft" wide submit="Copy draft" intro={<p className="muted">Nothing is sent from this demo. Review, edit and copy.</p>} fields={[{ name: 'to', label: 'To', value: mail.to, full: true }, { name: 'subject', label: 'Subject', value: mail.subject, full: true }, { name: 'body', label: 'Message', type: 'textarea', value: mail.body }]} onSubmit={(v) => { navigator.clipboard?.writeText(`To: ${v.to}\nSubject: ${v.subject}\n\n${v.body}`).catch(() => {}); toast('Draft copied — nothing was sent'); return true; }} onClose={() => setMail(null)} />}
    </div>
  );
}

export function Copilot() {
  const db = useDb(); const user = useUser();
  if (threadOwner !== user.id) { thread = []; threadOwner = user.id; }
  const [msgs, setMsgs] = useState<Msg[]>(thread);
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [liveIdx, setLive] = useState(-1);
  const end = useRef<HTMLDivElement>(null);
  const [params, setParams] = useSearchParams();
  const save = (m: Msg[]) => { thread = m; setMsgs(m); };
  const send = (q: string) => {
    if (!q.trim() || busy) return;
    setText(''); setBusy(true); setLive(-1);
    const next = [...thread, { q, done: [] }]; save(next);
    setTimeout(() => { const filled = [...thread]; filled[filled.length - 1] = { q, done: [], a: ask(useStore.getState().db, q, user) }; save(filled); setLive(filled.length - 1); setBusy(false); }, 700);
  };
  useEffect(() => { const q = params.get('q'); if (q) { setParams({}, { replace: true }); send(q); } }, [params]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs.length, liveIdx]);
  const listen = () => {
    const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any });
    const C = SR.SpeechRecognition ?? SR.webkitSpeechRecognition;
    if (!C) return toast('Voice input is not supported in this browser', 'error');
    const r = new C(); r.lang = 'en-IN'; r.onresult = (e: any) => setText(e.results[0][0].transcript); r.onerror = () => toast('Voice input was not available', 'error'); r.start(); toast('Listening…', 'info');
  };
  return (
    <Page title="AI Operations Copilot" sub="Ask about live records. Every answer cites its sources, states assumptions and proposes actions you approve."
      actions={msgs.length > 0 && <Btn icon={<Trash2 size={14} />} onClick={() => save([])}>New conversation</Btn>}>
      <div className="copilot">
        <aside><h4>Suggested questions</h4>{SUGGESTED.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</aside>
        <div className="chat">
          <div className="chat-scroll">
            {!msgs.length && <div className="chat-empty"><Sparkles size={30} /><h2>What do you need to know, {user.name.replace(/^Dr\. /, '').split(' ')[0]}?</h2><p>Connected to {db.projects.length} projects, {db.pos.length} purchase orders, {db.workOrders.length} work orders, {db.docs.length} controlled documents and {db.equipment.length} installed equipment records.</p>
              <div>{SUGGESTED.slice(0, 4).map((s) => <button key={s} onClick={() => send(s)}>{s}<ArrowRight size={14} /></button>)}</div></div>}
            {msgs.map((m, i) => <div key={i}><div className="question">{m.q}</div>{m.a ? <AnswerView m={m} live={i === liveIdx} onAct={(l) => save(thread.map((x, k) => (k === i ? { ...x, done: [...x.done, l] } : x)))} /> : <div className="answer"><Spinner label="Retrieving authorised records…" /></div>}</div>)}
            <div ref={end} />
          </div>
          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(text); }}>
            <button type="button" className="icon-btn" onClick={listen} aria-label="Voice input"><Mic size={18} /></button>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a project, purchase order, drawing, customer…" aria-label="Question" />
            <Btn type="submit" kind="primary" disabled={busy || !text.trim()} icon={<Send size={14} />}>Ask</Btn>
          </form>
          <p className="disclaimer">Simulated assistant: rule-based retrieval over demo records. It cannot approve, purchase, release quality or control plant equipment.</p>
        </div>
      </div>
    </Page>
  );
}

export function Knowledge() {
  const db = useDb(); const [q, setQ] = useState(''); const [res, setRes] = useState<(ReturnType<typeof knowledge> & { q: string }) | null>(null); const [busy, setBusy] = useState(false);
  const [open, setOpen] = useDrawer();
  const [viewing, setViewing] = useState<{ title: string; text: string } | null>(null);
  const go = (query: string) => { if (!query.trim()) return; setQ(query); setBusy(true); setTimeout(() => { setRes({ ...knowledge(useStore.getState().db, query), q: query }); setBusy(false); }, 600); };
  const proc = db.procedures.find((p) => p.id === open);
  const samples = ['What is the latest approved revision of UA026-GA-201?', 'What changed between revisions of UA026-GA-201?', 'Which certificates are required for E-101 welding?', 'ATFD rotor vibration troubleshooting', 'Hydrostatic test preconditions', 'Which documents are pending customer approval?'];
  return (
    <Page title="AI Knowledge Assistant" sub="Retrieves approved engineering documents and procedures — each answer names its source, revision and section">
      <Card><form className="ask-bar" onSubmit={(e) => { e.preventDefault(); go(q); }}><BookOpen size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask an engineering question…" aria-label="Engineering question" /><Btn type="submit" kind="primary" disabled={!q.trim()}>Search sources</Btn></form>
        <div className="chips">{samples.map((s) => <button key={s} onClick={() => go(s)}>{s}</button>)}</div></Card>
      {busy && <Card><Spinner label="Searching controlled documents…" /></Card>}
      {!busy && res && <Card title={res.q}>
        {res.summary && <p className="ans">{res.summary} {res.doc && <Ref id={res.doc} label="Open source" />}</p>}
        {res.hits.length ? res.hits.map((h) => <blockquote key={h.source + h.section} className="source"><header><Ref id={h.source} /><span>Rev {h.revision}</span><b>§ {h.section}</b></header><p>{h.text}</p></blockquote>)
          : !res.summary && <Empty title="No approved source answers this" hint="The assistant does not answer without a source. Try a document number, equipment tag or procedure topic." />}
      </Card>}
      <div className="split">
        <Card title="Approved procedures" flush><ul className="record-list">{db.procedures.map((p) => <li key={p.id}><button onClick={() => setOpen(p.id)}><span><small>{p.id} · Rev {p.revision} · {p.category}</small><b>{p.title}</b></span><ArrowRight size={15} /></button></li>)}</ul></Card>
        <Card title="Engineering documents with searchable content" flush><ul className="record-list">{db.docs.filter((d) => d.sections.length).map((d) => <li key={d.id}><button onClick={() => setViewing({ title: `${d.id} Rev ${latestRev(d).rev}`, text: d.sections.map((s) => `${s.title}\n${s.text}`).join('\n\n') })}><span><small>{d.id} · {d.type}</small><b>{d.title}</b></span><Badge>{latestRev(d).status}</Badge></button></li>)}</ul></Card>
      </div>
      {proc && <Drawer title={proc.title} sub={`${proc.id} · Rev ${proc.revision}`} onClose={() => setOpen()}>{proc.sections.map((s) => <div key={s.title} className="source"><header><b>§ {s.title}</b></header><p>{s.text}</p></div>)}</Drawer>}
      {viewing && <Modal title={viewing.title} onClose={() => setViewing(null)}><pre className="doc-text">{viewing.text}</pre></Modal>}
    </Page>
  );
}
