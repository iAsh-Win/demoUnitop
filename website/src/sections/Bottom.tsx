import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { CONTACT, INDUSTRIES, MEDIA, NAV, STATS, TECHNOLOGIES } from '../content';
import logo from '../assets/logo-nav.png';
import mark from '../assets/mark.png';
import { Btn, Pill, Title, Video } from '../components/ui';

const FOUNDED = 1974;

/* Four big counters on hairlines (each rule draws in), then a ruler with one tick per year
   since 1974 that lights up as you scroll past it. */
export function Numbers() {
  const now = new Date().getFullYear();
  const years = now - FOUNDED;
  const decades = Array.from({ length: Math.floor(years / 10) + 1 }, (_, k) => FOUNDED + k * 10);
  return (
    <section className="bg-bg-2 py-28 md:py-36">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Title className="max-w-[16ch] text-[clamp(2.4rem,4.6vw,4.2rem)] leading-[1.02]">Five decades of recovered water</Title>
          <p data-fade className="max-w-sm text-[1.05rem] font-medium text-dim">From one evaporator in Thane to plants running across 22 countries — every one of them still recovering water.</p>
        </div>

        <div className="mt-16 grid gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.slice(0, 4).map((x, i) => (
            <div key={x.label} className="group relative pt-7 sm:pr-8">
              <span className="absolute inset-x-0 top-0 h-px bg-line" />
              <span data-draw={i * 0.12} className="absolute left-0 top-0 h-px w-full origin-left bg-accent" />
              <span className="label absolute right-0 top-7 font-bold text-faint sm:right-8">0{i + 1}</span>
              <div className="text-[clamp(3.6rem,6.4vw,6.4rem)] font-bold leading-[0.9] tracking-[-0.055em]">
                <span data-count={x.value} className="tabular-nums">{x.value}</span><span className="text-accent">{x.suffix}</span>
              </div>
              <p className="mt-4 max-w-[22ch] text-[1.02rem] font-medium leading-snug text-dim transition-colors duration-300 group-hover:text-ink">{x.label}</p>
            </div>
          ))}
        </div>

        <div data-timeline className="mt-24">
          <div className="label mb-5 flex justify-between font-bold text-dim">
            <span>{FOUNDED} · First evaporator</span>
            <span className="text-ink">{now} · {years} years running</span>
          </div>
          <div className="relative flex h-14 items-end justify-between">
            {Array.from({ length: years + 1 }, (_, k) => (
              <span key={k} data-tick className={`w-px ${k % 10 === 0 || k === years ? 'h-full bg-ink/35' : k % 5 === 0 ? 'h-1/2 bg-ink/20' : 'h-1/4 bg-ink/15'}`} />
            ))}
            <span data-timeline-fill className="absolute inset-x-0 bottom-0 h-px origin-left bg-accent" />
          </div>
          <div className="label relative mt-3 h-4 font-bold text-faint">
            {decades.map((d) => (
              <span key={d} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${((d - FOUNDED) / years) * 100}%` }}>{d}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Industries() {
  return (
    <section id="industries" className="bg-bg py-28 md:py-36">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Title className="max-w-[14ch] text-[clamp(2.4rem,4.6vw,4.2rem)] leading-[1.02]">Built for the hardest effluents</Title>
          <p data-fade className="max-w-sm text-[1.05rem] font-medium text-dim">High TDS, high COD, solvents and scaling salts — streams conventional treatment cannot close the loop on.</p>
        </div>
        <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INDUSTRIES.map((x, i) => (
            <article key={x.name} data-fade={i * 0.08} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-card sm:aspect-[3/4]">
              <Video {...x.media} className="absolute inset-0 size-full transition-transform duration-[1.4s] ease-hp group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <span className="label font-bold text-ink/60">0{i + 1}</span>
                <h3 className="mt-2 text-2xl leading-tight">{x.name}</h3>
                <p className="mt-1.5 text-[0.95rem] font-medium text-ink/70 transition-all duration-500 ease-hp md:max-h-0 md:overflow-hidden md:opacity-0 md:group-hover:max-h-16 md:group-hover:opacity-100">{x.note}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Quote() {
  return (
    <section className="bg-bg pb-28">
      <div className="wrap">
        <figure className="relative overflow-hidden rounded-lg border border-line px-5 py-20 text-center md:px-16 md:py-28">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_120%,rgb(27_160_226/0.14),transparent_60%)]" />
          <span aria-hidden className="relative block font-bold leading-none text-accent [font-size:5rem]">&ldquo;</span>
          <Title as="p" className="relative mx-auto mt-2 max-w-[24ch] text-[clamp(1.8rem,3.6vw,3.3rem)] leading-[1.12] tracking-[-0.035em]">
            Keeping water ecologically clean for more than four decades — <span className="text-dim">by unlocking the potential in effluents to improve the quality of life.</span>
          </Title>
          <figcaption data-fade className="relative mt-10 inline-flex items-center gap-3">
            <img src={mark} alt="" className="h-6 w-auto" />
            <span className="label font-bold text-dim">Our mission · Unitop Aquacare</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

type Errors = Partial<Record<'name' | 'email' | 'company' | 'message', string>>;

export function Contact() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const v = (k: string) => String(d.get(k) ?? '').trim();
    const er: Errors = {};
    if (v('name').length < 2) er.name = 'Required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) er.email = 'Enter a valid email';
    if (v('company').length < 2) er.company = 'Required';
    if (v('message').length < 10) er.message = 'Tell us a little about the stream';
    setErrors(er);
    if (Object.keys(er).length) return;
    setState('sending');
    setTimeout(() => setState('sent'), 1100); // front-end only: no backend connected yet
  };
  const field = 'w-full rounded-md bg-bg px-4 py-3.5 font-bold text-ink outline-none ring-1 ring-line transition placeholder:text-faint focus:ring-accent';
  const err = (k: keyof Errors) => errors[k] && <span className="label mt-1.5 block font-bold text-[#ff7a6b]">{errors[k]}</span>;
  return (
    <section id="contact" className="bg-bg pb-28">
      <div className="wrap grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-12 rounded-lg bg-card p-6 md:p-12">
          <div>
            <Pill tone="dark">Start a project</Pill>
            <Title className="mt-10 max-w-[14ch] text-[clamp(2.4rem,4.4vw,4rem)] leading-[1.02]">Send us your effluent analysis</Title>
          </div>
          <p data-fade className="max-w-md text-[1.05rem] font-bold">Share the stream, flow and discharge target. <span className="font-medium text-dim">A process engineer — not a sales desk — replies with a first technical view.</span></p>
        </div>
        <div className="rounded-lg bg-card p-6 md:p-12">
          {state === 'sent' ? (
            <div className="flex h-full min-h-[380px] flex-col items-start justify-center">
              <span className="grid size-12 place-items-center rounded-md bg-accent text-white"><Check size={22} /></span>
              <p className="mt-6 text-3xl font-bold tracking-tight">Thank you.</p>
              <p className="mt-2 font-medium text-dim">Your enquiry is with our process team. Expect a reply within two working days.</p>
              <button onClick={() => setState('idle')} className="mt-8 font-bold text-accent underline underline-offset-4">Send another enquiry</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="label mb-2 block font-bold text-dim">Name</span><input name="name" className={field} />{err('name')}</label>
              <label className="block"><span className="label mb-2 block font-bold text-dim">Work email</span><input name="email" type="email" className={field} />{err('email')}</label>
              <label className="block sm:col-span-2"><span className="label mb-2 block font-bold text-dim">Company</span><input name="company" className={field} />{err('company')}</label>
              <label className="block sm:col-span-2"><span className="label mb-2 block font-bold text-dim">Technology of interest</span>
                <select name="tech" className={field} defaultValue="">
                  <option value="">Not sure yet</option>
                  {TECHNOLOGIES.map((t) => <option key={t.code} value={t.code}>{t.code} — {t.name}</option>)}
                </select>
              </label>
              <label className="block sm:col-span-2"><span className="label mb-2 block font-bold text-dim">About the effluent</span><textarea name="message" rows={4} placeholder="Flow (KLD), TDS, COD, solvents…" className={`${field} resize-none`} />{err('message')}</label>
              <div className="sm:col-span-2 flex items-center justify-between gap-4 pt-2">
                <span className="text-[0.82rem] font-bold text-faint">Used only to answer this enquiry.</span>
                <button type="submit" className="group inline-flex items-stretch rounded-[10px] p-[3px] ring-2 ring-accent">
                  <span className="flex items-center rounded-[7px] bg-bg px-4 py-2.5 font-bold">{state === 'sending' ? 'Sending…' : 'Send enquiry'}</span>
                  <span className="ml-[3px] grid w-10 place-items-center rounded-[7px] bg-bg transition-colors group-hover:bg-accent"><ArrowRight size={16} /></span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-black">
      {/* Slim closing line: the full enquiry form sits right above, so this only points back to it. */}
      <div className="wrap flex flex-col gap-6 border-t border-line py-10 md:flex-row md:items-center md:justify-between">
        <p data-fade className="max-w-2xl text-[clamp(1.4rem,2.3vw,2.1rem)] font-bold leading-tight tracking-[-0.03em]">
          Have a stream you can&rsquo;t discharge? <span className="text-dim">Let&rsquo;s close the loop.</span>
        </p>
        <div data-fade="0.1" className="flex flex-wrap items-center gap-6">
          <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`} className="label font-bold text-ink/80 transition-colors hover:text-accent">{CONTACT.phone}</a>
          <Btn href="#contact">Discuss a project</Btn>
        </div>
      </div>

      {/* Directory */}
      <div className="wrap grid gap-10 border-t border-line py-14 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
        <div>
          <img src={logo} alt="Unitop Aquacare" className="h-8 w-auto" />
          <p className="mt-5 max-w-xs text-[0.95rem] font-medium leading-relaxed text-dim">Evaporation, crystallisation and zero liquid discharge plants. Engineered in Thane since 1974.</p>
        </div>
        <FooterCol title="Explore" items={[{ label: 'Home', href: '#top' }, ...NAV]} />
        <FooterCol title="Technology" items={TECHNOLOGIES.slice(0, 5).map((t) => ({ label: t.code === 'MEE' ? 'Multiple effect evaporators' : t.name.split(' for ')[0].replace(' evaporators', ''), href: '#technology' }))} />
        <div>
          <p className="label font-bold text-faint">Offices</p>
          <div className="mt-5 space-y-6">
            {CONTACT.offices.map((o) => (
              <div key={o.name} className="text-[0.95rem] leading-relaxed">
                <p className="font-bold text-ink">{o.name}</p>
                {o.lines.map((l) => <p key={l} className="font-medium text-dim">{l}</p>)}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wrap flex flex-col justify-between gap-3 border-t border-line py-6 text-[0.82rem] font-medium text-faint md:flex-row">
        <span>© {new Date().getFullYear()} Unitop Aquacare Ltd. A Unitop Group company.</span>
        <span className="flex gap-6">
          <a href={CONTACT.linkedin} target="_blank" rel="noreferrer" className="transition-colors hover:text-ink">LinkedIn ↗</a>
          <a href="#top" className="transition-colors hover:text-ink">Back to top ↑</a>
          <span>Footage: Pexels</span>
        </span>
      </div>

      {/* Half-cut wordmark: live footage inside the letters (white text multiplied over video),
          sunk below the page edge so only the top half shows; it rises a little as you arrive. */}
      <div aria-hidden data-wordmark-wrap className="relative select-none overflow-hidden [height:calc(clamp(5rem,26vw,30rem)*0.6)]">
        <div data-wordmark className="relative isolate">
          <Video {...MEDIA.drop} className="absolute inset-0 size-full" />
          <div className="relative bg-black pt-[1.5vw] text-center font-bold leading-[0.8] tracking-[-0.075em] text-white mix-blend-multiply [font-size:clamp(5rem,26vw,30rem)]">unitop</div>
        </div>
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-black/70 to-transparent" />
      </div>
    </footer>
  );
}

function FooterCol({ title, items }: { title: string; items: { label: string; href: string }[] }) {
  return (
    <div>
      <p className="label font-bold text-faint">{title}</p>
      <ul className="mt-5 space-y-2.5 text-[0.98rem] font-bold">
        {items.map((n) => (
          <li key={n.label}><a href={n.href} className="text-ink/85 transition-colors hover:text-accent">{n.label}</a></li>
        ))}
      </ul>
    </div>
  );
}
