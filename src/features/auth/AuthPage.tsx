import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Layers, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../services/authStore';
import { repository } from '../../services/repository';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';

export function AuthPage() {
  const navigate = useNavigate();
  const { login, register, loading, error, clearError } = useAuthStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim() || password.length < 6) {
      setLocalError('Please enter a username or email and a password of at least 6 characters.');
      return;
    }

    try {
      if (mode === 'register') {
        await register(email, password, fullName || email.split('@')[0]);
      } else {
        await login(email, password);
      }
      navigate('/dashboard');
    } catch {
      // error is stored in authStore
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4 sm:p-8">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[28px] bg-[var(--card)] shadow-[inset_0_0_0_1px_var(--line),0_24px_60px_-24px_rgba(15,24,42,0.28)] lg:grid-cols-12">
        {/* Dark Invelo Panel */}
        <div className="flex flex-col justify-between bg-[var(--panel)] p-8 text-[var(--panel-ink)] lg:col-span-5 lg:p-11">
          <div>
            <div className="flex items-center">
              <img
                src="/logo-mendaraa-white.png"
                alt="Mendaraa Invitation"
                className="h-24 w-auto object-contain sm:h-28"
              />
            </div>

            <h1 className="mt-10 text-3xl font-semibold leading-[1.1] tracking-[-0.025em] text-white lg:text-4xl">
              Bespoke digital invitations, crafted without limits.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[var(--panel-muted)]">
              Design freely on a layered visual canvas, choreograph timeline animations,
              personalize every guest link, and publish to Cloudflare Edge.
            </p>
          </div>

          <div className="mt-10 space-y-4 border-t border-white/10 pt-7 text-xs">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--panel-2)] text-[var(--accent)]">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <div className="font-semibold text-white">Freeform Visual Studio</div>
                <div className="text-[var(--panel-muted)]">
                  Multi-page layers, snapping guides, per-breakpoint layouts, and 20 interactive components.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--panel-2)] text-[var(--accent)]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <div className="font-semibold text-white">Private Guest Tokens & RLS</div>
                <div className="text-[var(--panel-muted)]">
                  Import CSV guest lists, issue unique `/g/token` links, and track RSVPs live.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="flex items-center justify-center p-7 lg:col-span-7 lg:p-12">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {mode === 'register' ? 'Create your studio account' : 'Welcome back to Mendaraa'}
            </h2>
            <p className="mt-1 text-xs font-medium text-[var(--muted)]">
              {repository.isCloudMode()
                ? 'Connected to Supabase Cloud Auth'
                : 'Local Studio Mode — connect Supabase in .env for cloud sync'}
            </p>

            {/* Invelo Sliding Pill Segmented Control */}
            <SlidingPillGroup
              ariaLabel="Authentication mode"
              value={mode}
              onChange={(next) => {
                setMode(next);
                clearError();
                setLocalError(null);
              }}
              variant="accent"
              fullWidth
              className="mt-6"
              options={[
                { value: 'register', label: 'Register' },
                { value: 'login', label: 'Sign In' },
              ]}
            />

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--ink-2)]">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Arunika"
                    className="inv-input mt-1.5 w-full"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--ink-2)]">
                  Username or email
                </label>
                <input
                  id="auth-email"
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Arunika or you@studio.com"
                  className="inv-input mt-1.5 w-full"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[var(--ink-2)]">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="inv-input mt-1.5 w-full"
                />
              </div>

              {(localError || error) && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]"
                >
                  {localError || error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inv-btn-primary mt-2 w-full"
              >
                <span>
                  {loading
                    ? 'Please wait...'
                    : mode === 'register'
                      ? 'Create Studio Account'
                      : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
