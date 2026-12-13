import { useRef, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useParallax } from '../../hooks/useParallax';
import { useScrollReveal } from '../../hooks/useScrollReveal';

interface MediaShowcaseCardProps {
  src: string;
  alt: string;
  title: string;
  meta: string;
  pills: string[];
  cursorLabel?: string;
  aspectClass?: string;
  href?: string;
  className?: string;
}

export function MediaShowcaseCard({
  src,
  alt,
  title,
  meta,
  pills,
  cursorLabel = 'INSPECT',
  aspectClass = 'aspect-[16/10]',
  href = '#showcase',
  className = '',
}: MediaShowcaseCardProps) {
  const { containerRef, offsetY } = useParallax<HTMLDivElement>(28);
  const { ref: revealRef, isVisible } = useScrollReveal<HTMLAnchorElement>();
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const cursor = cursorRef.current;
    if (!cursor) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
  };

  return (
    <Link ref={revealRef} to={href} className={`case-card group ${className}`}>
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        className={`case-card__media reveal-media ${isVisible ? 'is-visible' : ''} ${aspectClass}`}
      >
        <div
          className="case-card__parallax"
          style={{ transform: `translate3d(0, ${offsetY.toFixed(1)}px, 0)` }}
        >
          <img src={src} alt={alt} loading="lazy" decoding="async" className="case-card__img" />
        </div>

        {/* Bottom-right pills matching Squared Media's .case-card__pills */}
        <ul className="case-card__pills">
          {pills.map((pill) => (
            <li
              key={pill}
              className="border border-[var(--line)] bg-[var(--color-surface)]/92 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--color-fg)]"
            >
              {pill}
            </li>
          ))}
        </ul>

        {/* Custom floating cursor label matching Squared Media's .case-card__cursor */}
        <span ref={cursorRef} className="case-card__cursor" aria-hidden="true">
          <span>{cursorLabel}</span>
          <span className="text-[#ff4500]">&rarr;</span>
        </span>
      </div>

      <div className="flex flex-col gap-1 pt-1">
        <h3 className="m-0 font-display text-[clamp(20px,2.1vw,32px)] font-bold uppercase leading-[1.05] tracking-[-0.04em] text-[var(--color-fg)] transition-colors group-hover:text-[#ff4500]">
          {title}
        </h3>
        <span className="lab-mono text-[var(--color-fg-dim)]">{meta}</span>
      </div>
    </Link>
  );
}
