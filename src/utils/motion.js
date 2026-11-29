import { useEffect, useRef, useState } from 'react';

export function prefersReducedMotion() {
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Animates a number from its previous value to `target` (from 0 on first mount)
// with an ease-out curve. Returns the target immediately under reduced motion.
export function useCountUp(target, duration = 700) {
  const safeTarget = Number.isFinite(Number(target)) ? Number(target) : 0;
  const [value, setValue] = useState(() => (prefersReducedMotion() ? safeTarget : 0));
  const shownRef = useRef(value);

  useEffect(() => {
    if (prefersReducedMotion() || duration <= 0) {
      shownRef.current = safeTarget;
      setValue(safeTarget);
      return undefined;
    }
    const from = shownRef.current;
    if (from === safeTarget) return undefined;

    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t === 1 ? safeTarget : from + (safeTarget - from) * eased;
      shownRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [safeTarget, duration]);

  return value;
}

const CONFETTI_COLORS = ['#00c896', '#f59e0b', '#3b82f6', '#ef4444', '#a855f7', '#facc15'];

// One-off confetti burst for "debt fully paid" moments. Pure DOM, cleans itself up.
export function celebrate() {
  if (prefersReducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 30; i += 1) {
    const piece = document.createElement('span');
    const angle = Math.random() * Math.PI * 2;
    const distance = 80 + Math.random() * 150;
    piece.style.setProperty('--x', `${Math.round(Math.cos(angle) * distance)}px`);
    piece.style.setProperty('--y', `${Math.round(Math.sin(angle) * distance - 70)}px`);
    piece.style.setProperty('--r', `${Math.round(Math.random() * 720 - 360)}deg`);
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.animationDelay = `${Math.round(Math.random() * 90)}ms`;
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1500);
}
