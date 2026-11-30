import { useEffect, useRef } from 'react';
import { initMotion } from './motion';
import { Hero, Nav } from './sections/Top';
import { Manufacturing, Statement, Technology } from './sections/Middle';
import { Compare, Journey, Loader, Operations } from './sections/Extra';
import { Contact, Footer, Industries, Numbers, Quote } from './sections/Bottom';

export function App() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Wait for web fonts so line splits measure the final glyph widths.
    let cleanup = () => {};
    let alive = true;
    document.fonts.ready.then(() => { if (alive) cleanup = initMotion(root.current!); });
    return () => { alive = false; cleanup(); };
  }, []);
  return (
    <div ref={root}>
      <Loader />
      <div aria-hidden className="grain" />
      <Nav />
      <main>
        <Hero />
        <Technology />
        <Statement />
        <Compare />
        <Journey />
        <Manufacturing />
        <Operations />
        <Numbers />
        <Industries />
        <Quote />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
