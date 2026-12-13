import type { ReactNode } from 'react';
import { useScrollReveal } from '../../hooks/useScrollReveal';

interface SplitLinesProps {
  lines: string[];
  className?: string;
  immediate?: boolean;
}

export function SplitLines({ lines, className = '', immediate = false }: SplitLinesProps) {
  const { ref, isVisible } = useScrollReveal<HTMLSpanElement>();
  const active = immediate || isVisible;

  return (
    <span ref={ref} className={`block ${className}`}>
      <span className="sr-only">{lines.join(' ')}</span>
      <span aria-hidden="true" className="block">
        {lines.map((line, i) => (
          <span key={line} className="lab-line">
            <span
              className={`lab-line__inner ${active ? 'is-in' : ''}`}
              style={{ transitionDelay: `${i * 110}ms` }}
            >
              {line}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

interface HighlightMarkerProps {
  children: ReactNode;
  textClassName?: string;
}

export function HighlightMarker({ children, textClassName = 'text-white' }: HighlightMarkerProps) {
  const { ref, isVisible } = useScrollReveal<HTMLSpanElement>();

  return (
    <span
      ref={ref}
      className={`highlight-marker-wrap ${textClassName} ${isVisible ? 'is-in' : ''}`}
    >
      <span className="highlight-marker-bar" aria-hidden="true" />
      {children}
    </span>
  );
}
