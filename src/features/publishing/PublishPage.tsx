import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Globe, Loader2, Lock } from 'lucide-react';
import type { AnalyticsSummary, ProjectRecord } from '../../core/document/schema';
import { coupleSlugify, getProjectHandle, slugify } from '../../core/utils/tokens';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { CapsuleBarChart, SegmentedDonutChart } from '../../components/charts/InveloCharts';
import { useWorkspacePortal } from '../workspace/WorkspacePortalContext';

export function PublishPage({ mode = 'admin' }: { mode?: 'admin' | 'workspace' }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuthStore();
  const portal = useWorkspacePortal();
  const isClientMode =
    mode === 'workspace' && portal?.accessMode === 'client' && Boolean(portal.clientToken);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [slug, setSlug] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [justPublished, setJustPublished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_BASE_URL || 'https://mendaraa.com';

  const load = async () => {
    if (!projectId) return;
    if (isClientMode && portal?.clientToken) {
      try {
        const summary = await repository.getClientWorkspaceSummary(projectId, portal.clientToken);
        const p = summary.project;
        setProject(p);
        setAnalytics(summary.analytics);
        setSlug(p.slug || coupleSlugify(p.name) || slugify(p.name));
        setSeoTitle(p.document.publish.seoTitle || p.name);
        setSeoDescription(p.document.publish.seoDescription || '');
        setOgImageUrl(p.document.publish.ogImageUrl || '');
        portal.refreshProject(p);
      } catch (err) {
        if ((err as { status?: number } | null)?.status === 401) {
          portal.lockClientSession();
        }
      }
      return;
    }

    if (!user) return;
    const p = await repository.getProject(user, projectId);
    setProject(p);
    if (!p) {
      setAnalytics(null);
      return;
    }
    const a = await repository.getProjectAnalytics(user, p.id);
    setAnalytics(a);
    setSlug(p.slug || coupleSlugify(p.name) || slugify(p.name));
    setSeoTitle(p.document.publish.seoTitle || p.name);
    setSeoDescription(p.document.publish.seoDescription || '');
    setOgImageUrl(p.document.publish.ogImageUrl || '');
  };

  useEffect(() => {
    load();
  }, [user, projectId, isClientMode, portal?.clientToken]);

  const publicUrl = project?.slug ? `${origin}/${project.slug}` : '';

  useEffect(() => {
    if (!publicUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(publicUrl, { width: 220, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [publicUrl]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !project) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await repository.publishProject(user, project.id, {
        slug,
        seoTitle,
        seoDescription,
        ogImageUrl,
      });
      setProject(updated);
      setJustPublished(true);
      window.setTimeout(() => setJustPublished(false), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    if (!user || !project) return;
    setUnpublishing(true);
    try {
      const updated = await repository.unpublishProject(user, project.id);
      setProject(updated);
    } finally {
      setUnpublishing(false);
    }
  };

  if (!project) {
    return <p className="py-10 text-sm text-[var(--muted)]">Loading publishing settings...</p>;
  }

  return (
    <>
      <div className="flex flex-col justify-between gap-4 pb-6 pt-2 sm:flex-row sm:items-end">
        <div>
          <Link
            to={mode === 'workspace' ? `/w/${getProjectHandle(project)}` : `/editor/${project.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{mode === 'workspace' ? 'Back to Workspace Dashboard' : 'Back to Visual Studio'}</span>
          </Link>
          <h1 className="mt-1 text-[clamp(26px,2.6vw,36px)] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--ink)]">
            Publish & Analytics · {project.name}
          </h1>
        </div>

        <Link
          to={mode === 'workspace' ? `/w/${getProjectHandle(project)}/guests` : `/projects/${project.id}/guests`}
          className="inv-btn-secondary h-10 px-4 text-xs"
        >
          Manage Personalized Guest Links
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Publish & SEO Form Card */}
        <form onSubmit={handlePublish} className="inv-card space-y-5 p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--ink)]">Public URL & SEO</h2>
              <p className="text-xs font-medium text-[var(--muted)]">
                Published invitations render on an isolated, edge-fast public page without editor code.
              </p>
            </div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize"
              style={
                project.status === 'published'
                  ? { backgroundColor: 'var(--good-soft)', color: 'var(--good)' }
                  : { backgroundColor: 'var(--well)', color: 'var(--muted)' }
              }
            >
              ● {project.status}
            </span>
          </div>

          {isClientMode && (
            <div className="flex items-start gap-2.5 rounded-[14px] bg-[var(--card-2)] px-4 py-3 text-xs text-[var(--muted)]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-2)]" />
              <span>
                Mode lihat saja untuk klien. Pengaturan URL, SEO, dan tombol Publish dikelola oleh admin Mendaraa.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)]">
              Invitation URL Slug
            </label>
            <div className="mt-1.5 flex items-center rounded-[10px] bg-[var(--card-2)] px-3.5 shadow-[inset_0_0_0_1px_var(--line-2)]">
              <span className="text-xs font-medium text-[var(--muted)]">{origin}/</span>
              <input
                type="text"
                required
                readOnly={isClientMode}
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="fajarazro"
                className="h-[42px] w-full bg-transparent text-sm font-semibold text-[var(--ink)] outline-none read-only:opacity-75"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)]">
              SEO / Social Share Title
            </label>
            <input
              type="text"
              readOnly={isClientMode}
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="inv-input mt-1.5 w-full read-only:opacity-75"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)]">
              SEO / Social Description
            </label>
            <textarea
              rows={2}
              readOnly={isClientMode}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="mt-1.5 w-full rounded-[10px] bg-[var(--card)] p-3 text-sm text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line-2)] outline-none read-only:opacity-75"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-2)]">
              Open Graph Preview Image URL
            </label>
            <input
              type="url"
              readOnly={isClientMode}
              value={ogImageUrl}
              onChange={(e) => setOgImageUrl(e.target.value)}
              placeholder="https://..."
              className="inv-input mt-1.5 w-full read-only:opacity-75"
            />
          </div>

          {error && (
            <div className="rounded-[12px] bg-[var(--bad-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--bad)]">
              {error}
            </div>
          )}

          {!isClientMode && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={saving || unpublishing}
                className={`inv-btn-primary ${justPublished ? 'inv-btn-success animate-btn-pop' : ''}`}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Syncing &amp; Publishing...</span>
                  </>
                ) : justPublished ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Published &amp; Synced!</span>
                  </>
                ) : (
                  <>
                    <Globe className="h-4 w-4" />
                    <span>
                      {project.status === 'published'
                        ? 'Update Published Snapshot'
                        : 'Publish Invitation'}
                    </span>
                  </>
                )}
              </button>

              {project.status === 'published' && (
                <button
                  type="button"
                  disabled={saving || unpublishing}
                  onClick={handleUnpublish}
                  className="inv-btn-secondary"
                >
                  {unpublishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Unpublishing...</span>
                    </>
                  ) : (
                    <span>Unpublish</span>
                  )}
                </button>
              )}
            </div>
          )}
        </form>

        {/* Dark Invelo Hero Share & QR Card */}
        <div className="flex flex-col justify-between rounded-[20px] bg-[var(--panel)] p-6 text-[var(--panel-ink)] shadow-xl lg:col-span-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--panel-muted)]">
              Distribution & QR
            </div>
            <h2 className="mt-1 text-xl font-semibold text-white">Share your invitation</h2>

            {project.status === 'published' && publicUrl ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-[14px] bg-[var(--panel-2)] p-3.5 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--panel-muted)]">
                    Live Public URL
                  </div>
                  <div className="mt-1 break-all font-mono text-white">{publicUrl}</div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(publicUrl).catch(() => {});
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 ${
                        copied
                          ? 'animate-btn-pop bg-emerald-500 text-white shadow-[0_0_14px_-3px_rgba(16,185,129,0.65)]'
                          : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hi)]'
                      }`}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                    <Link
                      to={`/${project.slug}`}
                      target="_blank"
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--panel-3)] px-3.5 text-xs font-semibold text-white transition-all hover:bg-white/20 active:scale-95"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open Live</span>
                    </Link>
                  </div>
                </div>

                {qrDataUrl && (
                  <div className="flex flex-col items-center rounded-[16px] bg-white p-4 text-[var(--ink)]">
                    <img src={qrDataUrl} alt="Invitation QR Code" className="h-44 w-44" />
                    <a
                      href={qrDataUrl}
                      download={`${project.slug}-qr.png`}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download QR Code (PNG)
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6 rounded-[16px] border border-dashed border-white/15 bg-[var(--panel-2)]/60 p-8 text-center text-xs text-[var(--panel-muted)]">
                Publish your invitation to generate a shareable edge URL and printable QR code.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Analytics Section with Invelo Donut & Capsule Bar Charts */}
      {analytics && (
        <section className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-peach)' }}>
              <div className="text-xs font-semibold text-[var(--ink-2)]">Total visits</div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)]">
                {analytics.totalVisits}
              </div>
            </div>
            <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-sky)' }}>
              <div className="text-xs font-semibold text-[var(--ink-2)]">Guest link visits</div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)]">
                {analytics.guestLinkVisits}
              </div>
            </div>
            <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-teal)' }}>
              <div className="text-xs font-semibold text-[var(--ink-2)]">RSVP responses</div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)]">{analytics.rsvpTotal}</div>
            </div>
            <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-sand)' }}>
              <div className="text-xs font-semibold text-[var(--ink-2)]">Confirmed headcount</div>
              <div className="mt-1 text-2xl font-bold text-[var(--ink)]">
                {analytics.totalAttendees}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="inv-card p-6">
              <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                Where RSVPs stand
              </h3>
              <p className="mb-4 text-xs text-[var(--muted)]">
                Attendance distribution across all submitted responses.
              </p>
              <SegmentedDonutChart
                centerValue={analytics.rsvpTotal}
                centerLabel="Responses"
                segments={[
                  { label: 'Attending', value: analytics.attendingCount, color: '#2fa36b' },
                  { label: 'Maybe', value: analytics.maybeCount, color: '#ec6428' },
                  { label: 'Not Attending', value: analytics.notAttendingCount, color: '#24496e' },
                ]}
              />
            </div>

            <div className="inv-card p-6">
              <h3 className="text-[16px] font-semibold text-[var(--ink)]">
                Visits by device
              </h3>
              <p className="mb-4 text-xs text-[var(--muted)]">
                Responsive viewport breakdown of invitation visitors.
              </p>
              <CapsuleBarChart
                items={[
                  { label: 'Mobile', value: analytics.devices.mobile, color: '#ec6428' },
                  { label: 'Tablet', value: analytics.devices.tablet, color: '#24496e' },
                  { label: 'Desktop', value: analytics.devices.desktop, color: '#2fa36b' },
                ]}
              />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
