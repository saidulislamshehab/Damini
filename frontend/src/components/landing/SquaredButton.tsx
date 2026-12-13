import { useRef, type ReactNode, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';

type ButtonVariant = 'ink' | 'outline' | 'flame' | 'outline-light';

interface SquaredButtonProps {
  variant?: ButtonVariant;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function SquaredButton({
  variant = 'ink',
  href,
  onClick,
  type = 'button',
  disabled = false,
  className = '',
  children,
}: SquaredButtonProps) {
  const circleRef = useRef<HTMLSpanElement | null>(null);

  const updateOrigin = (e: MouseEvent<HTMLElement>) => {
    const circle = circleRef.current;
    if (!circle) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    circle.style.left = `${x}%`;
    circle.style.top = `${y}%`;
  };

  const inner = (
    <>
      <span className="button-046__bg" aria-hidden="true" />
      <span className="button-046__bg-circle" aria-hidden="true">
        <span
          ref={circleRef}
          className="button-046__circle"
          style={{ left: '50%', top: '50%' }}
        />
      </span>
      <span className="button-046__inner">{children}</span>
    </>
  );

  if (href) {
    const isInternalRoute = href.startsWith('/');
    if (isInternalRoute) {
      return (
        <Link
          to={href}
          data-variant={variant}
          onMouseEnter={updateOrigin}
          onMouseMove={updateOrigin}
          onClick={onClick}
          className={`button-046 ${className}`}
        >
          {inner}
        </Link>
      );
    }

    return (
      <a
        href={href}
        data-variant={variant}
        onMouseEnter={updateOrigin}
        onMouseMove={updateOrigin}
        onClick={onClick}
        className={`button-046 ${className}`}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      data-variant={variant}
      onMouseEnter={updateOrigin}
      onMouseMove={updateOrigin}
      onClick={onClick}
      className={`button-046 ${disabled ? 'cursor-not-allowed opacity-65' : ''} ${className}`}
    >
      {inner}
    </button>
  );
}
