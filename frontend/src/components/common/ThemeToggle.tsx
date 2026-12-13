import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/themeStore';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 border border-[var(--line-strong)] bg-[var(--color-surface)]/80 font-mono text-[11px] uppercase tracking-[0.12em] text-current transition-colors hover:border-[#ff4500] hover:text-[#ff4500] ${
        compact ? 'h-9 w-9 p-0' : 'px-3 py-2'
      } ${className}`}
    >
      {isDark ? <Sun className="h-3.5 w-3.5 shrink-0" /> : <Moon className="h-3.5 w-3.5 shrink-0" />}
      {!compact && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
