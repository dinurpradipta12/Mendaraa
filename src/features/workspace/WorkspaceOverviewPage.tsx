import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  AnalyticsSummary,
  GuestRecord,
  ProjectRecord,
  RsvpRecord,
} from '../../core/document/schema';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { getProjectHandle } from '../../core/utils/tokens';

/**
 * Isolated per-invitation Dashboard inside /w/:projectId.
 * Displays ONLY this invitation's guests, RSVPs, analytics, and share links.
 */
export function WorkspaceOverviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const user = useAuthStore((s) => s.user);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [copiedKey, setCopiedKey] = useState<'workspace' | 'public' | null>(null);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_BASE_URL || 'https://mendaraa.com';

  useEffect(() => {
    if (!user || !projectId) return;
    let cancelled = false;
    repository.getProject(user, projectId).then(async (p) => {
      if (cancelled) return;
      setProject(p);
      if (!p) return;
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
  }, [user, projectId]);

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

  const copyText = (text: string, key: 'workspace' | 'public') => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 pt-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
            Workspace Undangan Terisolasi
          </p>
          <h1 className="mt-1 text-[clamp(26px,2.6vw,36px)] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--ink)]">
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
            {publicUrl ? `/i/${project.slug}` : 'Belum dipublish'}
          </div>
        </div>
      </div>

      {/* Dedicated Links Section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="inv-card p-6">
          <h2 className="text-sm font-semibold text-[var(--ink)]">Link Workspace Khusus</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Gunakan link ini untuk mengelola tamu & undangan acara ini tanpa membuka halaman Admin utama.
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
              <Link to={`/w/${project.id}/publish`} className="inv-btn-primary h-10 px-4 text-xs">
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
            to={`/w/${project.id}/guests`}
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
