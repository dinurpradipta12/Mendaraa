import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { Globe, Moon, Sun, Users, LayoutDashboard } from 'lucide-react';
import type { ProjectRecord } from '../../core/document/schema';
import { useAuthStore } from '../../services/authStore';
import { repository } from '../../services/repository';

/**
 * Isolated per-invitation Workspace Portal Layout (/w/:projectId/*).
 * Completely separate from the Admin Studio (/dashboard, /templates, /editor)
 * so each invitation has its own dedicated URL, Dashboard, Guests, and Publish
 * without ever interfering with the main Admin workspace or other invitations.
 */
export function WorkspacePortalLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.document.documentElement.getAttribute('data-theme') === 'dark';
  });

  useEffect(() => {
    if (!user || !projectId) return;
    let cancelled = false;
    repository.getProject(user, projectId).then((found) => {
      if (cancelled) return;
      if (!found) {
        setNotFound(true);
        setProject(null);
      } else {
        setNotFound(false);
        setProject(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, projectId, location.pathname]);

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

  const basePath = `/w/${projectId ?? ''}`;
  const navItems = [
    { to: basePath, label: 'Dashboard', icon: LayoutDashboard, isActive: location.pathname === basePath },
    {
      to: `${basePath}/guests`,
      label: 'Guests',
      icon: Users,
      isActive: location.pathname.endsWith('/guests'),
    },
    {
      to: `${basePath}/publish`,
      label: 'Publish',
      icon: Globe,
      isActive: location.pathname.endsWith('/publish'),
    },
  ];

  const activeNavIndex = Math.max(
    0,
    navItems.findIndex((item) => item.isActive)
  );

  const desktopItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const mobileItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const hasMeasuredDesktop = useRef(false);
  const hasMeasuredMobile = useRef(false);

  const [desktopPill, setDesktopPill] = useState({ left: 0, width: 0, ready: false });
  const [mobilePill, setMobilePill] = useState({ left: 0, width: 0, ready: false });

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

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center text-[var(--ink)]">
        <div className="inv-card max-w-md p-8">
          <h1 className="text-xl font-semibold">Workspace tidak ditemukan</h1>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Workspace undangan ini sudah dihapus atau Anda tidak memiliki akses ke workspace ini.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-24 text-[var(--ink)] md:pb-14">
      <header
        className={`sticky top-0 z-40 transition-colors ${
          stuck
            ? 'border-b border-[var(--line)] bg-[var(--bg)]/90 backdrop-blur-md'
            : 'bg-[var(--bg)]'
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-[1480px] items-center justify-between gap-3 px-4 sm:h-[84px] sm:px-7">
          {/* Left: Dedicated Workspace Identity */}
          <Link to={basePath} className="flex min-w-0 items-center gap-3">
            <img
              src="/favicon-badge.png"
              alt="Mendaraa Invitation"
              className="h-10 w-10 shrink-0 rounded-[12px] object-contain shadow-xs"
            />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[18px] font-bold tracking-[-0.02em] text-[var(--ink)]">
                {project?.name ?? 'Loading workspace...'}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--muted)]">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      project?.status === 'published' ? 'var(--live)' : 'var(--accent)',
                  }}
                />
                <span className="capitalize">
                  Workspace Undangan · {project?.eventType ?? 'event'}
                </span>
              </div>
            </div>
          </Link>

          {/* Center: Isolated 3-Tab Sliding Capsule Navigation */}
          <nav
            aria-label="Workspace navigation"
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

          {/* Right: Public View + Theme Toggle */}
          <div className="flex items-center gap-2">
            {project?.status === 'published' && project.slug && (
              <a
                href={`/i/${project.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inv-btn-secondary hidden h-[40px] px-4 text-xs sm:inline-flex"
              >
                Lihat Undangan
              </a>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-[14px] bg-[var(--card)] text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line-2)] transition-colors hover:bg-[var(--card-2)]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] px-4 pt-2 sm:px-7">
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs font-medium text-[var(--muted)]">
              Loading workspace...
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      {/* Mobile Floating Bottom Nav */}
      <nav
        aria-label="Mobile workspace navigation"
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
