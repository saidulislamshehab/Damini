import { useEffect, useRef } from 'react';
import { useScrollReveal } from '../../hooks/useScrollReveal';

interface HeroInteractiveTextProps {
  lines: { text: string; indent?: boolean }[];
  immediate?: boolean;
}

export function HeroInteractiveText({ lines, immediate = false }: HeroInteractiveTextProps) {
  const { ref: revealRef, isVisible } = useScrollReveal<HTMLSpanElement>();
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const active = immediate || isVisible;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (prefersReduced || !finePointer) return;

    const container = containerRef.current;
    if (!container) return;

    const chars = Array.from(container.querySelectorAll<HTMLElement>('[data-weight-char]'));
    const minWeight = 400;
    const maxWeight = 760;
    const radius = 320;
    let rafId = 0;
    let pointerX = -9999;
    let pointerY = -9999;

    const updateChars = () => {
      rafId = 0;
      for (const el of chars) {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(pointerX - cx, pointerY - cy);
        const factor = Math.max(0, 1 - dist / radius);
        const eased = factor * factor * (3 - 2 * factor);
        const wght = Math.round(minWeight + (maxWeight - minWeight) * eased);
        el.style.fontVariationSettings = `'wght' ${wght}`;
        el.style.fontWeight = String(wght);
        el.style.transform = eased > 0.02 ? `translateY(${(-3 * eased).toFixed(2)}px)` : 'none';
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!rafId) rafId = requestAnimationFrame(updateChars);
    };

    const onPointerLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
      if (!rafId) rafId = requestAnimationFrame(updateChars);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <span
      ref={(node) => {
        revealRef.current = node;
        containerRef.current = node;
      }}
      className="block"
    >
      <span className="sr-only">{lines.map((l) => l.text).join(' ')}</span>
      <span aria-hidden="true" className="block">
        {lines.map((lineObj, lineIdx) => (
          <span
            key={lineObj.text}
            className={`lab-line ${lineObj.indent ? 'md:pl-[0.75em]' : ''}`}
          >
            <span
              className={`lab-line__inner ${active ? 'is-in' : ''}`}
              style={{ transitionDelay: `${lineIdx * 115}ms` }}
            >
              {lineObj.text.split('').map((ch, idx) => {
                if (ch === ' ') {
                  return (
                    <span key={`${lineIdx}-sp-${idx}`} className="inline-block w-[0.26em]">
                      &nbsp;
                    </span>
                  );
                }
                return (
                  <span
                    key={`${lineIdx}-${idx}`}
                    data-weight-char="true"
                    className="inline-block transition-[transform] duration-200 ease-out will-change-[font-weight,transform]"
                    style={{ fontVariationSettings: "'wght' 400", fontWeight: 400 }}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
