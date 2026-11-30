import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import logo from '../assets/logo-nav.png';
import { MEDIA, NAV } from '../content';
import { Btn, Title, Video } from '../components/ui';

export function Nav() {
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setCompact(window.scrollY > 120);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4 pt-3">
      <nav className="flex items-stretch gap-1.5 text-[0.92rem]">
        <div className="flex items-center rounded-[10px] bg-[#0e0f10]/85 py-1.5 pl-3 pr-1.5 shadow-[0_10px_40px_-10px_rgb(0_0_0/0.8)] ring-1 ring-white/[0.07] backdrop-blur-xl">
          <a href="#top" className="mr-4 flex items-center" aria-label="Unitop Aquacare home">
            <img src={logo} alt="Unitop Aquacare" className="h-7 w-auto" />
          </a>
          <ul className={`hidden items-center overflow-hidden transition-[max-width,opacity] duration-700 ease-hp md:flex ${compact ? 'max-w-0 opacity-0' : 'max-w-[520px] opacity-100'}`}>
            {NAV.map((n) => (
              <li key={n.href}><a href={n.href} className="block whitespace-nowrap rounded-md px-3 py-2 font-bold text-ink/90 transition-colors hover:bg-white/[0.07] hover:text-white">{n.label}</a></li>
            ))}
          </ul>
          <span className={`mx-1 hidden h-5 w-px bg-white/15 md:block ${compact ? 'md:hidden' : ''}`} />
          <a href="https://unitopaquacare.com/" target="_blank" rel="noreferrer" className="hidden items-center gap-1 whitespace-nowrap rounded-md px-3 py-2 font-bold text-ink/90 hover:bg-white/[0.07] md:flex">Careers <ArrowUpRight size={13} /></a>
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-md text-ink hover:bg-white/[0.07] md:hidden" aria-label="Open menu"><Menu size={18} /></button>
        </div>
        <a href="#contact" className="group flex items-center gap-3 rounded-[10px] bg-[#0e0f10]/85 py-1.5 pl-4 pr-1.5 font-bold ring-1 ring-white/[0.07] backdrop-blur-xl">
          Contact
          <span className="grid size-8 place-items-center rounded-md bg-accent text-white transition-transform duration-500 ease-hp group-hover:translate-x-0.5"><ArrowRight size={16} /></span>
        </a>
      </nav>

      {open && (
        <div className="fixed inset-0 z-[60] bg-bg/97 backdrop-blur-xl md:hidden">
          <div className="flex items-center justify-between p-5">
            <img src={logo} alt="Unitop Aquacare" className="h-7" />
            <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-md ring-1 ring-line" aria-label="Close menu"><X size={18} /></button>
          </div>
          <ul className="px-5 pt-6">
            {[...NAV, { label: 'Contact', href: '#contact' }].map((n) => (
              <li key={n.href} className="border-b border-line"><a href={n.href} onClick={() => setOpen(false)} className="block py-5 text-4xl font-bold tracking-tight">{n.label}</a></li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}

const REEL = [
  { media: MEDIA.hero, label: 'Treatment basins' },
  { media: MEDIA.vessels, label: 'Process vessels' },
  { media: MEDIA.refinery, label: 'Refinery effluent' },
];
const SLIDE_MS = 7000;

export function Hero() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setActive((a) => (a + 1) % REEL.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <section id="top" data-hero className="relative h-[100svh] min-h-[680px] overflow-hidden bg-bg">
      {/* Cinematic reel: clips crossfade with a slow push-in; the frame insets into a card on scroll. */}
      <div data-hero-media className="absolute inset-0 overflow-hidden">
        {REEL.map((r, i) => (
          <div key={r.label} className={`absolute inset-0 transition-opacity duration-[1.6s] ease-hp ${i === active ? 'opacity-100' : 'opacity-0'}`}>
            <div className={`size-full ${i === active ? '[animation:push_8s_linear_both]' : ''}`}>
              <Video {...r.media} className="size-full" />
            </div>
          </div>
        ))}
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_11_12/0.95)_0%,rgb(10_11_12/0.55)_38%,rgb(10_11_12/0.15)_70%,rgb(10_11_12/0.45)_100%)]" />
        <div className="absolute inset-0 bg-black/20" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_100%,rgb(27_160_226/0.18),transparent_55%)]" />
      </div>

      <div data-hero-copy className="wrap relative flex h-full flex-col justify-end pb-28 md:pb-32">
        <Title as="h1" load className="text-[clamp(3.1rem,7.8vw,9rem)] leading-[0.88] tracking-[-0.055em] text-ink">
          Blue technology<br />for a green world.
        </Title>
        <div data-fade="2.7" className="mt-10 flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <p className="max-w-md text-[1.08rem] font-medium leading-relaxed text-ink/80">
            Evaporators, crystallizers and dryers that return industrial effluent as clean water and dry salt — engineered for zero liquid discharge since 1974.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#process" className="label font-bold text-ink/80 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-accent">See the process</a>
            <Btn href="#technology" size="lg">Explore technology</Btn>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-6 [animation:rise_1s_3s_var(--ease-hp)_both]">
        <div className="wrap grid grid-cols-3 gap-3 md:gap-6">
          {REEL.map((r, i) => (
            <button key={r.label} onClick={() => setActive(i)} className="group text-left" aria-label={`Show ${r.label}`} aria-pressed={i === active}>
              <span className="block h-[2px] overflow-hidden bg-white/15">
                <span key={i === active ? `on-${active}` : 'off'} className={`block h-full origin-left bg-accent ${i === active ? '[animation:fill_7s_linear_both]' : 'scale-x-0'}`} />
              </span>
              <span className={`label mt-3 block font-bold transition-colors duration-500 ${i === active ? 'text-ink' : 'text-ink/45 group-hover:text-ink/75'}`}>
                0{i + 1}<span className="hidden sm:inline"> &nbsp;{r.label}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
