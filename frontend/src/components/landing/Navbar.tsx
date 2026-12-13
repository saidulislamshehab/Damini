import { useState, useEffect } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { NAV_LINKS } from '../../data/landingData';
import { SquaredButton } from './SquaredButton';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOverDark, setIsOverDark] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 28);

      // Detect whether a dark (.sq-ink) section is currently behind the navbar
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
  }, []);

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
      {/* Hidden SVG optical refraction filter for iPhone-style Liquid Glass */}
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

      {/* Main bar: borderless & transparent at top; morphs into glossy Liquid Glass on scroll */}
      <div
        className={`relative flex h-16 items-center justify-between transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isScrolled ? 'px-4 sm:px-5' : 'px-0'
        }`}
        style={{
          color: isScrolled && isOverDark ? '#eeece7' : '#182113',
        }}
      >
        {/* Liquid Glass backdrop layer (fades in smoothly when scrolled) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-10 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isScrolled ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background: isOverDark
              ? 'linear-gradient(180deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.12) 100%), rgba(16, 16, 15, 0.56)'
              : 'linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0.06) 100%), rgba(245, 243, 240, 0.56)',
            backdropFilter: 'blur(18px) saturate(185%) brightness(1.06)',
            WebkitBackdropFilter: 'blur(18px) saturate(185%) brightness(1.06)',
            border: isOverDark
              ? '1px solid rgba(255, 255, 255, 0.22)'
              : '1px solid rgba(255, 255, 255, 0.55)',
            boxShadow: isOverDark
              ? 'inset 0 1px 0 rgba(255,255,255,0.3), inset 0 -1px 0 rgba(255,255,255,0.1), 0 12px 32px -12px rgba(0,0,0,0.45)'
              : 'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 0 rgba(24,33,19,0.08), 0 12px 30px -14px rgba(24,33,19,0.18)',
          }}
        />

        <div className="flex items-center gap-7 lg:gap-10">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.04em] text-current no-underline"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" aria-hidden="true" fill="none">
              <rect x="3" y="4" width="10" height="24" fill="currentColor" />
              <rect x="19" y="4" width="10" height="14" fill="currentColor" />
              <rect x="19" y="21" width="10" height="7" fill="#ff4500" />
            </svg>
            <span>DAMINI</span>
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((link) => {
              const isHighlighted = link.href === '#ai-explanations';
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-2 px-3 py-2 text-[15px] font-medium text-current/88 transition-colors duration-200 hover:text-current ${
                    isScrolled
                      ? isOverDark
                        ? 'hover:bg-white/10'
                        : 'hover:bg-[#182113]/8'
                      : 'hover:bg-[#182113]/6'
                  }`}
                >
                  {isHighlighted && (
                    <span className="h-2 w-2 shrink-0 bg-[#ff4500]" aria-hidden="true" />
                  )}
                  <span>{link.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative hidden sm:block">
            {/* Warm orange ambient halo matching Squared Media's right CTA */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-2 bg-[#ff4500]/25 blur-lg transition-opacity duration-500 ${
                isScrolled ? 'opacity-50' : 'opacity-85'
              }`}
            />
            <SquaredButton
              href="#showcase"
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
              isScrolled && isOverDark
                ? 'bg-white/12 text-white hover:bg-white/20'
                : 'bg-[#182113]/8 text-[#182113] hover:bg-[#182113]/15'
            }`}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Liquid Glass Drawer */}
      <div
        className={`fixed inset-x-4 top-[84px] bottom-4 z-40 flex flex-col justify-between border p-6 transition-all duration-300 lg:hidden ${
          menuOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-3 opacity-0'
        }`}
        style={{
          backgroundColor: 'rgba(245, 243, 240, 0.92)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          borderColor: 'rgba(24, 33, 19, 0.18)',
          color: '#182113',
        }}
        aria-hidden={!menuOpen}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col">
          {NAV_LINKS.map((link, i) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="flex items-center justify-between border-b border-[#182113]/15 py-4 font-display text-[26px] font-medium tracking-[-0.04em] text-[#182113] transition-colors hover:text-[#ff4500]"
            >
              <span>{link.label}</span>
              <span className="lab-mono text-[#182113]/50">0{i + 1}</span>
            </a>
          ))}
        </nav>

        <div className="space-y-4 pt-6">
          <SquaredButton
            href="#showcase"
            variant="flame"
            onClick={() => setMenuOpen(false)}
            className="w-full"
          >
            <span>Analyze Your Consumption</span>
            <ArrowRight className="h-4 w-4" />
          </SquaredButton>
          <p className="lab-mono text-[#182113]/60">
            Explainable AI for Bangladesh Households
          </p>
        </div>
      </div>
    </header>
  );
}
