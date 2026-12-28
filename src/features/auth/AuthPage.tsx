import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../services/authStore';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';

export function AuthPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, register, loading, error, clearError } = useAuthStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const rawNext = searchParams.get('next') ?? '';
  const safeNext =
    rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/auth')
      ? rawNext
      : '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    if (!email.trim() || password.length < 6) {
      setLocalError('Masukkan username dan password minimal 6 karakter.');
      return;
    }

    try {
      if (mode === 'register') {
        await register(email, password, fullName || email.split('@')[0]);
      } else {
        await login(email, password);
      }
      navigate(safeNext, { replace: true });
    } catch {
      // error is stored in authStore
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4 sm:p-8">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[28px] bg-[var(--card)] shadow-[inset_0_0_0_1px_var(--line),0_24px_60px_-24px_rgba(15,24,42,0.28)] lg:grid-cols-12">
        {/* Dark Invelo Panel */}
        <div className="flex flex-col justify-center bg-[var(--panel)] p-8 text-[var(--panel-ink)] lg:col-span-5 lg:p-11">
          <div>
            <div className="flex items-center">
              <img
                src="/logo-mendaraa-white.png"
                alt="Mendaraa Invitation"
                className="h-24 w-auto object-contain sm:h-28"
              />
            </div>

            <h1 className="mt-10 text-3xl font-semibold leading-[1.15] tracking-[-0.025em] text-white lg:text-4xl">
              Undangan digital elegan, dirancang sepenuh hati.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[var(--panel-muted)]">
              Wujudkan momen spesial bersama Mendaraa — atur desain dengan bebas,
              hidupkan setiap halaman dengan animasi lembut, dan bagikan tautan personal ke setiap tamu.
            </p>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="flex items-center justify-center p-7 lg:col-span-7 lg:p-12">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {mode === 'register' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[var(--muted)]">
              {mode === 'register'
                ? 'Mulai perjalananmu bersama Mendaraa dan rangkai undangan digital pertamamu.'
                : 'Senang melihatmu kembali. Masuk untuk melanjutkan karya undangan spesialmu.'}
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
                    placeholder="Nama lengkap"
                    className="inv-input mt-1.5 w-full"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--ink-2)]">
                  Username
                </label>
                <input
                  id="auth-email"
                  type="text"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Masukkan username"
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
