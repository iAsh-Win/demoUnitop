import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import { Observer } from 'gsap/Observer';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, Observer);

// Same timing system as the reference: one ease, two durations.
CustomEase.create('hp', '0.16, 0.64, 0.32, 1');
export const T = { ease: 'hp', dur1: 1, dur2: 0.5 };

export function initMotion(root: HTMLElement) {
  const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -40 } });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (t: number) => lenis.raf(t * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  if (import.meta.env.DEV) (window as unknown as { __lenis: Lenis }).__lenis = lenis;

  const splits: SplitText[] = [];
  const tickers: gsap.TickerCallback[] = [];
  const ctx = gsap.context(() => {
    /* Title reveal: each line is masked, an accent block sweeps in from the left with the
       text, then slides off to the right, uncovering the line. */
    root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      const split = SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'line',
        autoSplit: true,
        onSplit(s) {
          const blocks: HTMLElement[] = [];
          const inners: HTMLElement[] = [];
          s.masks.forEach((mask) => {
            mask.classList.add('line-mask');
            const r = document.createElement('div');
            const i = document.createElement('div');
            r.className = 'rectangle';
            r.append(i);
            mask.append(r);
            blocks.push(r);
            inners.push(i);
          });
          gsap.set(s.lines, { clipPath: 'inset(0 100% 0 0)' });
          gsap.set(blocks, { clipPath: 'inset(0 100% 0 0)' });
          gsap.set(inners, { clipPath: 'inset(0 0% 0 0%)' });
          el.style.opacity = '1';
          const tl = gsap.timeline({
            scrollTrigger: { trigger: el, start: el.dataset.reveal === 'load' ? 'top bottom' : 'top 85%' },
            defaults: { duration: T.dur1, ease: T.ease },
            delay: el.dataset.reveal === 'load' ? 2.3 : 0, // after the intro loader
          });
          tl.to(s.lines, { clipPath: 'inset(0 0% 0 0)', stagger: 0.1 }, 0)
            .to(blocks, { clipPath: 'inset(0 0% 0 0)', stagger: 0.1 }, 0)
            .to(inners, { clipPath: 'inset(0 0% 0 100%)', stagger: 0.1 }, 0.267);
          return tl;
        },
      });
      splits.push(split);
    });

    /* Soft rise for supporting copy and media. */
    root.querySelectorAll<HTMLElement>('[data-fade]').forEach((el) => {
      gsap.from(el, {
        autoAlpha: 0, y: 24, duration: T.dur1, ease: T.ease,
        delay: Number(el.dataset.fade) || 0,
        scrollTrigger: { trigger: el, start: 'top 90%' },
      });
    });

    /* Counters */
    root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count);
      const from = to > 1900 ? to - 50 : 0;
      const o = { v: from };
      gsap.to(o, {
        v: to, duration: 2, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%' },
        onUpdate: () => { el.textContent = Math.round(o.v).toString(); },
      });
    });

    /* Draggable ticker: drifts on its own, follows pointer drag with easing. */
    root.querySelectorAll<HTMLElement>('[data-ticker]').forEach((el) => {
      const half = () => el.scrollWidth / 2;
      let x = 0;
      const speed = Number(el.dataset.ticker) || 40;
      const to = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
      Observer.create({ target: el, type: 'pointer,touch', onDrag: (o) => { x += o.deltaX; } });
      const step: gsap.TickerCallback = (_, dt) => {
        x -= (dt / 1000) * speed;
        const w = half();
        if (x < -w) x += w;
        if (x > 0) x -= w;
        to(x);
      };
      gsap.ticker.add(step);
      tickers.push(step);
    });

    /* Hero video drifts and the title lifts away as you leave. */
    const hero = root.querySelector<HTMLElement>('[data-hero]');
    if (hero) {
      gsap.fromTo(hero.querySelector('[data-hero-media]'), { clipPath: 'inset(0% 0% 0% 0% round 0px)' }, {
        clipPath: 'inset(6% 2.5% 0% 2.5% round 20px)', ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.to(hero.querySelector('[data-hero-copy]'), { yPercent: -30, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '70% top', scrub: true } });
    }

    /* Hairline rules that draw in from the left. */
    root.querySelectorAll<HTMLElement>('[data-draw]').forEach((el) => {
      gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: T.ease, delay: Number(el.dataset.draw) || 0, scrollTrigger: { trigger: el, start: 'top 90%' } });
    });

    /* Year ruler: the baseline fills and each year's tick lights up as it is scrolled past. */
    root.querySelectorAll<HTMLElement>('[data-timeline]').forEach((el) => {
      const ticks = el.querySelectorAll('[data-tick]');
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 90%', end: 'bottom 55%', scrub: 0.6 } });
      tl.fromTo(el.querySelector('[data-timeline-fill]'), { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: ticks.length * 0.02 }, 0)
        .to(ticks, { backgroundColor: '#1ba0e2', ease: 'none', duration: 0.02, stagger: 0.02 }, 0);
    });

    /* Footer wordmark rises out of the page edge. */
    const wm = root.querySelector<HTMLElement>('[data-wordmark-wrap]');
    if (wm) gsap.fromTo(wm.querySelector('[data-wordmark]'), { yPercent: 35 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: wm, start: 'top bottom', end: 'bottom bottom', scrub: true } });

    /* Media frames open from a clipped inset as they enter. */
    root.querySelectorAll<HTMLElement>('[data-clip]').forEach((el) => {
      gsap.fromTo(el, { clipPath: 'inset(12% 12% 12% 12% round 8px)' }, {
        clipPath: 'inset(0% 0% 0% 0% round 8px)', duration: 1.4, ease: T.ease,
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });
  }, root);

  return () => {
    ctx.revert();
    splits.forEach((s) => s.revert());
    gsap.ticker.remove(tick);
    tickers.forEach((t) => gsap.ticker.remove(t));
    lenis.destroy();
  };
}

export { gsap, ScrollTrigger };
