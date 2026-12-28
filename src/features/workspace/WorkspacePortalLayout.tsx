import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useParams } from 'react-router-dom';
import { Eye, EyeOff, Globe, KeyRound, LayoutDashboard, Lock, Moon, Sun, Users } from 'lucide-react';
import type { EventType, ProjectRecord, ProjectStatus } from '../../core/document/schema';
import { useAuthStore } from '../../services/authStore';
import { repository } from '../../services/repository';
import {
  clearClientPortalToken,
  readClientPortalToken,
  saveClientPortalToken,
  WorkspacePortalContext,
  type WorkspaceAccessMode,
} from './WorkspacePortalContext';

interface ClientWorkspaceInfo {
  exists: boolean;
  name: string;
  eventType: EventType;
  status: ProjectStatus;
  slug: string | null;
  pinEnabled: boolean;
}

/**
 * Isolated per-invitation Workspace Portal Layout (/w/:projectId/*).
 * Supports both:
 *  1. Authenticated Admin Studio session (full management + PIN setup), and
 *  2. Client PIN Unlock session (isolated dashboard, guests, RSVPs & read-only publish/QR).
 */
export function WorkspacePortalLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const handle = projectId ?? '';
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);

  const [checking, setChecking] = useState(true);
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [accessMode, setAccessMode] = useState<WorkspaceAccessMode>('client');
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [clientInfo, setClientInfo] = useState<ClientWorkspaceInfo | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);

  // PIN unlock form
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [stuck, setStuck] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.document.documentElement.getAttribute('data-theme') === 'dark';
  });

  const lockClientSession = useCallback(() => {
    if (handle) clearClientPortalToken(handle);
    setClientToken(null);
    setProject(null);
    setPinInput('');
    setUnlockError(null);
  }, [handle]);

  const refreshProject = useCallback((next?: ProjectRecord) => {
    if (next) setProject(next);
  }, []);

  useEffect(() => {
    if (!authInitialized || !handle) return;
    let cancelled = false;

    const load = async () => {
      setGateError(null);

      // 1. Authenticated Admin Studio session -> full access
      if (user) {
        setChecking(true);
        try {
          const found = await repository.getProject(user, handle);
          if (cancelled) return;
          if (!found) {
            setNotFound(true);
            setProject(null);
          } else {
            setNotFound(false);
            setAccessMode('admin');
            setClientToken(null);
            setProject(found);
          }
        } catch (err) {
          if (cancelled) return;
          setGateError(err instanceof Error ? err.message : 'Gagal memuat workspace.');
        } finally {
          if (!cancelled) setChecking(false);
        }
        return;
      }

      // 2. Unauthenticated visitor -> Client PIN Portal mode
      setAccessMode('client');
      setChecking(true);
      try {
        const info = await repository.getClientWorkspaceInfo(handle);
        if (cancelled) return;
        if (!info || !info.exists) {
          setNotFound(true);
          setClientInfo(null);
          setProject(null);
          setClientToken(null);
          setChecking(false);
          return;
        }

        setNotFound(false);
        setClientInfo(info);

        const savedToken = readClientPortalToken(handle);
        if (savedToken && info.pinEnabled) {
          try {
            const summary = await repository.getClientWorkspaceSummary(handle, savedToken);
            if (cancelled) return;
            setClientToken(savedToken);
            setProject(summary.project);
            setChecking(false);
            return;
          } catch {
            clearClientPortalToken(handle);
            setClientToken(null);
            setProject(null);
          }
        } else {
          setClientToken(null);
          setProject(null);
        }
      } catch (err) {
        if (cancelled) return;
        setGateError(
          err instanceof Error
            ? err.message
            : 'Tidak dapat memuat informasi akses workspace.'
        );
      } finally {
        if (!cancelled) setChecking(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authInitialized, user, handle]);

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

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle || !pinInput.trim()) {
      setUnlockError('Masukkan PIN akses terlebih dahulu.');
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await repository.unlockClientWorkspace(handle, pinInput);
      saveClientPortalToken(handle, res.token);
      setClientToken(res.token);
      setProject(res.project);
      setPinInput('');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'PIN tidak sesuai.');
    } finally {
      setUnlocking(false);
    }
  };

  const basePath = `/w/${handle}`;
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
  }, [activeNavIndex, project]);

  const adminLoginUrl = `/auth?next=${encodeURIComponent(location.pathname + location.search)}`;

  if (!authInitialized || checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-6 text-xs font-medium text-[var(--muted)]">
        Memuat workspace...
      </div>
    );
  }

  if (gateError && !project) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center text-[var(--ink)]">
        <div className="inv-card max-w-md space-y-3 p-8">
          <h1 className="text-xl font-semibold">Workspace tidak dapat dimuat</h1>
          <p className="text-xs leading-relaxed text-[var(--muted)]">{gateError}</p>
          <div className="pt-2">
            <Link to={adminLoginUrl} className="inv-btn-secondary h-10 px-4 text-xs">
              Masuk sebagai Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center text-[var(--ink)]">
        <div className="inv-card max-w-md space-y-3 p-8">
          <h1 className="text-xl font-semibold">Workspace tidak ditemukan</h1>
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Workspace undangan ini sudah dihapus atau tautan yang dibuka tidak sesuai.
          </p>
          <div className="pt-2">
            <Link to={adminLoginUrl} className="inv-btn-secondary h-10 px-4 text-xs">
              Masuk sebagai Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Render sleek Mendaraa Client PIN Unlock Gate when unauthenticated
  if (!user && !clientToken) {
    const info = clientInfo;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] p-4 sm:p-8">
        <div className="w-full max-w-md overflow-hidden rounded-[28px] bg-[var(--card)] shadow-[inset_0_0_0_1px_var(--line),0_24px_60px_-24px_rgba(15,24,42,0.25)]">
          <div className="bg-[var(--panel)] px-7 py-6 text-[var(--panel-ink)]">
            <div className="flex items-center justify-between gap-3">
              <img
                src="/logo-mendaraa-white.png"
                alt="Mendaraa Invitation"
                className="h-10 w-auto object-contain"
              />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--panel-muted)]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: info?.status === 'published' ? 'var(--live)' : 'var(--accent)',
                }}
              />
              <span className="capitalize">
                {info?.eventType ?? 'event'} · {info?.status ?? 'draft'}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.02em] text-white">
              {info?.name ?? handle}
            </h1>
            <p className="mt-1.5 text-xs text-[var(--panel-muted)]">
              Dashboard Khusus Pengelolaan Tamu &amp; RSVP
            </p>
          </div>

          <div className="p-7">
            {!info?.pinEnabled ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-[16px] bg-[var(--warn-soft)] p-4 text-xs leading-relaxed text-[var(--warn)]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">PIN akses klien belum diaktifkan</div>
                    <p className="mt-1 opacity-90">
                      Admin undangan perlu mengaktifkan PIN akses klien terlebih dahulu agar dashboard
                      ini dapat dibuka tanpa akun admin.
                    </p>
                  </div>
                </div>
                <Link to={adminLoginUrl} className="inv-btn-primary h-11 w-full justify-center text-xs">
                  Masuk dengan Akun Admin
                </Link>
              </div>
            ) : (
              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="client-portal-pin"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-2)]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>Masukkan PIN Akses Klien</span>
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="client-portal-pin"
                      type={showPin ? 'text' : 'password'}
                      autoFocus
                      autoComplete="off"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        if (unlockError) setUnlockError(null);
                      }}
                      placeholder="Contoh: 482910"
                      className="inv-input h-12 w-full pr-11 text-center font-mono text-lg tracking-[0.22em]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--muted)]">
                    Gunakan PIN yang diberikan oleh tim Mendaraa untuk membuka daftar tamu &amp; RSVP.
                  </p>
                </div>

                {unlockError && (
                  <div
                    role="alert"
                    className="rounded-[12px] bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]"
                  >
                    {unlockError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={unlocking}
                  className="inv-btn-primary h-11 w-full justify-center text-xs disabled:opacity-60"
                >
                  {unlocking ? 'Memverifikasi PIN...' : 'Buka Dashboard'}
                </button>
              </form>
            )}

            <div className="mt-6 border-t border-[var(--line)] pt-4 text-center">
              <Link
                to={adminLoginUrl}
                className="text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:underline"
              >
                Admin Studio? Masuk dengan akun admin
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WorkspacePortalContext.Provider
      value={{
        accessMode,
        handle,
        project,
        clientToken,
        lockClientSession,
        refreshProject,
      }}
    >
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
                    {accessMode === 'client' ? 'Portal Klien' : 'Workspace Undangan'} ·{' '}
                    {project?.eventType ?? 'event'}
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

            {/* Right: Public View + Client Lock + Theme Toggle */}
            <div className="flex items-center gap-2">
              {project?.status === 'published' && project.slug && (
                <a
                  href={`/${project.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inv-btn-secondary hidden h-[40px] px-4 text-xs sm:inline-flex"
                >
                  Lihat Undangan
                </a>
              )}
              {accessMode === 'client' && (
                <button
                  type="button"
                  onClick={lockClientSession}
                  className="inv-btn-secondary inline-flex h-[40px] items-center gap-1.5 px-3 text-xs"
                  title="Kunci kembali dashboard"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Kunci</span>
                </button>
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
    </WorkspacePortalContext.Provider>
  );
}
