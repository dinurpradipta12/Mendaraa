import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Check,
  Cloud,
  Download,
  Eye,
  Globe,
  Grid,
  LayoutGrid,
  Loader2,
  Magnet,
  Monitor,
  Redo2,
  Ruler,
  Save,
  Smartphone,
  Tablet,
  Undo2,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ComponentType, TemplateCategory } from '../../core/document/schema';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { repository } from '../../services/repository';
import { downloadMendaraaTemplateJson } from '../../core/templates/templateExport';
import { useAuthStore } from '../../services/authStore';
import { FontLoader } from '../../components/renderer/FontLoader';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';
import { useEditorStore } from './editorStore';
import { LeftSidebar, TopToolsBar } from './LeftSidebar';
import { ContextualEditingBar } from './ContextualEditingBar';
import { CanvasWorkspace } from './CanvasWorkspace';
import { RightPreviewSidebar } from './RightPreviewSidebar';
import { AnimationTimeline } from './AnimationTimeline';
import { FullScreenPreviewModal } from './FullScreenPreviewModal';
import { WorkspaceLayoutModal } from './WorkspaceLayoutModal';
import { CutoutRefinerModal } from './CutoutRefinerModal';
import {
  loadActiveStudioLayout,
  persistActiveStudioLayout,
  type SavedStudioLayout,
  type StudioLayoutConfig,
} from './workspaceLayout';

export function EditorPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    document,
    breakpoint,
    zoom,
    showGrid,
    snapToGrid,
    showRulers,
    history,
    future,
    saveStatus,
    loadDocument,
    setSaveStatus,
    setBreakpoint,
    setZoom,
    toggleGrid,
    toggleSnapToGrid,
    toggleRulers,
    undo,
    redo,
    updateDocumentMeta,
    setViewEnabled,
    setMobileOnlyMode,
  } = useEditorStore();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [layoutModalOpen, setLayoutModalOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [studioLayout, setStudioLayout] = useState<StudioLayoutConfig>(() =>
    loadActiveStudioLayout()
  );
  const [savedLayouts, setSavedLayouts] = useState<SavedStudioLayout[]>([]);
  const [activeTopTool, setActiveTopTool] = useState<ComponentType | null>(null);
  const [toolRequest, setToolRequest] = useState<{ type: ComponentType; seq: number } | null>(null);

  const updateStudioLayout = (next: StudioLayoutConfig) => {
    setStudioLayout(next);
    persistActiveStudioLayout(next);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    repository
      .listStudioLayouts(user)
      .then((list) => {
        if (!active) return;
        setSavedLayouts(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState<TemplateCategory>('custom');
  const [tplDesc, setTplDesc] = useState('');
  const [alsoSaveTheme, setAlsoSaveTheme] = useState(true);
  const [justSaved, setJustSaved] = useState(false);
  const [justExportedJson, setJustExportedJson] = useState(false);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [tplSavedFeedback, setTplSavedFeedback] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<'dashboard' | 'guests' | 'publish' | null>(null);
  const autosaveTimer = useRef<number | null>(null);
  const justSavedTimer = useRef<number | null>(null);
  const docRevisionRef = useRef(0);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const supabaseActive = isSupabaseConfigured();

  // Load project from repository
  useEffect(() => {
    if (!user || !projectId) return;
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    repository
      .getProject(user, projectId)
      .then((proj) => {
        if (cancelled) return;
        if (!proj) {
          setNotFound(true);
          return;
        }
        // Check if an unsaved recovery snapshot exists from an interrupted session / immediate refresh
        let initialDoc = proj.document;
        let recoveredUnsaved = false;
        try {
          const rawRecovery = localStorage.getItem(`mendaraa_recovery_${projectId}`);
          if (rawRecovery) {
            const parsed = JSON.parse(rawRecovery) as typeof proj.document;
            if (parsed && parsed.projectId === proj.document.projectId && Array.isArray(parsed.pages)) {
              initialDoc = parsed;
              recoveredUnsaved = true;
            }
          }
        } catch {
          // ignore malformed recovery
        }
        loadDocument(initialDoc);
        if (recoveredUnsaved) {
          setSaveStatus('dirty');
        }
        setTplName(`${proj.name} Template`);
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, projectId, loadDocument]);

  // Race-safe continuous autosave + local recovery draft + Supabase/IndexedDB sync
  const persistNow = async (manual = false): Promise<boolean> => {
    // If a save is already running, wait for it then re-check if newer edits arrived
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
      if (useEditorStore.getState().saveStatus === 'saved' && !manual) {
        return true;
      }
    }

    const currentDoc = useEditorStore.getState().document;
    if (!user || !projectId || !currentDoc) return false;
    const revAtStart = docRevisionRef.current;
    setSaveStatus('saving');
    setSaveErrorMsg(null);

    const task = (async () => {
      try {
        const saved = await repository.saveProjectDocument(user, projectId, currentDoc, {
          name: currentDoc.name,
        });

        // If user edited again while this save was in flight, keep dirty & immediately queue next save
        if (docRevisionRef.current !== revAtStart) {
          setSaveStatus('dirty');
          return false;
        }

        setSaveStatus('saved', saved.updatedAt);
        if (manual) {
          setJustSaved(true);
          if (justSavedTimer.current) window.clearTimeout(justSavedTimer.current);
          justSavedTimer.current = window.setTimeout(() => setJustSaved(false), 2400);
        }
        try {
          localStorage.removeItem(`mendaraa_recovery_${projectId}`);
        } catch {
          // ignore
        }
        return true;
      } catch (err) {
        setSaveStatus('error');
        setSaveErrorMsg(err instanceof Error ? err.message : 'Gagal sinkronisasi ke database');
        return false;
      } finally {
        inFlightSaveRef.current = null;
      }
    })();

    inFlightSaveRef.current = task;
    const ok = await task;
    // If newer edits arrived during flight, flush them right away
    if (!ok && docRevisionRef.current !== revAtStart && useEditorStore.getState().saveStatus === 'dirty') {
      return persistNow(manual);
    }
    return ok;
  };

  // Cmd+S / Ctrl+S manual save shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistNow(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, projectId]);

  useEffect(() => {
    if (!document || saveStatus !== 'dirty' || !projectId) return;
    docRevisionRef.current += 1;
    try {
      localStorage.setItem(`mendaraa_recovery_${projectId}`, JSON.stringify(document));
    } catch {
      // ignore quota — IndexedDB handles full persistence
    }
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      void persistNow();
    }, 400);
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [document, saveStatus, projectId]);

  // Flush pending changes when tab is hidden, page is refreshed, or Editor unmounts (SPA navigation)
  useEffect(() => {
    const flushIfDirty = () => {
      const state = useEditorStore.getState();
      if (state.saveStatus === 'dirty' && state.document && projectId && user) {
        try {
          localStorage.setItem(`mendaraa_recovery_${projectId}`, JSON.stringify(state.document));
        } catch {
          // ignore quota
        }
        void repository.saveProjectDocument(user, projectId, state.document, {
          name: state.document.name,
        });
      }
    };
    const onVisChange = () => {
      if (window.document.visibilityState === 'hidden') flushIfDirty();
    };
    window.addEventListener('pagehide', flushIfDirty);
    window.document.addEventListener('visibilitychange', onVisChange);
    return () => {
      flushIfDirty();
      window.removeEventListener('pagehide', flushIfDirty);
      window.document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [user, projectId]);

  if (loading) {
    return (
      <div className="animate-page-enter flex h-screen items-center justify-center bg-[var(--bg)] text-xs font-medium text-[var(--muted)]">
        Opening Mendaraa Visual Studio...
      </div>
    );
  }

  if (notFound || !document || !projectId) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-stone-50">
        <p className="text-sm font-medium text-stone-700">Project not found or access denied.</p>
        <Link to="/dashboard" className="rounded-xl bg-stone-900 px-4 py-2 text-xs text-white">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const handleSaveAsTemplate = (e: React.FormEvent, alsoDownloadJson = false) => {
    e.preventDefault();
    if (!user || !tplName.trim()) return;
    const cleanName = tplName.trim();
    repository.saveCustomTemplate(user, document, cleanName, tplCat, {
      description: tplDesc.trim() || undefined,
      author: user.fullName,
    });
    if (alsoSaveTheme) {
      repository.saveCustomTheme(user, {
        ...document.theme,
        name: cleanName,
      });
    }
    if (alsoDownloadJson) {
      downloadMendaraaTemplateJson(document, {
        name: cleanName,
        category: tplCat,
        description: tplDesc.trim() || undefined,
        author: user.fullName,
      });
      setJustExportedJson(true);
      window.setTimeout(() => setJustExportedJson(false), 2400);
    }
    setSaveTplOpen(false);
    setTplSavedFeedback(true);
    window.setTimeout(() => setTplSavedFeedback(false), 2400);
  };

  const handleQuickExportJson = () => {
    downloadMendaraaTemplateJson(document, {
      name: document.name,
      category: tplCat,
      author: user?.fullName,
    });
    setJustExportedJson(true);
    window.setTimeout(() => setJustExportedJson(false), 2400);
  };

  return (
    <div className="animate-editor-enter flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]">
      <FontLoader document={document} />

      {/* Invelo Dark Studio Top Toolbar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--panel)] px-3.5 text-[var(--panel-ink)]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={navigatingTo !== null}
            onClick={async () => {
              setNavigatingTo('dashboard');
              await persistNow();
              setNavigatingTo(null);
              navigate('/dashboard');
            }}
            aria-label="Back to dashboard"
            title="Simpan & kembali ke Dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[var(--panel-2)] text-[var(--panel-muted)] transition-all hover:bg-[var(--panel-3)] hover:text-white active:scale-95 disabled:opacity-60"
          >
            {navigatingTo === 'dashboard' ? (
              <Loader2 className="h-4 w-4 animate-spin text-white" />
            ) : (
              <ArrowLeft className="h-4 w-4" />
            )}
          </button>
          <input
            type="text"
            aria-label="Project name"
            value={document.name}
            onChange={(e) => updateDocumentMeta({ name: e.target.value })}
            className="w-44 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-white hover:border-white/15 focus:border-[var(--accent)] focus:outline-none sm:w-56"
          />

          <div className="hidden items-center gap-1 border-l border-white/10 pl-2 sm:flex">
            <button
              type="button"
              onClick={undo}
              disabled={history.length === 0}
              title="Undo (⌘Z)"
              aria-label="Undo"
              className="rounded-lg p-1.5 text-[var(--panel-muted)] transition-all hover:bg-[var(--panel-2)] hover:text-white active:scale-90 disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              title="Redo (⌘⇧Z)"
              aria-label="Redo"
              className="rounded-lg p-1.5 text-[var(--panel-muted)] transition-all hover:bg-[var(--panel-2)] hover:text-white active:scale-90 disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          <span
            title={saveErrorMsg ?? (supabaseActive ? 'Terhubung ke Supabase Database' : 'Mode penyimpanan lokal')}
            className={`hidden rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-colors md:inline-flex md:items-center md:gap-1 ${
              saveStatus === 'error'
                ? 'bg-rose-500/15 text-rose-300'
                : saveStatus === 'saving'
                  ? 'bg-amber-500/15 text-amber-200'
                  : saveStatus === 'dirty'
                    ? 'bg-white/10 text-amber-300'
                    : 'bg-emerald-500/12 text-emerald-300'
            }`}
          >
            {saveStatus === 'saved' && (
              <>
                <Cloud className="h-3 w-3" />
                <span>{supabaseActive ? 'Supabase Synced' : 'Saved'}</span>
              </>
            )}
            {saveStatus === 'saving' && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Syncing...</span>
              </>
            )}
            {saveStatus === 'dirty' && (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                <span>Unsaved</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <AlertCircle className="h-3 w-3" />
                <span>Sync failed</span>
              </>
            )}
          </span>
        </div>

        {/* Center Device & Canvas Controls */}
        <div className="flex items-center gap-2">
          {(() => {
            const desktopEnabled = document.publish.desktopViewEnabled !== false;
            const tabletEnabled = document.publish.tabletViewEnabled !== false;
            const isMobileOnly = !desktopEnabled && !tabletEnabled;
            const bpOptions = [
              ...(desktopEnabled
                ? [
                    {
                      value: 'desktop' as const,
                      label: <Monitor className="h-3.5 w-3.5" />,
                      ariaLabel: 'Desktop layout',
                      title: 'Desktop layout',
                    },
                  ]
                : []),
              ...(tabletEnabled
                ? [
                    {
                      value: 'tablet' as const,
                      label: <Tablet className="h-3.5 w-3.5" />,
                      ariaLabel: 'Tablet layout',
                      title: 'Tablet layout',
                    },
                  ]
                : []),
              {
                value: 'mobile' as const,
                label: <Smartphone className="h-3.5 w-3.5" />,
                ariaLabel: 'Mobile layout',
                title: 'Mobile layout',
              },
            ];
            return (
              <div className="relative flex items-center gap-1.5">
                <SlidingPillGroup
                  ariaLabel="Responsive canvas breakpoint"
                  value={breakpoint}
                  onChange={setBreakpoint}
                  variant="dark-track"
                  size="sm"
                  options={bpOptions}
                />
                <button
                  type="button"
                  onClick={() => setViewMenuOpen((v) => !v)}
                  title="Atur view aktif (Aktifkan/nonaktifkan Desktop & Tablet atau mode Mobile Only)"
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold transition ${
                    isMobileOnly
                      ? 'bg-[var(--accent)]/20 text-[var(--accent)] ring-1 ring-[var(--accent)]/50'
                      : !desktopEnabled || !tabletEnabled
                        ? 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-400/40'
                        : 'bg-[var(--panel-2)] text-[var(--panel-muted)] hover:text-white'
                  }`}
                >
                  <span>
                    {isMobileOnly
                      ? 'Mobile Only'
                      : !desktopEnabled
                        ? 'No Desktop'
                        : !tabletEnabled
                          ? 'No Tablet'
                          : 'Views'}
                  </span>
                </button>
                {viewMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setViewMenuOpen(false)}
                    />
                    <div className="absolute left-0 top-9 z-50 w-60 rounded-2xl border border-white/10 bg-[var(--panel)] p-3 text-xs text-white shadow-2xl">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                          Tampilan Aktif
                        </span>
                        <button
                          type="button"
                          onClick={() => setMobileOnlyMode(!isMobileOnly)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                            isMobileOnly
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-white/10 text-white/80 hover:bg-white/20'
                          }`}
                        >
                          {isMobileOnly ? 'Mobile Only ✓' : 'Khusus Mobile'}
                        </button>
                      </div>
                      <p className="mb-2.5 text-[10.5px] leading-relaxed text-white/55">
                        View yang dinonaktifkan otomatis menampilkan versi Mobile rapi di tengah layar.
                      </p>
                      <div className="space-y-1.5">
                        <label className="flex cursor-pointer items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 hover:bg-white/10">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Monitor className="h-3.5 w-3.5 text-white/70" />
                            <span>Desktop</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={desktopEnabled}
                            onChange={(e) => setViewEnabled('desktop', e.target.checked)}
                            className="h-3.5 w-3.5 accent-[var(--accent)]"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 hover:bg-white/10">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Tablet className="h-3.5 w-3.5 text-white/70" />
                            <span>Tablet</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={tabletEnabled}
                            onChange={(e) => setViewEnabled('tablet', e.target.checked)}
                            className="h-3.5 w-3.5 accent-[var(--accent)]"
                          />
                        </label>
                        <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5 opacity-80">
                          <span className="flex items-center gap-1.5 font-medium">
                            <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                            <span>Mobile</span>
                          </span>
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300">
                            Aktif
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          <div className="hidden items-center gap-1 rounded-full bg-[var(--panel-2)] px-2 py-1 lg:flex">
            <button
              type="button"
              onClick={() => setZoom(zoom - 0.1)}
              aria-label="Zoom out"
              className="p-0.5 text-[var(--panel-muted)] hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center text-[11px] font-semibold tabular-nums text-white">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom(zoom + 0.1)}
              aria-label="Zoom in"
              className="p-0.5 text-[var(--panel-muted)] hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="hidden items-center gap-0.5 xl:flex">
            <button
              type="button"
              onClick={toggleGrid}
              title="Toggle grid"
              aria-label="Toggle grid"
              className={`rounded-lg p-1.5 transition-all active:scale-90 ${
                showGrid
                  ? 'bg-[var(--accent)]/20 text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                  : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleSnapToGrid}
              title="Toggle snap"
              aria-label="Toggle snap"
              className={`rounded-lg p-1.5 transition-all active:scale-90 ${
                snapToGrid
                  ? 'bg-[var(--accent)]/20 text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                  : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
              }`}
            >
              <Magnet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleRulers}
              title="Toggle rulers"
              aria-label="Toggle rulers"
              className={`rounded-lg p-1.5 transition-all active:scale-90 ${
                showRulers
                  ? 'bg-[var(--accent)]/20 text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                  : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutModalOpen(true)}
              title="Atur & Simpan Susunan Panel Studio (Layout)"
              aria-label="Customize studio workspace layout"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
                layoutModalOpen
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--panel-muted)] hover:bg-[var(--panel-2)] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Layout</span>
            </button>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={saveStatus === 'saving'}
            onClick={() => void persistNow(true)}
            title={
              saveErrorMsg
                ? `Sync gagal: ${saveErrorMsg} — klik untuk coba lagi`
                : supabaseActive
                  ? 'Simpan & sinkronkan ke Supabase (⌘S)'
                  : 'Simpan perubahan (⌘S)'
            }
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95 disabled:cursor-wait ${
              saveStatus === 'saving'
                ? 'bg-[var(--accent)]/25 text-white ring-1 ring-[var(--accent)]/60'
                : saveStatus === 'error'
                  ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/60 hover:bg-rose-500/35'
                  : justSaved
                    ? 'animate-btn-pop bg-emerald-500 text-white shadow-[0_0_16px_-3px_rgba(16,185,129,0.65)]'
                    : saveStatus === 'dirty'
                      ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50 hover:bg-amber-500/30'
                      : 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-500/25'
            }`}
          >
            {saveStatus === 'saving' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Syncing...</span>
              </>
            ) : saveStatus === 'error' ? (
              <>
                <AlertCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Retry Save</span>
              </>
            ) : justSaved ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{supabaseActive ? 'Synced!' : 'Saved!'}</span>
              </>
            ) : saveStatus === 'dirty' ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Save</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{supabaseActive ? 'Synced' : 'Saved'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSaveTplOpen(true)}
            title="Simpan sebagai Template / Tema Reusable"
            className={`hidden h-8 items-center justify-center gap-1 rounded-full transition-all duration-200 active:scale-95 lg:inline-flex ${
              tplSavedFeedback
                ? 'animate-btn-pop bg-emerald-500 px-3 text-xs font-semibold text-white shadow-[0_0_14px_-3px_rgba(16,185,129,0.6)]'
                : 'w-8 bg-[var(--panel-2)] text-[var(--panel-muted)] hover:bg-[var(--panel-3)] hover:text-white'
            }`}
          >
            {tplSavedFeedback ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleQuickExportJson}
            title="Export desain ini sebagai file JSON Mendaraa (bisa dibagikan & di-import kembali)"
            className={`hidden h-8 items-center justify-center gap-1 rounded-full transition-all duration-200 active:scale-95 lg:inline-flex ${
              justExportedJson
                ? 'animate-btn-pop bg-emerald-500 px-3 text-xs font-semibold text-white shadow-[0_0_14px_-3px_rgba(16,185,129,0.6)]'
                : 'w-8 bg-[var(--panel-2)] text-[var(--panel-muted)] hover:bg-[var(--panel-3)] hover:text-white'
            }`}
          >
            {justExportedJson ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>JSON</span>
              </>
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all duration-200 active:scale-95 ${
              previewOpen
                ? 'bg-white text-[var(--panel)] shadow-sm'
                : 'bg-[var(--panel-2)] text-white hover:bg-[var(--panel-3)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            type="button"
            disabled={navigatingTo !== null}
            onClick={async () => {
              setNavigatingTo('guests');
              await persistNow();
              setNavigatingTo(null);
              navigate(`/projects/${projectId}/guests`);
            }}
            className="hidden h-8 items-center gap-1.5 rounded-full bg-[var(--panel-2)] px-3 text-xs font-semibold text-white transition-all duration-200 hover:bg-[var(--panel-3)] active:scale-95 disabled:opacity-60 md:inline-flex"
          >
            {navigatingTo === 'guests' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Users className="h-3.5 w-3.5" />
            )}
            <span>{navigatingTo === 'guests' ? 'Syncing...' : 'Guests'}</span>
          </button>

          <button
            type="button"
            disabled={navigatingTo !== null}
            onClick={async () => {
              setNavigatingTo('publish');
              await persistNow();
              setNavigatingTo(null);
              navigate(`/projects/${projectId}/publish`);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] shadow-[0_4px_14px_-4px_rgba(235,94,40,0.55)] transition-all duration-200 hover:bg-[var(--accent-hi)] hover:shadow-[0_6px_18px_-4px_rgba(235,94,40,0.65)] active:scale-95 disabled:opacity-60"
          >
            {navigatingTo === 'publish' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Globe className="h-3.5 w-3.5" />
            )}
            <span>{navigatingTo === 'publish' ? 'Syncing...' : 'Publish'}</span>
          </button>
        </div>
      </header>

      {/* Horizontal Single-Row Tools Strip (toggleable via Layout) */}
      {studioLayout.showTopTools && (
        <TopToolsBar
          activeTool={activeTopTool}
          onSelectTool={(type) =>
            setToolRequest((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }))
          }
        />
      )}

      {/* Dynamic Dockable Editor Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {studioLayout.showLeftPanels && (
          <LeftSidebar
            externalToolRequest={toolRequest}
            onActiveToolChange={setActiveTopTool}
          />
        )}

        {studioLayout.showPreview && studioLayout.previewDock === 'left' && (
          <RightPreviewSidebar
            dock="left"
            onHide={() => updateStudioLayout({ ...studioLayout, showPreview: false })}
          />
        )}

        {studioLayout.showTimeline && studioLayout.timelineDock === 'left' && (
          <AnimationTimeline
            dock="left"
            onChangeDock={(dock) => updateStudioLayout({ ...studioLayout, timelineDock: dock })}
            onHide={() => updateStudioLayout({ ...studioLayout, showTimeline: false })}
          />
        )}

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Floating Contextual Editing Tools Pill centered over canvas */}
          <ContextualEditingBar />
          <CanvasWorkspace />
          {studioLayout.showTimeline && studioLayout.timelineDock === 'bottom' && (
            <AnimationTimeline
              dock="bottom"
              onChangeDock={(dock) => updateStudioLayout({ ...studioLayout, timelineDock: dock })}
              onHide={() => updateStudioLayout({ ...studioLayout, showTimeline: false })}
            />
          )}
          {studioLayout.showPreview && studioLayout.previewDock === 'bottom' && (
            <RightPreviewSidebar
              dock="bottom"
              onHide={() => updateStudioLayout({ ...studioLayout, showPreview: false })}
            />
          )}
        </div>

        {studioLayout.showTimeline && studioLayout.timelineDock === 'right' && (
          <AnimationTimeline
            dock="right"
            onChangeDock={(dock) => updateStudioLayout({ ...studioLayout, timelineDock: dock })}
            onHide={() => updateStudioLayout({ ...studioLayout, showTimeline: false })}
          />
        )}

        {studioLayout.showPreview && studioLayout.previewDock === 'right' && (
          <RightPreviewSidebar
            dock="right"
            onHide={() => updateStudioLayout({ ...studioLayout, showPreview: false })}
          />
        )}
      </div>

      {/* Customizable Workspace Layout Modal */}
      <WorkspaceLayoutModal
        open={layoutModalOpen}
        onClose={() => setLayoutModalOpen(false)}
        layout={studioLayout}
        onChangeLayout={updateStudioLayout}
        savedLayouts={savedLayouts}
        onSaveLayout={async (name) => {
          if (!user) return;
          const saved = await repository.saveStudioLayout(user, name, studioLayout);
          setSavedLayouts((prev) => [
            saved,
            ...prev.filter((l) => l.name.toLowerCase() !== saved.name.toLowerCase()),
          ]);
        }}
        onDeleteSavedLayout={async (id) => {
          if (!user) return;
          await repository.deleteStudioLayout(user, id);
          setSavedLayouts((prev) => prev.filter((l) => l.id !== id));
        }}
      />

      {/* Full-Screen Continuous Live Website Preview */}
      <FullScreenPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        document={document}
        initialMode="desktop"
      />

      {/* Save as Reusable Template, Theme & Export JSON Modal */}
      <ModalDialog
        open={saveTplOpen}
        onClose={() => setSaveTplOpen(false)}
        title="Simpan sebagai Template / Tema & Export JSON"
        subtitle="Gunakan kembali kapan saja di Template Library, atau download file .json untuk dibagikan dan di-import di mana saja."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => handleSaveAsTemplate(e, false)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-700">Nama Template / Tema</label>
            <input
              type="text"
              required
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Kategori</label>
            <select
              value={tplCat}
              onChange={(e) => setTplCat(e.target.value as TemplateCategory)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option value="wedding">Wedding</option>
              <option value="engagement">Engagement</option>
              <option value="birthday">Birthday</option>
              <option value="graduation">Graduation</option>
              <option value="corporate">Corporate</option>
              <option value="minimalist">Minimalist</option>
              <option value="elegant">Elegant</option>
              <option value="luxury">Luxury</option>
              <option value="modern">Modern</option>
              <option value="traditional">Traditional</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">
              Deskripsi Singkat (Opsional)
            </label>
            <input
              type="text"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="Misal: Tema undangan floral elegan 5 halaman"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={alsoSaveTheme}
              onChange={(e) => setAlsoSaveTheme(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent)]"
            />
            <span>Simpan juga palet warna &amp; font ke Global Theme</span>
          </label>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSaveTplOpen(false)}
              className="inv-btn-secondary h-9 px-3.5 text-xs"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={(e) => handleSaveAsTemplate(e, true)}
              className="inv-btn-secondary h-9 px-3.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Simpan + Export JSON</span>
            </button>
            <button type="submit" className="inv-btn-primary h-9 px-4 text-xs">
              Simpan ke Library
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* AI Cutout Restore / Erase Brush Modal */}
      <CutoutRefinerModal />
    </div>
  );
}
