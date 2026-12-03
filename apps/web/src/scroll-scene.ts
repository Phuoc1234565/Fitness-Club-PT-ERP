// Observe the section, then move its children. Their transforms never feed back into its measurement.
const scenes = new Set<HTMLElement>();
let frame = 0;
let resize: ResizeObserver | undefined;
let preference: MediaQueryList | undefined;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function schedule() {
  if (frame || !preference?.matches) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const height = window.innerHeight;
    const measurements = Array.from(scenes, node => ({node, rect: node.getBoundingClientRect()}));
    for (const {node, rect} of measurements) {
      // Also finish the first/last frame after a fast scroll or a jump to an anchor.
      const enter = clamp((rect.top - height * .55) / (height * .45));
      const exit = clamp((64 - rect.top) / Math.max(1, Math.min(height, rect.height)));
      node.style.setProperty('--scene-enter', enter.toFixed(3));
      node.style.setProperty('--scene-exit', exit.toFixed(3));
    }
  });
}

export function scrollScene(node: HTMLElement | null) {
  if (!node) return;
  if (!scenes.size) {
    preference = matchMedia('(prefers-reduced-motion: no-preference)');
    preference.addEventListener('change', schedule);
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    resize = new ResizeObserver(schedule);
  }
  scenes.add(node);
  resize?.observe(node);
  schedule();
  return () => {
    scenes.delete(node);
    resize?.unobserve(node);
    if (scenes.size) return;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    preference?.removeEventListener('change', schedule);
    resize?.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
  };
}
