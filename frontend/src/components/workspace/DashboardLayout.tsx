import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileUp,
  FileBarChart2,
  CalendarRange,
  Gauge,
  ShieldCheck,
  Network,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useWorkspace } from '../../context/workspaceStore';
import { HeroInteractiveText } from '../landing/HeroInteractiveText';
import { SquaredButton } from '../landing/SquaredButton';
import { ThemeToggle } from '../common/ThemeToggle';
import { ToastShelf } from './WorkspaceUi';

interface DashboardLayoutProps {
  eyebrow: string;
  titleLines: { text: string; indent?: boolean }[];
  subtitle: string;
  children: ReactNode;
}

export function DashboardLayout({
  eyebrow,
  titleLines,
  subtitle,
  children,
}: DashboardLayoutProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    user,
    authLoading,
    isNeonBacked,
    realtimeStatus,
    logout,
    reports,
    intervals,
    meters,
    unreadCount,
    toasts,
    dismissToast,
  } = useWorkspace();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Lock background scroll and support Escape key while mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  if (isNeonBacked && authLoading && !user) {
    return (
      <div className="dashboard-theme flex min-h-screen items-center justify-center bg-[var(--color-base)] text-[var(--color-fg)]">
        <div className="border border-[var(--line)] bg-[var(--color-surface)] px-6 py-5 text-center">
          <p className="lab-mono text-[#ff4500]">NEON AUTH SESSION</p>
          <p className="mt-2 text-sm text-[var(--color-fg-dim)]">Verifying authenticated household workspace...</p>
        </div>
      </div>
    );
  }

  if (isNeonBacked && !authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  const navGroups = [
    {
      group: 'OVERVIEW',
      items: [
        { label: 'Dashboard Home', to: '/dashboard', icon: LayoutDashboard },
      ],
    },
    {
      group: 'ELECTRICITY MANAGEMENT',
      items: [
        {
          label: 'Meters & Appliances',
          to: '/dashboard/meters',
          icon: Gauge,
          badge: String(meters.length),
        },
        { label: 'Analyze Data', to: '/dashboard/analyze', icon: FileUp },
        {
          label: 'Analysis History & Reports',
          to: '/dashboard/reports',
          icon: FileBarChart2,
          badge: String(reports.length),
        },
      ],
    },
    {
      group: 'HOUSEHOLD CONTEXT',
      items: [
        {
          label: 'Context Calendar',
          to: '/dashboard/calendar',
          icon: CalendarRange,
          badge: String(intervals.length),
        },
        { label: 'Safe Verification', to: '/dashboard/verification', icon: ShieldCheck },
      ],
    },
    {
      group: 'ACCOUNT',
      items: [
        {
          label: 'Notifications',
          to: '/dashboard/notifications',
          icon: Bell,
          badge: unreadCount > 0 ? String(unreadCount) : undefined,
          highlightBadge: unreadCount > 0,
        },
        {
          label: 'Peer Research',
          to: '/dashboard/peer-insights',
          icon: Network,
          badge: 'POST-MVP',
        },
        { label: 'Profile & Settings', to: '/dashboard/settings', icon: Settings },
      ],
    },
  ] as const;

  const handleSignOut = () => {
    void Promise.resolve(logout()).then(() => {
      navigate('/login');
    });
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0c0c0b] text-[#eeece7]">
      <div>
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-white/14 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <Link
            to="/dashboard"
            onClick={() => setSidebarOpen(false)}
            title="Damini Workspace"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.04em] text-[#eeece7] no-underline"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" aria-hidden="true" fill="none">
              <rect x="3" y="4" width="10" height="24" fill="#eeece7" />
              <rect x="19" y="4" width="10" height="14" fill="#eeece7" />
              <rect x="19" y="21" width="10" height="7" fill="#ff4500" />
            </svg>
            {!collapsed && (
              <>
                <span>DAMINI</span>
                <span className="lab-mono ml-1 border border-white/20 px-1.5 py-0.5 text-[9px] text-[#b8c0a5]">
                  APP
                </span>
              </>
            )}
          </Link>

          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 text-white/70 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>

          {!collapsed && (
            <button
              type="button"
              aria-label="Collapse sidebar"
              onClick={() => setIsCollapsed(true)}
              className="hidden cursor-pointer p-1.5 text-[#9a9791] transition-colors hover:text-white lg:inline-flex"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden justify-center border-b border-white/10 py-2.5 lg:flex">
            <button
              type="button"
              aria-label="Expand sidebar"
              onClick={() => setIsCollapsed(false)}
              className="cursor-pointer p-2 text-[#9a9791] transition-colors hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav
          aria-label="Dashboard sidebar navigation"
          className={`space-y-6 ${collapsed ? 'p-2.5' : 'p-4'}`}
        >
          {navGroups.map((section) => (
            <div key={section.group}>
              {!collapsed && (
                <p className="lab-mono mb-2 px-3 text-[10px] text-[#9a9791]">{section.group}</p>
              )}
              <ul className="m-0 list-none space-y-1 p-0">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.to === '/dashboard'
                      ? pathname === '/dashboard'
                      : pathname.startsWith(item.to);

                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        onClick={() => setSidebarOpen(false)}
                        className={`flex items-center border-l-2 py-2.5 text-sm font-medium no-underline transition-colors ${
                          collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3'
                        } ${
                          isActive
                            ? 'border-[#ff4500] bg-white/8 text-white'
                            : 'border-transparent text-[#eeece7]/72 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#ff4500]' : 'text-[#9a9791]'
                            }`}
                          />
                          {!collapsed && <span>{item.label}</span>}
                        </span>
                        {!collapsed && 'badge' in item && item.badge && (
                          <span
                            className={`font-mono text-[10px] uppercase tracking-[0.08em] ${
                              item.badge === 'POST-MVP'
                                ? 'border border-white/20 px-1.5 py-0.5 text-[#b8c0a5]'
                                : 'highlightBadge' in item && item.highlightBadge
                                  ? 'bg-[#ff4500] px-1.5 py-0.5 text-white'
                                  : 'text-[#9a9791]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom User & Sign Out Panel */}
      <div className={`space-y-3 border-t border-white/14 ${collapsed ? 'p-2.5' : 'p-4'}`}>
        {!collapsed && (
          <div className="border border-white/12 bg-[#161614] p-3.5">
            <p className="lab-mono text-[10px] text-[#b8c0a5]">
              {user ? `${user.utility} HOUSEHOLD` : 'DEMO SESSION'}
            </p>
            <p className="mt-1 truncate font-display text-sm font-semibold text-white">
              {user ? user.name : 'Guest Workspace'}
            </p>
            <p className="truncate text-xs text-[#9a9791]">
              {user ? user.email : 'Sign in to personalize profile'}
            </p>
          </div>
        )}

        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-2' : 'justify-between gap-2'
          }`}
        >
          {!collapsed && (
            <Link
              to="/"
              className="inline-flex items-center gap-1 px-2 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#9a9791] no-underline transition-colors hover:text-white"
            >
              <span>Public Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}

          <button
            type="button"
            title={user ? 'Sign Out' : 'Login'}
            aria-label={user ? 'Sign Out' : 'Login'}
            onClick={handleSignOut}
            className={`inline-flex cursor-pointer items-center justify-center border border-white/20 font-mono text-[11px] uppercase tracking-[0.12em] text-[#eeece7] transition-colors hover:border-[#ff4500] hover:bg-[#ff4500] hover:text-white ${
              collapsed ? 'h-10 w-10 p-0' : 'gap-1.5 px-3 py-1.5'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>{user ? 'Sign Out' : 'Login'}</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="dashboard-theme flex min-h-screen bg-[var(--color-base)] text-[var(--color-fg)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        data-collapsed={isCollapsed}
        className={`hidden shrink-0 border-r border-[var(--line)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:block lg:h-screen ${
          isCollapsed ? 'w-[76px]' : 'w-72'
        }`}
      >
        {renderSidebarContent(isCollapsed)}
      </aside>

      {/* Mobile Sidebar Overlay Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation drawer"
        >
          <div className="w-72 shrink-0 shadow-2xl">{renderSidebarContent(false)}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Right Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Minimal Workspace Bar */}
        <div className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--color-base)]/90 px-3 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Open sidebar navigation"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--line-strong)] bg-[var(--color-surface)] text-[var(--color-fg)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="h-2 w-2 shrink-0 bg-[#ff4500]" aria-hidden="true" />
            <span className="lab-mono truncate text-[var(--color-fg-dim)]">{eyebrow}</span>
            {isNeonBacked && (
              <span className="lab-mono hidden shrink-0 border border-[var(--line)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] text-[var(--color-fg)] sm:inline-block">
                NEON REALTIME: {realtimeStatus.toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <ThemeToggle compact />
            <SquaredButton
              href="/dashboard/analyze"
              variant="flame"
              className="[--button-046-padding:0.6em_0.85em] sm:[--button-046-padding:0.65em_1em]"
            >
              <span className="text-xs sm:text-sm">
                <span className="sm:hidden">Analyze</span>
                <span className="hidden sm:inline">New CSV Analysis</span>
              </span>
            </SquaredButton>
          </div>
        </div>

        {/* Compact Workspace Header */}
        <section className="sq-hero-bg border-b border-[var(--line)] px-4 py-4 sm:px-8 sm:py-5">
          <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-2 lg:flex-row lg:items-center lg:gap-8">
            <h1 className="lab-display m-0 shrink-0 text-[clamp(22px,2.2vw,32px)] leading-[0.95] text-[var(--color-fg)]">
              <HeroInteractiveText
                immediate
                lines={[{ text: titleLines.map((l) => l.text).join(' ') }]}
              />
            </h1>
            <p className="m-0 max-w-xl text-xs leading-snug text-[var(--color-fg)]/78 sm:text-sm lg:text-right">
              {subtitle}
            </p>
          </div>
        </section>

        {/* Feature Page Body */}
        <div className="flex-1">{children}</div>
      </div>

      <ToastShelf toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
