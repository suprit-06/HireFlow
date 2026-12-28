'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export default function PageTransition({ children }: {children: ReactNode}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current!;
    if (!container.querySelector('.reveal, .preview-shell') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(max-width: 850px)').matches) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
      container.querySelectorAll('.reveal').forEach(el => observer.observe(el));
      return () => observer.disconnect();
    }
    let disposed = false;
    let cleanup: (() => void) | undefined;
    async function start() {
      const [{gsap}, {ScrollTrigger}] = await Promise.all([import('gsap'),import('gsap/ScrollTrigger')]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', () => {
        container.querySelectorAll('.reveal').forEach(element => {
          if (element.getBoundingClientRect().top < window.innerHeight) return;
          gsap.from(element, {
            y: 22, opacity: 0, duration: .65, ease: 'power2.out', clearProps:'transform,opacity',
            scrollTrigger: { trigger:element, start:'top 96%', once:true },
          });
        });
      });
      media.add('(min-width: 851px) and (prefers-reduced-motion: no-preference)', () => {
        const preview = container.querySelector('.preview-shell');
        if (preview) gsap.from(preview, {
          rotateX: 3, transformOrigin: '50% 0%', ease:'none',
          scrollTrigger: { trigger:preview, start:'top bottom', end:'top 25%', scrub:.45 },
        });
        const light = container.querySelector('.rays');
        if (light) gsap.to(light, {
          yPercent:14, ease:'none',
          scrollTrigger:{trigger:container, start:'top top', end:'+=650',scrub:true},
        });
      });
      cleanup = () => media.revert();
    }
    start().catch(() => { /* Content stays visible if the animation chunk is unavailable. */ });
    return () => {disposed = true; cleanup?.();};
  }, []);
  return <div ref={root} className="route-frame">{children}</div>;
}
