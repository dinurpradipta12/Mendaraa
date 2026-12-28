import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import type {
  AnalyticsSummary,
  GuestRecord,
  ProjectRecord,
  RsvpRecord,
} from '../../core/document/schema';
import { generateClientPin } from '../../core/utils/clientPortalAuth';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { getProjectHandle } from '../../core/utils/tokens';
import { useWorkspacePortal } from './WorkspacePortalContext';

/**
 * Isolated per-invitation Dashboard inside /w/:projectId.
 * Displays ONLY this invitation's guests, RSVPs, analytics, and share links.
 */
export function WorkspaceOverviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const user = useAuthStore((s) => s.user);
  const portal = useWorkspacePortal();
  const isClientMode = portal?.accessMode === 'client' && Boolean(portal.clientToken);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [copiedKey, setCopiedKey] = useState<'workspace' | 'public' | 'pin-bundle' | null>(null);

  // Admin-only Client PIN management state
  const [pinDraft, setPinDraft] = useState('');
  const [lastSavedPin, setLastSavedPin] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_BASE_URL || 'https://mendaraa.com';

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;

    if (isClientMode && portal?.clientToken) {
      repository
        .getClientWorkspaceSummary(projectId, portal.clientToken)
        .then((summary) => {
          if (cancelled) return;
          setProject(summary.project);
          setGuests(summary.guests);
          setRsvps(summary.rsvps);
          setAnalytics(summary.analytics);
          portal.refreshProject(summary.project);
        })
        .catch((err: Error & { status?: number }) => {
          if (cancelled) return;
          if (err.status === 401) portal.lockClientSession();
        });
      return () => {
        cancelled = true;
      };
    }

    if (!user) return;
    repository.getProject(user, projectId).then(async (p) => {
      if (cancelled) return;
      setProject(p);
      if (!p) return;
      portal?.refreshProject(p);
      const [g, r, a] = await Promise.all([
        repository.listGuests(user, p.id),
        repository.listRsvps(user, p.id),
        repository.getProjectAnalytics(user, p.id),
      ]);
      if (cancelled) return;
      setGuests(g);
      setRsvps(r);
      setAnalytics(a);
    });
    return () => {
      cancelled = true;
    };
  }, [user, projectId, isClientMode, portal?.clientToken]);

  if (!project) {
    return (
      <div className="py-16 text-center text-xs font-medium text-[var(--muted)]">
        Memuat dashboard workspace...
      </div>
    );
  }

  const handle = getProjectHandle(project);
  const workspaceUrl = `${origin}/w/${handle}`;
  const publicUrl = project.slug ? `${origin}/${project.slug}` : null;
  const pinEnabled = Boolean(project.document.publish.clientPortalEnabled);

  const copyText = (text: string, key: 'workspace' | 'public' | 'pin-bundle') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !pinDraft.trim()) return;
    setSavingPin(true);
    setPinFeedback(null);
    try {
      const updated = await repository.setProjectClientPin(user, project.id, pinDraft.trim());
      setProject(updated);
      portal?.refreshProject(updated);
      const cleanPin = pinDraft.replace(/\s+/g, '').trim();
      setLastSavedPin(cleanPin);
      setPinDraft('');
      setPinFeedback({ type: 'ok', text: 'PIN akses klien berhasil disimpan & aktif.' });
    } catch (err) {
      setPinFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan PIN.',
      });
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisablePin = async () => {
    if (!user) return;
    setSavingPin(true);
    setPinFeedback(null);
    try {
      const updated = await repository.setProjectClientPin(user, project.id, null);
      setProject(updated);
      portal?.refreshProject(updated);
      setLastSavedPin(null);
      setPinFeedback({ type: 'ok', text: 'PIN akses klien dinonaktifkan.' });
    } catch (err) {
      setPinFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menonaktifkan PIN.',
      });
    } finally {
      setSavingPin(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 pt-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[clamp(26px,2.6vw,36px)] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--ink)]">
            {project.name}
          </h1>
          <p className="mt-1 text-xs font-medium text-[var(--muted)]">
            Semua daftar tamu, template pesan, RSVP, dan link undangan di sini khusus untuk acara ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/w/${handle}/guests`} className="inv-btn-primary h-10 px-4 text-xs">
            Kelola Tamu & Copy Undangan
          </Link>
          <Link to={`/w/${handle}/publish`} className="inv-btn-secondary h-10 px-4 text-xs">
            Publish & QR Code
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div
          className="rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-peach)' }}
        >
          <div className="text-xs font-semibold text-[var(--ink-2)]">Total Tamu</div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink)]">
            {guests.length}
          </div>
          <div className="mt-1 text-[11px] font-medium text-[var(--ink-2)]/80">
            Link personal /g/ siap kirim
          </div>
        </div>

        <div
          className="rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-mint)' }}
        >
          <div className="text-xs font-semibold text-[var(--ink-2)]">RSVP Hadir</div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink)]">
            {analytics?.attendingCount ?? 0}
          </div>
          <div className="mt-1 text-[11px] font-medium text-[var(--ink-2)]/80">
            Total {analytics?.totalAttendees ?? 0} orang hadir
          </div>
        </div>

        <div
          className="rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-sky)' }}
        >
          <div className="text-xs font-semibold text-[var(--ink-2)]">Kunjungan Link</div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink)]">
            {analytics?.totalVisits ?? 0}
          </div>
          <div className="mt-1 text-[11px] font-medium text-[var(--ink-2)]/80">
            {analytics?.guestLinkVisits ?? 0} dari link tamu
          </div>
        </div>

        <div
          className="rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-lilac)' }}
        >
          <div className="text-xs font-semibold text-[var(--ink-2)]">Status Undangan</div>
          <div className="mt-2 text-2xl font-bold capitalize tracking-tight text-[var(--ink)]">
            {project.status}
          </div>
          <div className="mt-1 text-[11px] font-medium text-[var(--ink-2)]/80">
            {publicUrl ? `/${project.slug}` : 'Belum dipublish'}
          </div>
        </div>
      </div>

      {/* Dedicated Links Section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="inv-card space-y-4 p-6">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">Link Workspace Khusus</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Gunakan link ini untuk mengelola tamu &amp; undangan acara ini tanpa membuka halaman Admin utama.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={workspaceUrl}
                className="inv-input flex-1 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => copyText(workspaceUrl, 'workspace')}
                className="inv-btn-primary h-10 shrink-0 px-4 text-xs"
              >
                {copiedKey === 'workspace' ? 'Tersalin!' : 'Copy Link'}
              </button>
            </div>
          </div>

          {/* Admin-only Client PIN Access Management */}
          {user && !isClientMode && (
            <div className="border-t border-[var(--line)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>PIN Akses Klien</span>
                </div>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={
                    pinEnabled
                      ? { backgroundColor: 'var(--good-soft)', color: 'var(--good)' }
                      : { backgroundColor: 'var(--well)', color: 'var(--muted)' }
                  }
                >
                  {pinEnabled && <ShieldCheck className="h-3 w-3" />}
                  <span>{pinEnabled ? 'PIN Aktif' : 'Belum Diatur'}</span>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                Bagikan link di atas beserta PIN ini agar pengantin/klien dapat membuka dashboard tamu &amp; RSVP tanpa login akun admin.
              </p>

              <form onSubmit={handleSavePin} className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  placeholder={pinEnabled ? 'PIN baru (4-12 huruf/angka)' : 'Buat PIN (4-12 huruf/angka)'}
                  className="inv-input h-9 min-w-[170px] flex-1 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setPinDraft(generateClientPin(6))}
                  className="inv-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-[11px]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Acak 6 Digit</span>
                </button>
                <button
                  type="submit"
                  disabled={savingPin || !pinDraft.trim()}
                  className="inv-btn-primary h-9 px-3.5 text-[11px] disabled:opacity-50"
                >
                  {savingPin ? 'Menyimpan...' : 'Simpan PIN'}
                </button>
                {pinEnabled && (
                  <button
                    type="button"
                    disabled={savingPin}
                    onClick={handleDisablePin}
                    className="h-9 rounded-full px-3 text-[11px] font-semibold text-[var(--bad)] transition-colors hover:bg-[var(--bad-soft)] disabled:opacity-50"
                  >
                    Nonaktifkan PIN
                  </button>
                )}
              </form>

              {lastSavedPin && pinEnabled && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--good-soft)] px-3 py-2 text-xs text-[var(--good)]">
                  <span>
                    PIN aktif saat ini:{' '}
                    <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono font-bold text-[var(--ink)]">
                      {lastSavedPin}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Dashboard Tamu & RSVP (${project.name})\nLink: ${workspaceUrl}\nPIN: ${lastSavedPin}`,
                        'pin-bundle'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] shadow-xs hover:bg-[var(--card-2)]"
                  >
                    {copiedKey === 'pin-bundle' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span>Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Link + PIN untuk Klien</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {pinFeedback && (
                <p
                  className={`mt-2 text-[11px] font-medium ${
                    pinFeedback.type === 'ok' ? 'text-[var(--good)]' : 'text-[var(--bad)]'
                  }`}
                >
                  {pinFeedback.text}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="inv-card p-6">
          <h2 className="text-sm font-semibold text-[var(--ink)]">Link Publik Undangan</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {publicUrl
              ? 'Undangan sudah live dan siap dibagikan ke seluruh tamu.'
              : 'Publish undangan terlebih dahulu agar link tamu personal bisa dibuka.'}
          </p>
          {publicUrl ? (
            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicUrl}
                className="inv-input flex-1 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => copyText(publicUrl, 'public')}
                className="inv-btn-secondary h-10 shrink-0 px-4 text-xs"
              >
                {copiedKey === 'public' ? 'Tersalin!' : 'Copy URL'}
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <Link to={`/w/${handle}/publish`} className="inv-btn-primary h-10 px-4 text-xs">
                Publish Sekarang
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* Recent RSVPs for this workspace only */}
      <section className="inv-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">RSVP Terbaru</h2>
            <p className="text-xs text-[var(--muted)]">
              Konfirmasi kehadiran khusus untuk {project.name}
            </p>
          </div>
          <Link
            to={`/w/${handle}/guests`}
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
          >
            Lihat semua tamu →
          </Link>
        </div>

        {rsvps.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--line-2)] p-8 text-center text-xs text-[var(--muted)]">
            Belum ada RSVP masuk untuk undangan ini.
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[var(--line)]">
            {rsvps.slice(0, 6).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--ink)]">{r.respondentName}</div>
                  {r.message && (
                    <div className="mt-0.5 truncate text-[var(--muted)]">“{r.message}”</div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      r.attendance === 'attending'
                        ? 'bg-[var(--good-soft)] text-[var(--good)]'
                        : r.attendance === 'not_attending'
                          ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                          : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                    }`}
                  >
                    {r.attendance.replace('_', ' ')} ({r.guestCount})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
