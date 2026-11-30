import { useState } from 'react';
import { CERTS, FEATURES, MEDIA, TECHNOLOGIES } from '../content';
import { Btn, Fig, Pill, TextLink, Title, Video } from '../components/ui';

/* Layout of the reference's News block: featured media left, a list of rows right. */
export function Technology() {
  const [active, setActive] = useState(0);
  const t = TECHNOLOGIES[active];
  return (
    <section id="technology" className="bg-bg pb-28 pt-32 md:pt-40">
      <div className="wrap">
        <Title className="text-[clamp(2.6rem,5vw,4.6rem)] leading-none">Technology</Title>
        <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div data-fade className="relative aspect-[4/3] overflow-hidden rounded-lg bg-card lg:aspect-auto lg:min-h-[480px]">
            {TECHNOLOGIES.map((x, i) => (
              <div key={x.code} className={`absolute inset-0 transition-opacity duration-700 ease-hp ${i === active ? 'opacity-100' : 'opacity-0'}`}>
                <Video {...x.media} className="size-full" />
              </div>
            ))}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-5 pt-24 md:p-6 md:pt-28">
              <span className="label rounded-sm bg-accent px-1.5 py-0.5 font-bold text-white">{t.code}</span>
              <p key={t.code} className="mt-3 max-w-md text-[1.05rem] font-medium leading-snug text-ink/90 [animation:rise_.6s_var(--ease-hp)_both]">{t.body}</p>
            </div>
          </div>
          <ul data-fade className="flex flex-col">
            {TECHNOLOGIES.map((x, i) => {
              const on = i === active;
              return (
                <li key={x.code}>
                  <button
                    onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)}
                    className={`flex w-full items-center gap-5 rounded-lg px-4 py-5 text-left transition-colors duration-300 md:px-6 ${on ? 'bg-card' : 'hover:bg-card/60'}`}
                  >
                    <span className={`label w-[4.6rem] shrink-0 rounded-sm px-1.5 py-0.5 text-center font-bold transition-colors ${on ? 'bg-accent text-white' : 'bg-ink text-bg'}`}>{x.code}</span>
                    <span className={`text-[clamp(1rem,1.5vw,1.3rem)] font-bold tracking-[-0.02em] transition-colors ${on ? 'text-ink' : 'text-ink/60'}`}>{x.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* Framed statement, then four points beside a framed video with a ticker. */
export function Statement() {
  return (
    <section id="company" className="bg-bg pb-28">
      <div className="wrap">
        <div className="border-x border-t border-line px-5 py-20 md:px-16 md:py-28">
          <Title className="mx-auto max-w-[24ch] text-center text-[clamp(2rem,4.4vw,4rem)] leading-[1.05]">
            Clean water is no longer a nice to have. <span className="text-dim">It is the licence to keep growing.</span>
          </Title>
        </div>
        <div className="grid grid-cols-1 border border-line md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="flex flex-col justify-between gap-12 p-6 md:p-10">
            <ul className="space-y-8">
              {FEATURES.map((f, i) => (
                <li key={f.title} data-fade={i * 0.08} className="max-w-md">
                  <p className="flex gap-3 text-[1.05rem] font-bold leading-snug">
                    <span className="label translate-y-[3px] font-bold text-accent">0{i + 1}</span>
                    {f.title}
                  </p>
                  <p className="mt-1.5 pl-8 text-[1rem] font-medium leading-snug text-dim">{f.body}</p>
                </li>
              ))}
            </ul>
            <div data-fade><Btn href="#contact">Start here</Btn></div>
          </div>
          <div className="relative flex min-h-[420px] min-w-0 flex-col border-t border-line md:border-l md:border-t-0">
            <div data-clip className="relative flex-1 overflow-hidden">
              <Video {...MEDIA.drop} className="absolute inset-0 size-full" />
              <Fig n="02" className="absolute left-4 top-4">Condensate, recovered</Fig>
            </div>
            <div className="min-w-0 overflow-hidden border-t border-line bg-ink py-2 text-bg">
              <div data-ticker="45" className="ticker cursor-grab select-none active:cursor-grabbing">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="label whitespace-nowrap px-3 text-[0.8rem] font-bold">Recover water. Recover salt. Recover value. &nbsp;·</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-20 text-[1.05rem] font-bold">Certified to build anywhere. <span className="font-medium text-dim">Plants shipped to Europe, Eurasia and the Americas.</span></p>
        <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {CERTS.map(([c, scope], i) => (
            <li key={c} data-fade={i * 0.05} className="group flex flex-col justify-between gap-8 bg-bg p-5 transition-colors duration-300 hover:bg-card">
              <span className="label font-bold text-faint transition-colors group-hover:text-accent">{scope}</span>
              <span className="text-[1.1rem] font-bold tracking-[-0.02em]">{c}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* The reference's drone block: label, two-tone copy, wide cut-out media. */
export function Manufacturing() {
  return (
    <section className="bg-bg py-28">
      <div className="wrap grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div data-fade>
          <Pill>Manufacturing</Pill>
          <p className="mt-10 max-w-md text-[clamp(1.3rem,1.9vw,1.75rem)] font-bold leading-[1.2] tracking-[-0.02em]">
            Designed, fabricated and tested in-house <span className="font-medium text-dim">across 90,000 sq ft in Thane and Gujarat — up to ten evaporation plants every month.</span>
          </p>
          <div className="mt-10"><TextLink href="#contact">Plan a factory visit</TextLink></div>
        </div>
        <div data-clip className="relative aspect-[16/9] overflow-hidden rounded-lg">
          <Video {...MEDIA.welding} className="absolute inset-0 size-full" />
          <Fig n="04" className="absolute left-4 top-4">Fabrication, Thane</Fig>
        </div>
      </div>
    </section>
  );
}
