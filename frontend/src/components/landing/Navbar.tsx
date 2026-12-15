import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { NAV_LINKS } from '../../data/landingData';
import { SquaredButton } from './SquaredButton';
import { ThemeToggle } from '../common/ThemeToggle';
import { useWorkspace } from '../../context/workspaceStore';
import { useTheme } from '../../context/themeStore';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOverDark, setIsOverDark] = useState(false);
  const { pathname } = useLocation();
  const { user } = useWorkspace();
  const { theme } = useTheme();
  const useLightText = theme === 'dark' || (isScrolled && isOverDark);
  const useDarkGlass = theme === 'dark' || isOverDark;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 28);

      const darkSections = document.querySelectorAll('.sq-ink');
      let overDark = false;
      const navMidY = 46;
      for (const sec of darkSections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= navMidY && rect.bottom >= navMidY) {
          overDark = true;
          break;
        }
      }
      setIsOverDark(overDark);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <header
      className="fixed inset-x-4 top-3 z-50 sm:inset-x-6 lg:inset-x-10"
      data-scrolled={isScrolled}
      data-over-dark={isOverDark}
    >
      <svg width="0" height="0" aria-hidden="true" className="pointer-events-none absolute">
        <defs>
          <filter id="damini-liquid-glass" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.014 0.04"
              numOctaves="2"
              seed="4"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        className={`relative flex h-16 items-center justify-between transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isScrolled ? 'px-4 sm:px-5' : 'px-0'
        }`}
        style={{
          color: useLightText ? '#eeece7' : '#182113',
        }}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-10 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isScrolled ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background: useDarkGlass
              ? 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.22) 100%), rgba(18, 18, 18, 0.78)'
              : 'linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0.06) 100%), rgba(245, 243, 240, 0.56)',
            backdropFilter: 'blur(18px) saturate(185%) brightness(1.06)',
            WebkitBackdropFilter: 'blur(18px) saturate(185%) brightness(1.06)',
            border: useDarkGlass
              ? '1px solid rgba(255, 255, 255, 0.2)'
              : '1px solid rgba(255, 255, 255, 0.55)',
            boxShadow: useDarkGlass
              ? 'inset 0 1px 0 rgba(255,255,255,0.24), inset 0 -1px 0 rgba(255,255,255,0.08), 0 12px 32px -12px rgba(0,0,0,0.55)'
              : 'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 0 rgba(24,33,19,0.08), 0 12px 30px -14px rgba(24,33,19,0.18)',
          }}
        />

        <div className="flex items-center gap-7 lg:gap-10">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.04em] text-current no-underline"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" aria-hidden="true" fill="none">
              <rect x="3" y="4" width="10" height="24" fill="currentColor" />
              <rect x="19" y="4" width="10" height="14" fill="currentColor" />
              <rect x="19" y="21" width="10" height="7" fill="#ff4500" />
            </svg>
            <span>DAMINI</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => {
              const isHighlighted = link.href === '/#ai-explanations';
              const isAboutActive = link.href === '/about' && pathname === '/about';
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`flex items-center gap-2 px-3 py-2 text-[15px] font-medium transition-colors duration-200 hover:text-current ${
                    isAboutActive ? 'text-[#ff4500]' : 'text-current/88'
                  } ${
                    useDarkGlass ? 'hover:bg-white/10' : 'hover:bg-[#182113]/8'
                  }`}
                >
                  {isHighlighted && (
                    <span className="h-2 w-2 shrink-0 bg-[#ff4500]" aria-hidden="true" />
                  )}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle compact />

          <Link
            to={user ? '/dashboard' : '/login'}
            className="hidden px-2.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-current/80 no-underline transition-colors hover:text-[#ff4500] sm:inline-block"
          >
            {user ? 'Dashboard' : 'Sign In'}
          </Link>

          <div className="relative hidden sm:block">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-2 bg-[#ff4500]/25 blur-lg transition-opacity duration-500 ${
                isScrolled ? 'opacity-50' : 'opacity-85'
              }`}
            />
            <SquaredButton
              href="/analyze"
              variant="flame"
              className="relative [--button-046-padding:0.78em_1.15em]"
            >
              <span className="text-[14px]">Analyze Your Consumption</span>
            </SquaredButton>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`flex h-11 w-11 items-center justify-center transition-colors lg:hidden ${
              useLightText
                ? 'bg-white/12 text-[#eeece7] hover:bg-white/20'
                : 'bg-[#182113]/8 text-[#182113] hover:bg-[#182113]/15'
            }`}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        className={`fixed inset-x-4 top-[84px] bottom-4 z-40 flex flex-col justify-between border p-6 transition-all duration-300 lg:hidden ${
          menuOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-3 opacity-0'
        }`}
        style={{
          backgroundColor: theme === 'dark' ? 'rgba(13, 14, 12, 0.96)' : 'rgba(245, 243, 240, 0.94)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          borderColor: 'var(--line)',
          color: 'var(--color-fg)',
        }}
        aria-hidden={!menuOpen}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col">
          {NAV_LINKS.map((link, i) => (
            <Link
              key={link.href}
              to={link.href}
              onClick={() => setMenuOpen(false)}
              className="flex items-center justify-between border-b border-[var(--line)] py-4 font-display text-[26px] font-medium tracking-[-0.04em] text-[var(--color-fg)] transition-colors hover:text-[#ff4500]"
            >
              <span>{link.label}</span>
              <span className="lab-mono text-[var(--color-fg-dim)]">0{i + 1}</span>
            </Link>
          ))}
        </nav>

        <div className="space-y-3 pt-6">
          <div className="flex items-center justify-between border border-[var(--line)] px-3 py-2">
            <span className="lab-mono text-[var(--color-fg-dim)]">APPEARANCE</span>
            <ThemeToggle />
          </div>
          <SquaredButton
            href={user ? '/dashboard' : '/login'}
            variant="outline"
            onClick={() => setMenuOpen(false)}
            className="w-full"
          >
            <span>{user ? 'Open Dashboard' : 'Sign In'}</span>
          </SquaredButton>
          <SquaredButton
            href="/analyze"
            variant="flame"
            onClick={() => setMenuOpen(false)}
            className="w-full"
          >
            <span>Analyze Your Consumption</span>
            <ArrowRight className="h-4 w-4" />
          </SquaredButton>
          <p className="lab-mono text-[var(--color-fg-dim)]">
            Explainable AI for Bangladesh Households
          </p>
        </div>
      </div>
    </header>
  );
}
