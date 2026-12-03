import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import './interactive-motion.css';

/** Follow the pointer on decorative surfaces without rerendering their contents. */
export function PointerLight() {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let surface: HTMLElement | null = null;
    let frame = 0;
    let x = 0, y = 0;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (surface) delete surface.dataset.lit;
      surface = null;
    }
    function paint() {
      frame = 0;
      if (!surface) return;
      const box = surface.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const horizontal = Math.min(1, Math.max(0, (x - box.left) / box.width));
      const vertical = Math.min(1, Math.max(0, (y - box.top) / box.height));
      surface.style.setProperty('--light-x', (100 * horizontal).toFixed(1) + '%');
      surface.style.setProperty('--light-y', (100 * vertical).toFixed(1) + '%');
      surface.style.setProperty('--cursor-x', (2 * horizontal - 1).toFixed(3));
      surface.style.setProperty('--cursor-y', (2 * vertical - 1).toFixed(3));
      surface.dataset.lit = '';
    }
    function move(event: PointerEvent) {
      const target = event.pointerType !== 'touch' && event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-light]') : null;
      if (target !== surface) clear();
      if (!target) return;
      surface = target;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function update() {
      clear();
      document.removeEventListener('pointermove', move);
      if (preference.matches) document.addEventListener('pointermove', move, {passive: true});
    }
    update();
    preference.addEventListener('change', update);
    document.documentElement.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      document.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', clear);
      window.removeEventListener('blur', clear);
      preference.removeEventListener('change', update);
    };
  }, []);
  return null;
}

/** Animate the new selection from the previous link's position. Both links stay clickable. */
export function useNavGlide() {
  const nav = useRef<HTMLElement>(null);
  const previous = useRef<HTMLAnchorElement | null>(null);
  const {pathname} = useLocation();
  useLayoutEffect(() => {
    const link = nav.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]') ?? null;
    const old = previous.current;
    previous.current = link;
    if (!old?.isConnected || !link || old === link || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const from = old.getBoundingClientRect(), to = link.getBoundingClientRect();
    if (!from.width || !to.width || !from.height || !to.height) return;
    const flight = link.querySelector('.club-nav-ink')?.animate([
      {transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`},
      {transform: 'none'},
    ], {duration: 300, easing: 'cubic-bezier(.2,.8,.25,1)'});
    return () => flight?.cancel();
  }, [pathname]);
  return nav;
}

export function ActivityTrail() {
  const line = 'M0 48 H100 Q110 48 116 43 L137 28 L155 62 L180 7 L206 77 L228 39 L241 48 H386 Q396 48 404 42 L419 32 L432 57 L448 22 L463 48 H600';
  return <svg className="club-trail" viewBox="0 0 600 84" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path className="club-trail-base" d={line} />
    <path className="club-trail-tip" d={line} pathLength="1" />
  </svg>;
}
