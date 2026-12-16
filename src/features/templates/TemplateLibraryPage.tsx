import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  History,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { Breakpoint, TemplateCategory } from '../../core/document/schema';
import type { TemplateDefinition } from '../../core/templates/catalog';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import { FontLoader } from '../../components/renderer/FontLoader';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';
import { TemplateImporterModal } from './TemplateImporterModal';
import { downloadMendaraaTemplateJson } from '../../core/templates/templateExport';

const CATEGORIES: Array<'all' | TemplateCategory> = [
  'all',
  'wedding',
  'engagement',
  'birthday',
  'graduation',
  'corporate',
  'traditional',
  'minimalist',
  'luxury',
  'modern',
  'custom',
];

type PreviewModalTab = 'preview' | 'components' | 'license' | 'versions';

function formatShortDate(iso?: string): string {
  if (!iso) return 'Built-in';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function TemplateLibraryPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [category, setCategory] = useState<'all' | TemplateCategory>('all');
  const [search, setSearch] = useState('');
  const [previewTplId, setPreviewTplId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewModalTab>('preview');
  const [previewDevice, setPreviewDevice] = useState<Breakpoint>('desktop');
  const [importerOpen, setImporterOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [updateChangelog, setUpdateChangelog] = useState('');
  const [updateName, setUpdateName] = useState('');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(18);

  const templates = useMemo(() => repository.listTemplates(user), [user, refreshTick]);
  const importJobs = useMemo(() => repository.listImportJobs(user), [user, refreshTick]);

  const previewTpl = useMemo(
    () => templates.find((t) => t.id === previewTplId) ?? null,
    [templates, previewTplId]
  );

  const filtered = useMemo(() => {
    return templates.filter((t) => {
      const catMatch =
        category === 'all' || t.category === category || t.tags.includes(category);
      const q = search.trim().toLowerCase();
      const searchMatch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q) ||
        t.license.licenseName.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q));
      return catMatch && searchMatch;
    });
  }, [templates, category, search]);

  const previewDoc = useMemo(
    () => (previewTpl ? previewTpl.buildDocument('preview', previewTpl.name) : null),
    [previewTpl]
  );

  const openTemplatePreview = (tpl: TemplateDefinition, tab: PreviewModalTab = 'preview') => {
    setPreviewDevice('desktop');
    setPreviewTab(tab);
    setPreviewTplId(tpl.id);
    setUpdateName(tpl.name);
    setUpdateChangelog('');
  };

  const handleUseTemplate = async (tpl: TemplateDefinition) => {
    if (!user) return;
    try {
      const project = await repository.createProject(user, {
        name: tpl.name,
        eventType: tpl.eventType,
        template: tpl,
      });
      navigate(`/editor/${project.id}`);
    } catch (err) {
      setActionBanner(
        `Gagal membuka template di editor: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }
  };

  const handleDuplicateTemplate = (tpl: TemplateDefinition) => {
    if (!user) return;
    const doc = tpl.buildDocument('tpl_copy', `${tpl.name} Copy`);
    repository.saveCustomTemplate(user, doc, `${tpl.name} (Copy)`, tpl.category, {
      description: tpl.description,
      tags: tpl.tags,
      author: user.fullName,
      sourceUrl: tpl.sourceUrl,
      license: tpl.license,
    });
    setRefreshTick((n) => n + 1);
    setActionBanner(`Duplicated "${tpl.name}" into your Template Library.`);
  };

  const handleDeleteTemplate = (tpl: TemplateDefinition) => {
    if (!user || tpl.isSystem) return;
    repository.deleteCustomTemplate(user, tpl.id);
    if (previewTplId === tpl.id) setPreviewTplId(null);
    setRefreshTick((n) => n + 1);
    setActionBanner(`Removed "${tpl.name}" from your Template Library.`);
  };

  const handleBumpTemplateVersion = () => {
    if (!user || !previewTpl || previewTpl.isSystem) return;
    repository.updateCustomTemplate(user, previewTpl.id, {
      name: updateName.trim() || previewTpl.name,
      changelog: updateChangelog.trim() || 'Updated template metadata and saved new version.',
    });
    setUpdateChangelog('');
    setRefreshTick((n) => n + 1);
    setActionBanner(`Saved new version for "${updateName.trim() || previewTpl.name}".`);
  };

  const handleRollbackVersion = (versionId: string, versionLabel: string) => {
    if (!user || !previewTpl || previewTpl.isSystem) return;
    repository.rollbackCustomTemplateVersion(user, previewTpl.id, versionId);
    setRefreshTick((n) => n + 1);
    setActionBanner(`Rolled back "${previewTpl.name}" to v${versionLabel}.`);
  };

  const handleStartBlank = async () => {
    if (!user) return;
    const project = await repository.createProject(user, {
      name: 'Untitled Invitation',
      eventType: 'custom',
      template: null,
    });
    navigate(`/editor/${project.id}`);
  };

  const handleImported = async (tpl: TemplateDefinition, openInEditor = false) => {
    setImporterOpen(false);
    setRefreshTick((n) => n + 1);
    setActionBanner(`Imported "${tpl.name}" (v${tpl.version}) into the Template Library.`);
    if (openInEditor) {
      await handleUseTemplate(tpl);
    }
  };

  return (
    <>
      <div className="flex flex-col justify-between gap-4 pb-6 pt-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[clamp(28px,2.8vw,38px)] font-semibold leading-[1.06] tracking-[-0.025em] text-[var(--ink)]">
            Template Library
          </h1>
          <p className="mt-1.5 text-[14px] font-medium text-[var(--muted)]">
            Import external templates, verify licenses & compatibility, and customize every layer natively.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLogsOpen(true)}
            className="rounded-full bg-[var(--card-2)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--well)]"
          >
            Import Logs ({importJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setImporterOpen(true)}
            className="rounded-full bg-[var(--panel)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--panel-2)]"
          >
            Import Template
          </button>
          <button
            type="button"
            onClick={handleStartBlank}
            className="inv-btn-primary"
          >
            <span>Start from blank canvas</span>
          </button>
        </div>
      </div>

      {actionBanner && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {actionBanner}
          </span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-[11px] font-semibold text-emerald-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters Card */}
      <div className="inv-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(18);
            }}
            placeholder="Search by name, style tag, author, or license..."
            className="inv-input h-[38px] w-full pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setVisibleCount(18);
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                category === cat
                  ? 'bg-[var(--panel)] text-white'
                  : 'bg-[var(--card-2)] text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Template Count Summary */}
      <div className="mt-5 flex items-center justify-between text-xs text-[var(--muted)]">
        <span>
          Showing <strong className="text-[var(--ink)]">{Math.min(visibleCount, filtered.length)}</strong> of{' '}
          <strong className="text-[var(--ink)]">{filtered.length}</strong> templates
        </span>
      </div>

      {/* Template Grid with Live Scaled Render & Governance Metadata */}
      <div className="mt-3 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, visibleCount).map((tpl) => {
          const sampleDoc = tpl.buildDocument('thumb', tpl.name);
          const firstPage = sampleDoc.pages[0];
          const scale = 320 / firstPage.canvas.desktop.width;

          return (
            <article
              key={tpl.id}
              className="inv-card flex flex-col overflow-hidden transition-transform hover:-translate-y-0.5"
            >
              <div className="relative flex h-56 items-start justify-center overflow-hidden border-b border-[var(--line)] bg-[var(--well)] p-3">
                <div className="pointer-events-none overflow-hidden rounded-[12px] shadow-sm">
                  <PageRenderer
                    page={firstPage}
                    theme={sampleDoc.theme}
                    breakpoint="desktop"
                    mode="preview"
                    scale={scale}
                    guest={{ displayName: 'Budi Santoso' }}
                  />
                </div>
                <span
                  className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-xs ${
                    tpl.compatibilityStatus === 'native'
                      ? 'bg-emerald-600 text-white'
                      : tpl.compatibilityStatus === 'compatible'
                        ? 'bg-sky-600 text-white'
                        : tpl.compatibilityStatus === 'partial'
                          ? 'bg-amber-500 text-white'
                          : 'bg-rose-600 text-white'
                  }`}
                >
                  {tpl.compatibilityStatus.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => openTemplatePreview(tpl, 'preview')}
                  className="absolute bottom-3 right-3 inline-flex items-center rounded-full bg-[var(--panel)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-md hover:bg-[var(--panel-2)]"
                >
                  Live Preview
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[var(--accent-text)]">
                      {tpl.category}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--muted)]">
                      v{tpl.version} · {sampleDoc.pages.length}{' '}
                      {sampleDoc.pages.length === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-[17px] font-semibold text-[var(--ink)]">{tpl.name}</h2>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">{tpl.description}</p>

                  {/* Style Tags */}
                  {tpl.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {tpl.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[var(--card-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Author, License, Import Date & Source */}
                  <div className="mt-3 space-y-1 rounded-xl bg-[var(--card-2)] px-3 py-2 text-[11px] text-[var(--muted)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[var(--ink-2)]">
                        By {tpl.author}
                      </span>
                      <span>{formatShortDate(tpl.importedAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          tpl.license.commercialUseAllowed
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {tpl.license.commercialUseAllowed ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
                        <span className="truncate max-w-[155px]">{tpl.license.licenseName}</span>
                      </span>
                      {tpl.sourceUrl && (
                        <a
                          href={tpl.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-[var(--ink-2)] hover:underline"
                        >
                          Source <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-[var(--line)] pt-3.5">
                  <button
                    type="button"
                    onClick={() => void handleUseTemplate(tpl)}
                    className="inv-btn-primary h-9 flex-1 text-xs"
                  >
                    Use template
                  </button>
                  {!tpl.isSystem && (
                    <button
                      type="button"
                      onClick={() => openTemplatePreview(tpl, 'versions')}
                      title="Version history & rollback"
                      aria-label={`Version history for ${tpl.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card-2)] text-[var(--ink-2)] hover:bg-[var(--well)]"
                    >
                      <History className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const doc = tpl.buildDocument('export', tpl.name);
                      downloadMendaraaTemplateJson(doc, {
                        name: tpl.name,
                        category: tpl.category,
                        description: tpl.description,
                        author: tpl.author,
                        tags: tpl.tags,
                        version: tpl.version,
                      });
                    }}
                    title="Export Template JSON (.json)"
                    aria-label={`Export JSON for ${tpl.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card-2)] text-[var(--ink-2)] transition-all hover:bg-[var(--well)] active:scale-95"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateTemplate(tpl)}
                    title="Duplicate template"
                    aria-label={`Duplicate ${tpl.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card-2)] text-[var(--ink-2)] hover:bg-[var(--well)]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  {!tpl.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl)}
                      title="Delete template"
                      aria-label={`Delete ${tpl.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length > visibleCount && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 18)}
            className="rounded-full bg-[var(--panel)] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[var(--panel-2)]"
          >
            Load More Templates ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {/* Template Importer Modal */}
      <TemplateImporterModal
        open={importerOpen}
        user={user}
        onClose={() => setImporterOpen(false)}
        onImported={(tpl, openInEditor) => void handleImported(tpl, openInEditor)}
        onBulkImported={(count) => {
          setRefreshTick((n) => n + 1);
          setActionBanner(`Successfully imported ${count} templates into the Template Library.`);
        }}
      />

      {/* Import Logs & Validation Reports Modal */}
      <ModalDialog
        open={logsOpen}
        onClose={() => setLogsOpen(false)}
        title="Template Import Logs & Validation Reports"
        subtitle="Audit history of imported external templates, detected schemas, licenses, and validation findings."
        maxWidthClass="max-w-4xl"
      >
        {importJobs.length === 0 ? (
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-8 text-center text-xs text-[var(--muted)]">
            No template imports recorded yet. Click <strong>Import Template</strong> to import your first external template.
          </div>
        ) : (
          <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {importJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{job.templateName}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {job.sourceFileName} · {job.detectedFormat} ·{' '}
                      {new Date(job.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      job.status === 'succeeded'
                        ? 'bg-emerald-100 text-emerald-800'
                        : job.status === 'needs_review'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {job.status.replace('_', ' ')} ({job.compatibilityStatus})
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-[var(--ink-2)]">
                    License: {job.licenseName}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-[var(--ink-2)]">
                    Commercial: {job.commercialUseAllowed ? 'Allowed' : 'Restricted'}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-rose-700">
                    Errors: {job.errorCount}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-amber-700">
                    Warnings: {job.warningCount}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-[var(--ink-2)]">
                    Unsupported: {job.unsupportedCount}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>

      {/* Live Multi-Device Template Preview, Inspector, License & Versioning Modal */}
      <ModalDialog
        open={Boolean(previewTpl && previewDoc)}
        onClose={() => setPreviewTplId(null)}
        title={previewTpl ? `${previewTpl.name} (v${previewTpl.version})` : 'Template Preview'}
        subtitle="Multi-device preview, component inspection, license governance, and version rollback."
        maxWidthClass="max-w-5xl"
      >
        {previewTpl && previewDoc && (
          <div className="space-y-4">
            <FontLoader document={previewDoc} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
              <SlidingPillGroup
                ariaLabel="Template inspector tabs"
                value={previewTab}
                onChange={setPreviewTab}
                variant="dark-pill"
                options={[
                  { value: 'preview', label: 'Live Preview' },
                  { value: 'components', label: 'Components' },
                  { value: 'license', label: 'License & Meta' },
                  { value: 'versions', label: 'Versions' },
                ]}
              />

              <button
                type="button"
                onClick={() => void handleUseTemplate(previewTpl)}
                className="inv-btn-primary h-9 px-4 text-xs"
              >
                Use This Template
              </button>
            </div>

            {/* TAB: LIVE PREVIEW */}
            {previewTab === 'preview' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <SlidingPillGroup
                    ariaLabel="Template preview device"
                    value={previewDevice}
                    onChange={setPreviewDevice}
                    variant="accent"
                    options={[
                      { value: 'desktop', label: 'Desktop' },
                      { value: 'tablet', label: 'Tablet' },
                      { value: 'mobile', label: 'Mobile' },
                    ]}
                  />
                  <span className="text-xs font-medium text-[var(--muted)]">
                    {previewDoc.pages.length} {previewDoc.pages.length === 1 ? 'page' : 'pages'} ·{' '}
                    {previewDoc.pages.reduce((s, p) => s + p.components.length, 0)} editable components
                  </span>
                </div>

                <div className="flex max-h-[540px] flex-col items-center gap-6 overflow-y-auto overflow-x-auto rounded-xl border border-stone-200 bg-stone-200/60 p-6">
                  {previewDoc.pages.map((page) => {
                    const targetWidth = page.canvas[previewDevice].width;
                    const scale = previewDevice === 'desktop' ? Math.min(1, 860 / targetWidth) : 1;
                    return (
                      <div key={page.id} className="shrink-0 space-y-1.5">
                        <p className="text-center text-[11px] font-semibold text-stone-600">
                          {page.name}
                        </p>
                        <div className="overflow-hidden rounded-xl shadow-md">
                          <PageRenderer
                            page={page}
                            theme={previewDoc.theme}
                            breakpoint={previewDevice}
                            mode="preview"
                            scale={scale}
                            guest={{ displayName: 'Budi Santoso' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB: COMPONENT INSPECTION & COMPATIBILITY */}
            {previewTab === 'components' && (
              <div className="space-y-4">
                {previewTpl.importReport && previewTpl.importReport.unsupportedItems.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4" />
                      Compatibility Warnings ({previewTpl.importReport.unsupportedItems.length})
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">
                      {previewTpl.importReport.unsupportedItems.map((u, idx) => (
                        <li key={idx}>
                          <span className="font-mono font-semibold">{u.sourceType}</span> ({u.location}) — {u.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {previewDoc.pages.map((page) => (
                    <div
                      key={page.id}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                          {page.name}
                        </h3>
                        <span className="text-[11px] text-[var(--muted)]">
                          {page.components.length} layers
                        </span>
                      </div>
                      <ul className="mt-2.5 space-y-1.5">
                        {page.components.map((comp) => (
                          <li
                            key={comp.id}
                            className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs"
                          >
                            <span className="truncate font-medium text-[var(--ink)]">
                              {comp.name}
                            </span>
                            <span className="rounded-full bg-[var(--card-2)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-2)]">
                              {comp.type}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: LICENSE & METADATA */}
            {previewTab === 'license' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4 text-xs">
                  <h3 className="font-semibold uppercase tracking-wider text-[var(--muted)]">
                    License Details
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">License</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {previewTpl.license.licenseName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Original Author</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {previewTpl.license.originalAuthor}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Attribution Required</span>
                    <span className="font-semibold">
                      {previewTpl.license.attributionRequired ? 'Yes' : 'No'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Commercial Usage</span>
                    <span
                      className={`font-semibold ${
                        previewTpl.license.commercialUseAllowed
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {previewTpl.license.commercialUseAllowed ? 'Permitted' : 'Not Permitted'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Modification</span>
                    <span className="font-semibold">
                      {previewTpl.license.modificationAllowed ? 'Permitted' : 'Restricted'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Redistribution</span>
                    <span className="font-semibold">
                      {previewTpl.license.redistributionAllowed ? 'Permitted' : 'Restricted'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4 text-xs">
                  <h3 className="font-semibold uppercase tracking-wider text-[var(--muted)]">
                    Provenance & Compatibility
                  </h3>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Version</span>
                    <span className="font-semibold text-[var(--ink)]">v{previewTpl.version}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Compatibility</span>
                    <span className="font-semibold capitalize text-[var(--ink)]">
                      {previewTpl.compatibilityStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">Import Date</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {formatShortDate(previewTpl.importedAt)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[var(--muted)]">Source Repository</span>
                    <span className="truncate font-semibold text-[var(--ink)]">
                      {previewTpl.license.sourceRepository || previewTpl.sourceUrl || '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: VERSION HISTORY & ROLLBACK */}
            {previewTab === 'versions' && (
              <div className="space-y-4">
                {!previewTpl.isSystem ? (
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)] p-4">
                    <h3 className="text-xs font-semibold text-[var(--ink)]">
                      Update Template & Create New Version
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={updateName}
                        onChange={(e) => setUpdateName(e.target.value)}
                        placeholder="Template name"
                        className="inv-input h-9 px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={updateChangelog}
                        onChange={(e) => setUpdateChangelog(e.target.value)}
                        placeholder="Changelog note (e.g. Refined cover typography)"
                        className="inv-input h-9 px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleBumpTemplateVersion}
                        className="inv-btn-primary h-9 px-4 text-xs"
                      >
                        Save New Version
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[var(--card-2)] p-3 text-xs text-[var(--muted)]">
                    Built-in system templates are read-only. Duplicate this template to create your own versioned copy.
                  </div>
                )}

                <div className="space-y-2">
                  {(previewTpl.versionHistory ?? []).length === 0 ? (
                    <div className="rounded-xl border border-[var(--line)] p-4 text-xs text-[var(--muted)]">
                      v{previewTpl.version} — Active baseline version.
                    </div>
                  ) : (
                    (previewTpl.versionHistory ?? []).map((ver, index) => (
                      <div
                        key={ver.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--ink)]">
                              v{ver.version}
                            </span>
                            {index === 0 && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                            {ver.changelog} · {ver.author} ·{' '}
                            {new Date(ver.createdAt).toLocaleString()}
                          </p>
                        </div>
                        {index > 0 && !previewTpl.isSystem && (
                          <button
                            type="button"
                            onClick={() => handleRollbackVersion(ver.id, ver.version)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--well)]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Rollback
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </>
  );
}
