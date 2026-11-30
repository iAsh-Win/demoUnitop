import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import mark from '../assets/mark.png';
import { COMPARE, JOURNEY } from '../content';
import { gsap, ScrollTrigger } from '../motion';
import { Pill, Title, Video } from '../components/ui';

/* Intro: mark + counter, then the curtain lifts off the hero. */
export function Loader() {
  const ref = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    document.documentElement.style.overflow = 'hidden';
    const o = { v: 0 };
    const tl = gsap.timeline({ onComplete: () => { document.documentElement.style.overflow = ''; setGone(true); } });
    tl.to(o, { v: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => { if (num.current) num.current.textContent = String(Math.round(o.v)).padStart(3, '0'); } })
      .to(ref.current!.querySelector('[data-bar]'), { scaleX: 1, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(ref.current!.querySelector('[data-inner]'), { autoAlpha: 0, y: -16, duration: 0.4, ease: 'power2.in' }, '+=0.1')
      .to(ref.current, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'hp' }, '-=0.05');
    return () => { tl.kill(); document.documentElement.style.overflow = ''; };
  }, []);
  if (gone) return null;
  return (
    <div ref={ref} className="fixed inset-0 z-[100] grid place-items-center bg-bg" style={{ clipPath: 'inset(0 0 0% 0)' }}>
      <div data-inner className="flex w-[min(80vw,320px)] flex-col items-center">
        <img src={mark} alt="" className="h-14 w-auto" />
        <div className="mt-8 h-px w-full bg-line"><div data-bar className="h-px origin-left scale-x-0 bg-accent" /></div>
        <div className="label mt-3 flex w-full justify-between font-bold text-dim"><span>Unitop Aquacare</span><span ref={num}>000</span></div>
      </div>
    </div>
  );
}

/* Pinned chapter scene (after LUSTRE): the stage stays put while chapters change underneath. */
export function Journey() {
  const section = useRef<HTMLElement>(null);
  const [i, setI] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: section.current, start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => {
        setI(Math.min(JOURNEY.length - 1, Math.floor(s.progress * JOURNEY.length)));
        if (bar.current) bar.current.style.transform = `scaleX(${s.progress})`;
      },
    });
    return () => st.kill();
  }, []);
  const c = JOURNEY[i];
  return (
    <section id="process" ref={section} className="relative bg-bg" style={{ height: `${JOURNEY.length * 90 + 10}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {JOURNEY.map((x, k) => (
          <div key={x.n} className={`absolute inset-0 transition-[opacity,transform] duration-[1.2s] ease-hp ${k === i ? 'scale-100 opacity-100' : 'scale-[1.06] opacity-0'}`}>
            <Video {...x.media} className="size-full" />
          </div>
        ))}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_11_12/0.92)_0%,rgb(10_11_12/0.6)_45%,rgb(10_11_12/0.15)_100%)] max-md:bg-bg/55" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-bg to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />

        <div className="wrap relative flex h-full flex-col justify-between pb-8 pt-28">
          <div className="flex items-center gap-4">
            <span className="label font-bold text-ink/70">{c.n} / {String(JOURNEY.length).padStart(2, '0')} · The ZLD journey</span>
            <span className="h-px w-40 bg-line"><span ref={bar} className="block h-px origin-left scale-x-0 bg-accent" /></span>
          </div>

          <div key={c.n} className="max-w-xl">
            <Pill>{c.name}</Pill>
            <h2 className="mt-6 text-[clamp(2.4rem,5vw,4.8rem)] leading-[0.98] tracking-[-0.04em] [animation:rise_.9s_var(--ease-hp)_both]">{c.title}</h2>
            <p className="mt-5 max-w-md text-[1.05rem] font-medium leading-snug text-ink/70 [animation:rise_.9s_.08s_var(--ease-hp)_both]">{c.body}</p>
            <div className="mt-8 flex gap-10 [animation:rise_.9s_.16s_var(--ease-hp)_both]">
              {c.stats.map(([v, l]) => (
                <div key={l}><div className="text-2xl font-bold tracking-tight">{v}</div><div className="label mt-1 font-bold text-dim">{l}</div></div>
              ))}
            </div>
          </div>

          <div className="flex items-end justify-between gap-6">
            <div className="label font-bold leading-relaxed text-dim">
              <div>{c.status[0]} <span className="text-ink">{c.status[1]}</span></div>
            </div>
            <ol className="hidden gap-1.5 md:flex">
              {JOURNEY.map((x, k) => (
                <li key={x.n} className={`label rounded-sm px-2 py-1 font-bold transition-colors duration-500 ${k === i ? 'bg-accent text-white' : 'bg-card/80 text-dim'}`}>{x.n} {x.name}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Two columns separated by dotted rules (after Oxide's on-prem vs cloud comparison). */
export function Compare() {
  const col = (side: typeof COMPARE.left, good: boolean) => (
    <div className="relative pl-6 md:pl-8">
      <span className="absolute inset-y-0 left-0 border-l border-dashed border-ink/25" />
      <h3 className={`text-2xl tracking-tight ${good ? 'text-ink' : 'text-ink/80'}`}>{side.title}</h3>
      <p className="mt-1 font-medium text-dim">{side.sub}</p>
      <ul className="mt-10 space-y-0">
        {side.rows.map((r, k) => (
          <li key={r} data-fade={k * 0.06} className="flex items-center gap-4 border-t border-line py-4 font-bold">
            <span className={`grid size-6 shrink-0 place-items-center rounded-[4px] ${good ? 'bg-accent text-white' : 'bg-card-2 text-dim'}`}>{good ? <Check size={14} /> : <X size={14} />}</span>
            <span className={good ? 'text-ink' : 'text-dim'}>{r}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="bg-bg pb-28 pt-8 md:pb-36">
      <div className="wrap">
        <Title className="max-w-[26ch] text-[clamp(1.9rem,3.4vw,3rem)] leading-[1.1]">
          For decades, industry had one option for effluent: treat it and let it go. Water left with it.
        </Title>
        <div className="mt-16 grid gap-12 md:grid-cols-2">
          {col(COMPARE.left, false)}
          {col(COMPARE.right, true)}
        </div>
      </div>
    </section>
  );
}

/* Spec grid with small live widgets (after Oxide) — an illustrative one-touch MIS readout.
   Everything sits at zero until the grid scrolls in, then boots up: bars fill, the gauge sweeps,
   effects count up one by one and the 24 h chart streams a new bar every couple of seconds. */
function useInView<T extends Element>(margin = '-15% 0px') {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: margin });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [margin]);
  return [ref, on] as const;
}

function useTicker(base: number, spread: number, ms = 1400) {
  const [v, setV] = useState(base);
  useEffect(() => { const t = setInterval(() => setV(base + (Math.random() - 0.5) * spread), ms); return () => clearInterval(t); }, [base, spread, ms]);
  return v;
}

/* Number that rolls up from 0 the first time it is shown, then eases between live values. */
function Roll({ v, on, digits = 1, delay = 0 }: { v: number; on: boolean; digits?: number; delay?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    if (!on) return;
    const first = shown.current === 0;
    const o = { v: shown.current };
    const tw = gsap.to(o, { v, duration: first ? 1.6 : 0.8, delay: first ? delay : 0, ease: 'power3.out',
      onUpdate: () => { shown.current = o.v; if (el.current) el.current.textContent = o.v.toFixed(digits); } });
    return () => { tw.kill(); };
  }, [v, on, digits, delay]);
  return <span ref={el} className="tabular-nums">{(0).toFixed(digits)}</span>;
}

function Scan({ on }: { on: boolean }) {
  return <span aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent ${on ? '[animation:scan_4.5s_var(--ease-hp)_infinite]' : 'opacity-0'}`} />;
}

const BAR_N = 30;
export function Operations() {
  const [grid, on] = useInView<HTMLDivElement>();
  const feed = useTicker(118, 4);
  const cond = useTicker(104, 3);
  const eco = useTicker(4.6, 0.12, 1800);
  const temps = [useTicker(96, 0.8), useTicker(84, 0.8), useTicker(72, 0.8), useTicker(61, 0.8)];
  const [bars, setBars] = useState(() => Array.from({ length: BAR_N }, (_, k) => ({ id: k, h: 0.35 + Math.random() * 0.6 })));
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setBars((b) => [...b.slice(1), { id: b[b.length - 1].id + 1, h: 0.35 + Math.random() * 0.6 }]), 2200);
    return () => clearInterval(t);
  }, [on]);

  const cell = 'group relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-lg bg-card p-5 ring-1 ring-white/[0.04] transition-[box-shadow,transform] duration-500 ease-hp hover:-translate-y-1 hover:ring-accent/40 hover:shadow-[0_30px_60px_-30px_rgb(27_160_226/0.45)]';
  const boot = (k: number) => ({
    style: { transitionDelay: `${k * 0.12}s` },
    className: `transition-[opacity,transform] duration-1000 ease-hp ${on ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`,
  });

  return (
    <section className="bg-bg pb-28">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Pill tone="dark">One-touch operation</Pill>
            <p className="mt-8 max-w-2xl text-[clamp(1.4rem,2.2vw,2rem)] font-bold leading-[1.2] tracking-[-0.02em]">
              Automated plants with real-time MIS. <span className="font-medium text-dim">Remote control, mobile and email alerts, and a single screen for every effect, pump and dryer.</span>
            </p>
          </div>
          <span className="label flex items-center gap-2 font-bold text-dim">
            <span className={`size-1.5 rounded-full transition-colors ${on ? 'animate-pulse bg-leaf' : 'bg-faint'}`} />
            {on ? 'Live · illustrative readout' : 'Connecting…'}
          </span>
        </div>

        <div ref={grid} className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div {...boot(0)}>
            <div className={cell}>
              <Scan on={on} />
              <span className="label font-bold text-dim">Flow · m³/h</span>
              <div className="space-y-4">
                {([['Feed', feed, 'bg-ink/70'], ['Condensate', cond, 'bg-accent']] as const).map(([l, v, c], k) => (
                  <div key={l}>
                    <div className="flex justify-between font-mono text-sm font-bold"><span className="text-dim">{l}</span><Roll v={v} on={on} delay={0.2 + k * 0.15} /></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card-2">
                      <div className={`h-full rounded-full ${c} transition-[width] duration-[1.4s] ease-hp`} style={{ width: on ? `${(v / 130) * 100}%` : '0%' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div {...boot(1)}>
            <div className={cell}>
              <Scan on={on} />
              <span className="label font-bold text-dim">Steam economy</span>
              <div className="flex items-end gap-3">
                <svg viewBox="0 0 120 64" className="w-28" aria-hidden>
                  <path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="var(--color-card-2)" strokeWidth="8" strokeLinecap="round" />
                  {Array.from({ length: 11 }, (_, k) => {
                    const a = Math.PI - (k / 10) * Math.PI;
                    return <line key={k} x1={60 + Math.cos(a) * 40} y1={60 - Math.sin(a) * 40} x2={60 + Math.cos(a) * 36} y2={60 - Math.sin(a) * 36} stroke="var(--color-faint)" strokeWidth="1" />;
                  })}
                  <path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray="157" strokeDashoffset={on ? 157 - (eco / 6) * 157 : 157} className="transition-[stroke-dashoffset] duration-[1.6s] ease-hp" />
                </svg>
                <div className="font-mono text-3xl font-bold"><Roll v={eco} on={on} digits={2} delay={0.3} /></div>
              </div>
              <span className="label font-bold text-faint">kg water / kg steam</span>
            </div>
          </div>

          <div {...boot(2)}>
            <div className={cell}>
              <Scan on={on} />
              <span className="label font-bold text-dim">Effects · °C</span>
              <ul className="space-y-2 font-mono text-sm font-bold">
                {temps.map((t, k) => (
                  <li key={k} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-dim">
                      <span className={`size-1.5 rounded-full transition-colors duration-500 ${on ? 'bg-leaf' : 'bg-faint'}`} style={{ transitionDelay: `${0.5 + k * 0.25}s` }} />Effect {k + 1}
                    </span>
                    <Roll v={t} on={on} delay={0.5 + k * 0.25} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div {...boot(3)}>
            <div className={cell}>
              <Scan on={on} />
              <span className="label font-bold text-dim">Condensate recovered · 24 h</span>
              <div className="flex h-16 items-end gap-[3px]">
                {bars.map((b, k) => (
                  <span key={b.id}
                    className={`flex-1 origin-bottom rounded-[1px] transition-[transform,background-color] duration-700 ease-hp ${k === bars.length - 1 ? 'bg-accent' : 'bg-ink/25 group-hover:bg-ink/40'}`}
                    style={{ height: `${b.h * 100}%`, transform: on ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: on && b.id < BAR_N ? `${0.3 + k * 0.03}s` : '0s' }} />
                ))}
              </div>
              <span className="label flex items-center gap-2 font-bold text-ink"><span className="size-1.5 animate-pulse rounded-full bg-leaf" />All systems normal</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
