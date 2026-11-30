import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

/** Muted looping clip that only plays while on screen. */
export function Video({ src, poster, className = '' }: { src: string; poster: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { rootMargin: '200px' });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  return <video ref={ref} key={src} className={className} src={src} poster={poster} muted loop playsInline preload="metadata" aria-hidden />;
}

/** Primary button: dark pill inside an accent ring, with a detached arrow tile. */
export function Btn({ href, children, size = 'md' }: { href: string; children: ReactNode; size?: 'md' | 'lg' }) {
  const lg = size === 'lg';
  return (
    <a href={href} className="group inline-flex items-stretch rounded-[10px] p-[3px] ring-2 ring-accent transition-[box-shadow] duration-500 hover:shadow-[0_0_40px_-6px_var(--color-accent)]">
      <span className={`flex items-center rounded-[7px] bg-bg font-bold tracking-[-0.01em] text-ink transition-colors duration-300 group-hover:bg-card-2 ${lg ? 'px-6 py-3.5 text-lg' : 'px-4 py-2.5 text-[0.95rem]'}`}>{children}</span>
      <span className={`ml-[3px] grid place-items-center overflow-hidden rounded-[7px] bg-bg text-ink transition-colors duration-300 group-hover:bg-accent ${lg ? 'w-14' : 'w-10'}`}>
        <span className="relative block size-4 overflow-hidden">
          <ArrowRight size={16} className="absolute inset-0 transition-transform duration-500 ease-hp group-hover:translate-x-6" />
          <ArrowRight size={16} className="absolute inset-0 -translate-x-6 transition-transform duration-500 ease-hp group-hover:translate-x-0" />
        </span>
      </span>
    </a>
  );
}

export function TextLink({ href, children, external }: { href: string; children: ReactNode; external?: boolean }) {
  return (
    <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} className="group inline-flex items-center gap-2 text-[0.95rem] font-bold text-ink">
      <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-500 ease-hp group-hover:bg-[length:100%_1px]">{children}</span>
      <span className="grid size-5 place-items-center rounded-[4px] bg-ink text-bg transition-colors group-hover:bg-accent group-hover:text-white">
        {external ? <ArrowUpRight size={13} /> : <ArrowRight size={13} />}
      </span>
    </a>
  );
}

export function Pill({ children, tone = 'light' }: { children: ReactNode; tone?: 'light' | 'dark' }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[0.82rem] font-bold ${tone === 'light' ? 'bg-ink text-bg' : 'bg-card-2 text-ink'}`}>
      <span className="size-2 rounded-full bg-accent" />{children}
    </span>
  );
}

/** Three words spread across the full width — the reference's "THE FUTURE / OF / THE GRID" device. */
export function Spread({ words, className = '' }: { words: [string, string, string]; className?: string }) {
  return (
    <div className={`label flex justify-between font-bold text-dim ${className}`}>
      {words.map((w) => <span key={w}>{w}</span>)}
    </div>
  );
}

/** Title using the block-wipe reveal. */
export function Title({ as: Tag = 'h2', children, className = '', load }: { as?: 'h1' | 'h2' | 'p'; children: ReactNode; className?: string; load?: boolean }) {
  return <Tag data-reveal={load ? 'load' : ''} className={`opacity-0 ${className}`}>{children}</Tag>;
}

/** Technical figure caption, e.g. "FIG. 02 — Evaporator bay". */
export function Fig({ n, children, className = '' }: { n: string; children: ReactNode; className?: string }) {
  return (
    <span className={`label pointer-events-none inline-flex items-center gap-2 font-bold text-ink/80 ${className}`}>
      <span className="text-accent">Fig. {n}</span><span className="h-px w-5 bg-ink/40" />{children}
    </span>
  );
}
