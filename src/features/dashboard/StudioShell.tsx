import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  FolderKanban,
  Globe,
  LayoutTemplate,
  LogOut,
  Moon,
  Paintbrush,
  Sun,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../services/authStore';
import { repository } from '../../services/repository';

const LAST_PROJECT_KEY = 'mendaraa_last_project_id';

/**
 * Persistent Invelo-style Top-Navigation Layout Route.
 * Stays mounted across Overview, Templates, Guests, and Publish so the
 * sliding tangerine pill animates smoothly on every tab transition with zero remounting.
 */
export function StudioLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams<{ projectId?: string }>();
  const { user, logout } = useAuthStore();

  const [stuck, setStuck] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onDown = (e: PointerEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [accountOpen]);
  const [resolvedProjectId, setResolvedProjectId] = useState<string | null>(() => {
    if (params.projectId) return params.projectId;
    try {
      return localStorage.getItem(LAST_PROJECT_KEY);
    } catch {
      return null;
    }
  });
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.document.documentElement.getAttribute('data-theme') === 'dark';
  });

  // Sync active project ID strictly within the currently selected workspace
  useEffect(() => {
    if (!user) return;
    const activeWsId = repository.getActiveWorkspaceId(user);
    const wsLastKey = `${LAST_PROJECT_KEY}_${activeWsId}`;

    if (params.projectId) {
      setResolvedProjectId(params.projectId);
      try {
        localStorage.setItem(wsLastKey, params.projectId);
      } catch {
        // ignore
      }
    }

    let cancelled = false;
    const refreshWorkspaces = () => {
      const currentWsId = repository.getActiveWorkspaceId(user);
      const currentKey = `${LAST_PROJECT_KEY}_${currentWsId}`;
      repository.listProjects(user, currentWsId).then((list) => {
        if (cancelled) return;
        if (list.length > 0) {
          let storedId: string | null = null;
          try {
            storedId = localStorage.getItem(currentKey);
          } catch {
            // ignore
          }
          setResolvedProjectId((prev) => {
            if (params.projectId && list.some((p) => p.id === params.projectId)) {
              return params.projectId;
            }
            if (storedId && list.some((p) => p.id === storedId)) return storedId;
            if (prev && list.some((p) => p.id === prev)) return prev;
            const firstId = list[0].id;
            try {
              localStorage.setItem(currentKey, firstId);
            } catch {
              // ignore
            }
            return firstId;
          });
        } else {
          // Active workspace has no invitations yet — never bleed into another workspace's project!
          setResolvedProjectId(null);
        }
      });
    };
    refreshWorkspaces();
    window.addEventListener('mendaraa:workspaces-changed', refreshWorkspaces);
    return () => {
      cancelled = true;
      window.removeEventListener('mendaraa:workspaces-changed', refreshWorkspaces);
    };
  }, [params.projectId, user, location.pathname]);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    window.document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  };

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: FolderKanban, match: '/dashboard' },
    { to: '/templates', label: 'Templates', icon: LayoutTemplate, match: '/templates' },
    {
      to: resolvedProjectId ? `/editor/${resolvedProjectId}` : '/editor',
      label: 'Editor',
      icon: Paintbrush,
      match: '/editor',
    },
    {
      to: resolvedProjectId ? `/projects/${resolvedProjectId}/guests` : '/dashboard',
      label: 'Guests',
      icon: Users,
      match: '/guests',
    },
    {
      to: resolvedProjectId ? `/projects/${resolvedProjectId}/publish` : '/dashboard',
      label: 'Publish',
      icon: Globe,
      match: '/publish',
    },
  ];

  const activeNavIndex = Math.max(
    0,
    navItems.findIndex((item) => location.pathname.includes(item.match))
  );

  // Persistent DOM refs — since StudioLayout never unmounts, CSS transitions fire natively every time!
  const desktopItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const mobileItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const hasMeasuredDesktop = useRef(false);
  const hasMeasuredMobile = useRef(false);

  const [desktopPill, setDesktopPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [mobilePill, setMobilePill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const sync = () => {
      const dEl = desktopItemRefs.current[activeNavIndex];
      if (dEl && dEl.offsetWidth > 0) {
        setDesktopPill({
          left: dEl.offsetLeft,
          width: dEl.offsetWidth,
          ready: hasMeasuredDesktop.current,
        });
        hasMeasuredDesktop.current = true;
      }

      const mEl = mobileItemRefs.current[activeNavIndex];
      if (mEl && mEl.offsetWidth > 0) {
        setMobilePill({
          left: mEl.offsetLeft,
          width: mEl.offsetWidth,
          ready: hasMeasuredMobile.current,
        });
        hasMeasuredMobile.current = true;
      }
    };

    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [activeNavIndex]);

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    navigate('/auth');
  };

  const initials = (user?.fullName || 'M')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] md:pb-14">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--panel)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header
        className={`sticky top-0 z-40 transition-colors ${
          stuck
            ? 'border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md'
            : 'bg-[var(--bg)]'
        }`}
      >
        <div className="mx-auto flex h-[80px] max-w-[1480px] items-center justify-between gap-3 px-4 sm:h-[92px] sm:px-7">
          {/* Left: Brand Mark */}
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="flex items-center gap-2.5" aria-label="Mendaraa Invitation Home">
              <img
                src="/logo-mendaraa.png"
                alt="Mendaraa Invitation"
                className="h-[62px] w-auto object-contain sm:h-[74px]"
              />
            </Link>
          </div>

          {/* Center: Floating Dark Capsule Navigation with Persistent Sliding Pill */}
          <nav
            aria-label="Primary studio navigation"
            className="relative hidden items-center gap-1 rounded-full bg-[var(--panel)] p-[5px] md:flex"
          >
            {desktopPill.width > 0 && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-[5px] bottom-[5px] left-0 rounded-full bg-[var(--accent)] motion-reduce:transition-none ${
                  desktopPill.ready
                    ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : ''
                }`}
                style={{
                  width: desktopPill.width,
                  transform: `translate3d(${desktopPill.left}px, 0, 0)`,
                }}
              />
            )}
            {navItems.map((item, idx) => {
              const active = idx === activeNavIndex;
              return (
                <Link
                  key={item.label}
                  ref={(el) => {
                    desktopItemRefs.current[idx] = el;
                  }}
                  to={item.to}
                  className={`relative z-10 inline-flex h-[38px] items-center rounded-full px-4 text-[13.5px] font-semibold transition-colors duration-200 ${
                    active
                      ? 'text-[var(--accent-ink)]'
                      : 'text-[var(--panel-muted)] hover:text-[var(--panel-ink)]'
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Theme Switcher + Account */}
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className="flex h-[42px] w-[42px] items-center justify-center rounded-[14px] bg-[var(--card)] text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line-2)] transition-colors hover:bg-[var(--card-2)]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user && (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-label="Account menu"
                  className="flex h-[42px] items-center gap-2.5 rounded-full bg-[var(--card)] pl-1.5 pr-3.5 text-left shadow-[inset_0_0_0_1px_var(--line-2)] transition-colors hover:bg-[var(--card-2)]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--panel)] text-xs font-bold text-white">
                    {initials}
                  </span>
                  <span className="hidden text-[13px] font-semibold text-[var(--ink)] sm:inline">
                    {user.fullName}
                  </span>
                </button>

                {accountOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-[18px] bg-[var(--card)] p-2 shadow-2xl ring-1 ring-[var(--line-2)]">
                    <div className="border-b border-[var(--line)] px-3 py-2.5">
                      <div className="text-sm font-semibold text-[var(--ink)]">{user.fullName}</div>
                      <div className="truncate text-xs text-[var(--muted)]">{user.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        toggleTheme();
                        setAccountOpen(false);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--ink-2)] hover:bg-[var(--card-2)]"
                    >
                      {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                      <span>Switch to {darkMode ? 'Light' : 'Dark'} theme</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-[1480px] px-4 pt-2 sm:px-7">
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs font-medium text-[var(--muted)]">
              Loading page...
            </div>
          }
        >
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>

      {/* Mobile Floating Bottom Navigation with Persistent Sliding Pill */}
      <nav
        aria-label="Mobile studio navigation"
        className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[var(--panel)] p-1.5 shadow-2xl md:hidden"
      >
        {mobilePill.width > 0 && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-[var(--accent)] motion-reduce:transition-none ${
              mobilePill.ready
                ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                : ''
            }`}
            style={{
              width: mobilePill.width,
              transform: `translate3d(${mobilePill.left}px, 0, 0)`,
            }}
          />
        )}
        {navItems.map((item, idx) => {
          const active = idx === activeNavIndex;
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              ref={(el) => {
                mobileItemRefs.current[idx] = el;
              }}
              to={item.to}
              className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors duration-200 ${
                active ? 'text-[var(--accent-ink)]' : 'text-[var(--panel-muted)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
