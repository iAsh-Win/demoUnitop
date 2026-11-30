import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Presentation, FlaskConical, FolderKanban, Factory, BadgeCheck, PackageCheck, HardHat, Headset, Truck } from 'lucide-react';
import { useStore, useDb, ROLE_NAMES } from '../store/store';
import { TOUR } from './Shell';
import logo from '../assets/logo.png';

const CHAIN = [[FlaskConical, 'Enquiry'], [FolderKanban, 'Engineering'], [Truck, 'Procurement'], [Factory, 'Manufacturing'], [BadgeCheck, 'Quality'], [PackageCheck, 'Dispatch'], [HardHat, 'Commissioning'], [Headset, 'Service']] as const;
const PORTFOLIO = ['UAC24 Chemical', 'Caustic Recovery Plants', 'Wastewater Treatment', 'Multiple Effect Evaporators', 'MVR Evaporators', 'Crystallizers', 'Agitated Thin Film Dryers', 'Stripping Columns'];

export function Login() {
  const db = useDb(); const nav = useNavigate(); const [uid, setUid] = useState('USR-01');
  const user = db.users.find((u) => u.id === uid)!;
  const enter = (tour: boolean) => {
    useStore.setState({ loggedIn: true, userId: tour ? TOUR[0].user : uid, tour: tour ? 0 : null });
    nav(tour ? '/' : user.role === 'customer' ? '/customer-portal' : user.role === 'supplier' ? '/supplier-portal' : '/');
  };
  return (
    <div className="login">
      <section className="login-hero">
        <svg className="swoosh" viewBox="0 0 800 800" aria-hidden="true">
          <path className="b" d="M60 40 C240 40 300 120 380 360 C460 600 540 700 780 720 C560 760 420 690 330 520 C230 330 230 110 60 40Z" />
          <path className="g" d="M80 300 C190 300 210 350 230 470 C260 640 380 710 600 735 C330 780 180 700 140 540 C110 420 130 340 80 300Z" />
        </svg>
        <div className="hero-content">
          <div className="logo-plate"><img src={logo} alt="Unitop Aquacare — A Blue Technology for a Green World" /></div>
          <h1>Project <span>Intelligence</span></h1>
          <p className="lead">From technical enquiry to engineered equipment delivery and long-term plant service — one connected operational platform.</p>
          <ol className="chain">{CHAIN.map(([Icon, l], i) => <li key={l} style={{ animationDelay: `${i * 90}ms` }}><span><Icon size={17} /></span>{l}</li>)}</ol>
          <div className="portfolio">{PORTFOLIO.map((p) => <span key={p}>{p}</span>)}</div>
          <div className="facts">
            <div><b>1974</b><span>Engineering heritage since</span></div><div><b>600+</b><span>Evaporation plants supplied</span></div><div><b>22</b><span>Countries served</span></div><div><b>ISO</b><span>9001 · 14001 · 45001</span></div>
          </div>
          <small className="src">Company facts as published on unitopaquacare.com — please confirm before external use.</small>
        </div>
      </section>
      <section className="login-panel">
        <div>
          <h2>Sign in to the demo</h2>
          <p className="muted">Choose a persona. Permissions, approvals and visible data follow the role.</p>
          <div className="persona-grid">{db.users.map((u) => <button key={u.id} className={`persona ${uid === u.id ? 'on' : ''}`} aria-pressed={uid === u.id} onClick={() => setUid(u.id)}><span className="avatar">{u.name.replace(/^Dr\. /, '').split(' ').map((x) => x[0]).slice(0, 2).join('')}</span><span><b>{u.name}</b><small>{ROLE_NAMES[u.role]}</small></span></button>)}</div>
          <button className="btn primary big" onClick={() => enter(false)}>Enter as {user.name}<ArrowRight size={16} /></button>
          <button className="btn big" onClick={() => enter(true)}><Presentation size={16} />Start the 12-step guided demonstration</button>
          <p className="notice">Conceptual prototype prepared by <b>TechSentinals LLP</b> for Unitop Aquacare Limited. All operational records are synthetic; no live system, plant or integration is connected. No password is required or collected.</p>
        </div>
      </section>
    </div>
  );
}
