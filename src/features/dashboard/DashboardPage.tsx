import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Paintbrush,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { EventType, ProjectRecord, ProjectStatus } from '../../core/document/schema';
import { generateClientPin } from '../../core/utils/clientPortalAuth';
import { SYSTEM_TEMPLATES, type TemplateDefinition } from '../../core/templates/catalog';
import { repository, type WorkspaceRecord } from '../../services/repository';
import { getProjectHandle } from '../../core/utils/tokens';
import { useAuthStore } from '../../services/authStore';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import {
  CircularHealthRing,
  SplineAreaChart,
  type SplineSeriesPoint,
} from '../../components/charts/InveloCharts';

const STATUS_PILL: Record<ProjectStatus, { bg: string; text: string; dot: string }> = {
  draft: { bg: 'var(--warn-soft)', text: 'var(--warn)', dot: '#c28a1d' },
  published: { bg: 'var(--good-soft)', text: 'var(--good)', dot: 'var(--live)' },
  unpublished: { bg: 'var(--info-soft)', text: 'var(--info)', dot: 'var(--info)' },
  archived: { bg: 'var(--well)', text: 'var(--muted)', dot: 'var(--muted)' },
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function InvitationSlideThumbnail({ project }: { project: ProjectRecord }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ width: number; height: number }>({
    width: 360,
    height: 204,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBox({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const firstPage = project.document.pages[0];
  const hasSlideContent =
    Boolean(firstPage) &&
    (firstPage.components.some((c) => !c.hidden) ||
      firstPage.background.type === 'image' ||
      firstPage.background.type === 'video' ||
      firstPage.background.type === 'gradient');

  if (!firstPage || !hasSlideContent) {
    return (
      <div
        ref={containerRef}
        className="flex h-full w-full items-center justify-center p-5"
        style={{
          backgroundColor:
            firstPage?.background.type === 'color'
              ? firstPage.background.color
              : project.document.theme.backgroundColor,
          color: project.document.theme.textColor,
        }}
      >
        <div className="text-center">
          <div
            className="text-[10px] font-bold uppercase tracking-[0.2em]"
            style={{ color: project.document.theme.primaryColor }}
          >
            {project.eventType}
          </div>
          <div
            className="mt-1 line-clamp-1 text-2xl font-semibold"
            style={{ fontFamily: project.document.theme.headingFont }}
          >
            {project.name}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="pointer-events-none h-full w-full overflow-hidden transition-transform duration-300 group-hover:scale-[1.02]"
    >
      <PageRenderer
        page={firstPage}
        theme={project.document.theme}
        breakpoint="desktop"
        mode="preview"
        viewportSize={box}
        seamless
        guest={{ displayName: 'Tamu Undangan' }}
      />
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [allProjects, setAllProjects] = useState<ProjectRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [totalGuests, setTotalGuests] = useState(0);
  const [totalRsvps, setTotalRsvps] = useState(0);
  const [totalVisits, setTotalVisits] = useState(0);
  const [visitTimestamps, setVisitTimestamps] = useState<string[]>([]);
  const [rsvpTimestamps, setRsvpTimestamps] = useState<string[]>([]);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('just now');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [chartRange, setChartRange] = useState<'6m' | '12m'>('12m');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEventType, setNewEventType] = useState<EventType>('wedding');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('blank');
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);

  // Workspace CRUD modals
  const [wsCreateOpen, setWsCreateOpen] = useState(false);
  const [wsNewName, setWsNewName] = useState('');
  const [wsNewDesc, setWsNewDesc] = useState('');
  const [wsCreating, setWsCreating] = useState(false);
  const [wsEditTarget, setWsEditTarget] = useState<WorkspaceRecord | null>(null);
  const [wsEditName, setWsEditName] = useState('');
  const [wsEditDesc, setWsEditDesc] = useState('');
  const [wsSaving, setWsSaving] = useState(false);
  const [wsDeleteTarget, setWsDeleteTarget] = useState<WorkspaceRecord | null>(null);
  const [wsError, setWsError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(e.target as Node)) {
        setWorkspaceMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [workspaceMenuOpen]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(() => {
    if (!user) return null;
    return repository.getActiveWorkspaceId(user);
  });
  const [editTarget, setEditTarget] = useState<ProjectRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editEventType, setEditEventType] = useState<EventType>('wedding');
  const [editStatus, setEditStatus] = useState<ProjectStatus>('draft');
  const [savingEdit, setSavingEdit] = useState(false);

  // Client Portal PIN management inside Edit Workspace modal
  const [editPinDraft, setEditPinDraft] = useState('');
  const [editLastSavedPin, setEditLastSavedPin] = useState<string | null>(null);
  const [savingEditPin, setSavingEditPin] = useState(false);
  const [editPinFeedback, setEditPinFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [copiedPinBundle, setCopiedPinBundle] = useState(false);

  useEffect(() => {
    setEditPinDraft('');
    setEditLastSavedPin(null);
    setEditPinFeedback(null);
    setCopiedPinBundle(false);
  }, [editTarget?.id]);

  const [copiedWorkspaceId, setCopiedWorkspaceId] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_BASE_URL || 'https://mendaraa.com';

  const templates = useMemo(() => repository.listTemplates(user), [user]);

  const loadProjects = async (forcedWorkspaceId?: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const wsList = await repository.listWorkspaces(user);
      setWorkspaces(wsList);

      const preferredWsId =
        forcedWorkspaceId ?? activeWorkspaceId ?? repository.getActiveWorkspaceId(user);
      const resolvedWs = wsList.find((w) => w.id === preferredWsId) ?? wsList[0];
      const currentWsId = resolvedWs?.id ?? user.workspaceId;
      if (currentWsId !== activeWorkspaceId) {
        setActiveWorkspaceId(currentWsId);
        repository.setActiveWorkspaceId(currentWsId);
      }

      const [everyProject, wsProjects] = await Promise.all([
        repository.listProjects(user),
        repository.listProjects(user, currentWsId),
      ]);
      setAllProjects(everyProject);
      setProjects(wsProjects);

      let guestsSum = 0;
      let rsvpsSum = 0;
      let visitsSum = 0;
      const allVisitTs: string[] = [];
      const allRsvpTs: string[] = [];
      await Promise.all(
        wsProjects.map(async (p) => {
          const [g, a, evts, rsvps] = await Promise.all([
            repository.listGuests(user, p.id),
            repository.getProjectAnalytics(user, p.id),
            repository.listProjectAnalyticsEvents(user, p.id),
            repository.listRsvps(user, p.id),
          ]);
          guestsSum += g.length;
          rsvpsSum += a.attendingCount;
          visitsSum += a.totalVisits;
          for (const e of evts) {
            if (e.eventType === 'page_view' || e.eventType === 'guest_view') {
              allVisitTs.push(e.createdAt);
            }
          }
          for (const r of rsvps) {
            allRsvpTs.push(r.submittedAt);
          }
        })
      );
      setTotalGuests(guestsSum);
      setTotalRsvps(rsvpsSum);
      setTotalVisits(visitsSum);
      setVisitTimestamps(allVisitTs);
      setRsvpTimestamps(allRsvpTs);
      setLastUpdatedLabel(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    const onChanged = () => loadProjects();
    window.addEventListener('mendaraa:workspaces-changed', onChanged);
    return () => window.removeEventListener('mendaraa:workspaces-changed', onChanged);
  }, [user]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchesSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.eventType.toLowerCase().includes(search.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [projects, statusFilter, search]);

  const stats = useMemo(
    () => ({
      total: projects.length,
      published: projects.filter((p) => p.status === 'published').length,
      drafts: projects.filter((p) => p.status === 'draft').length,
    }),
    [projects]
  );

  const healthScore = useMemo(() => {
    if (projects.length === 0) return 0;
    const baseCreated = 25;
    const pubPoints = Math.round((stats.published / projects.length) * 30);
    const guestPoints = totalGuests > 0 ? 15 + Math.min(10, totalGuests) : 0;
    const engagementPoints = (totalVisits > 0 ? 10 : 0) + (totalRsvps > 0 ? 10 : 0);
    return Math.min(100, baseCreated + pubPoints + guestPoints + engagementPoints);
  }, [projects.length, stats.published, totalGuests, totalVisits, totalRsvps]);

  const chartData = useMemo<SplineSeriesPoint[]>(() => {
    const monthCount = chartRange === '6m' ? 6 : 12;
    const now = new Date();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Build exact rolling calendar month buckets ending at the current month
    const buckets: Array<{ key: string; label: string; primary: number; secondary: number }> = [];
    const bucketMap = new Map<string, number>();

    for (let offset = monthCount - 1; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      bucketMap.set(key, buckets.length);
      buckets.push({
        key,
        label: monthNames[d.getMonth()],
        primary: 0,
        secondary: 0,
      });
    }

    for (const ts of visitTimestamps) {
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const idx = bucketMap.get(key);
      if (idx !== undefined) buckets[idx].primary += 1;
    }

    for (const ts of rsvpTimestamps) {
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const idx = bucketMap.get(key);
      if (idx !== undefined) buckets[idx].secondary += 1;
    }

    return buckets.map(({ label, primary, secondary }) => ({ label, primary, secondary }));
  }, [chartRange, visitTimestamps, rsvpTimestamps]);

  const engagementBadge = useMemo(() => {
    if (chartData.length < 2) {
      return { text: 'No views yet', positive: false, neutral: true };
    }
    const curr = chartData[chartData.length - 1].primary;
    const prev = chartData[chartData.length - 2].primary;
    if (curr === 0 && prev === 0) {
      return { text: 'No views yet', positive: false, neutral: true };
    }
    if (prev === 0 && curr > 0) {
      return { text: `+${curr} this month`, positive: true, neutral: false };
    }
    const pct = Math.round(((curr - prev) / prev) * 100);
    return {
      text: `${pct >= 0 ? '+' : ''}${pct}% vs last mo`,
      positive: pct >= 0,
      neutral: false,
    };
  }, [chartData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newName.trim()) return;
    setCreating(true);
    try {
      const tpl: TemplateDefinition | null =
        selectedTemplateId === 'blank'
          ? null
          : templates.find((t) => t.id === selectedTemplateId) ?? null;
      const created = await repository.createProject(user, {
        name: newName.trim(),
        eventType: newEventType,
        template: tpl,
        workspaceId: activeWorkspaceId ?? undefined,
      });
      setCreateOpen(false);
      setNewName('');
      navigate(`/editor/${created.id}`);
    } finally {
      setCreating(false);
    }
  };

  const handleQuickUseTemplate = async (tpl: TemplateDefinition) => {
    if (!user) return;
    const created = await repository.createProject(user, {
      name: tpl.name,
      eventType: tpl.eventType,
      template: tpl,
      workspaceId: activeWorkspaceId ?? undefined,
    });
    navigate(`/editor/${created.id}`);
  };

  const handleDuplicate = async (projectId: string) => {
    if (!user) return;
    await repository.duplicateProject(user, projectId);
    window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
    await loadProjects();
  };

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget) return;
    await repository.deleteProject(user, deleteTarget.id);
    setDeleteTarget(null);
    window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
    await loadProjects();
  };

  const handleCopyWorkspaceUrl = (project: ProjectRecord) => {
    const handle = getProjectHandle(project);
    navigator.clipboard.writeText(`${origin}/w/${handle}`);
    setCopiedWorkspaceId(project.id);
    window.setTimeout(() => setCopiedWorkspaceId(null), 1600);
  };

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  const projectCountByWorkspace = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of allProjects) {
      counts[p.workspaceId] = (counts[p.workspaceId] ?? 0) + 1;
    }
    return counts;
  }, [allProjects]);

  const handleSelectWorkspace = (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    repository.setActiveWorkspaceId(workspaceId);
    setWorkspaceMenuOpen(false);
    window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
    void loadProjects(workspaceId);
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !wsNewName.trim()) return;
    setWsCreating(true);
    setWsError(null);
    try {
      const created = await repository.createWorkspace(user, {
        name: wsNewName.trim(),
        description: wsNewDesc.trim(),
      });
      repository.setActiveWorkspaceId(created.id);
      setActiveWorkspaceId(created.id);
      setWsNewName('');
      setWsNewDesc('');
      setWsCreateOpen(false);
      window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
      await loadProjects(created.id);
    } finally {
      setWsCreating(false);
    }
  };

  const handleSaveWorkspaceRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !wsEditTarget || !wsEditName.trim()) return;
    setWsSaving(true);
    try {
      await repository.updateWorkspace(user, wsEditTarget.id, {
        name: wsEditName.trim(),
        description: wsEditDesc.trim(),
      });
      setWsEditTarget(null);
      window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
      await loadProjects();
    } finally {
      setWsSaving(false);
    }
  };

  const handleConfirmDeleteWorkspace = async () => {
    if (!user || !wsDeleteTarget) return;
    setWsError(null);
    try {
      await repository.deleteWorkspace(user, wsDeleteTarget.id);
      setWsDeleteTarget(null);
      window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
      await loadProjects(repository.getActiveWorkspaceId(user));
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Gagal menghapus workspace.');
    }
  };

  const handleSaveWorkspaceEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editTarget || !editName.trim()) return;
    setSavingEdit(true);
    try {
      await repository.updateProjectMeta(user, editTarget.id, {
        name: editName.trim(),
        eventType: editEventType,
        status: editStatus,
      });
      setEditTarget(null);
      window.dispatchEvent(new CustomEvent('mendaraa:workspaces-changed'));
      await loadProjects();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveEditModalPin = async () => {
    if (!user || !editTarget || !editPinDraft.trim()) return;
    setSavingEditPin(true);
    setEditPinFeedback(null);
    try {
      const updated = await repository.setProjectClientPin(user, editTarget.id, editPinDraft.trim());
      const cleanPin = editPinDraft.replace(/\s+/g, '').trim();
      setEditTarget(updated);
      setEditLastSavedPin(cleanPin);
      setEditPinDraft('');
      setEditPinFeedback({ type: 'ok', text: 'PIN akses klien aktif.' });
      await loadProjects();
    } catch (err) {
      setEditPinFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan PIN.',
      });
    } finally {
      setSavingEditPin(false);
    }
  };

  const handleDisableEditModalPin = async () => {
    if (!user || !editTarget) return;
    setSavingEditPin(true);
    setEditPinFeedback(null);
    try {
      const updated = await repository.setProjectClientPin(user, editTarget.id, null);
      setEditTarget(updated);
      setEditLastSavedPin(null);
      setEditPinFeedback({ type: 'ok', text: 'PIN akses klien dinonaktifkan.' });
      await loadProjects();
    } catch (err) {
      setEditPinFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menonaktifkan PIN.',
      });
    } finally {
      setSavingEditPin(false);
    }
  };

  const firstName = (user?.fullName || 'Creator').split(/\s+/)[0];
  const latestProject = projects[0] ?? null;
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <>
      {/* Invelo Greeting Header */}
      <div className="flex flex-col justify-between gap-4 pb-6 pt-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[clamp(28px,2.8vw,38px)] font-semibold leading-[1.06] tracking-[-0.025em] text-[var(--ink)]">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1.5 text-[14px] font-medium text-[var(--muted)]">
            {todayLabel} ·{' '}
            <span className="font-semibold text-[var(--accent-text)]">
              {stats.published} published
            </span>
            , {stats.drafts} in draft · {totalGuests} invited guests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div ref={workspaceMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setWorkspaceMenuOpen((o) => !o)}
              className="inv-btn-secondary max-w-[260px] gap-2"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="truncate">{activeWorkspace?.name ?? 'Main Workspace'}</span>
              <span className="rounded-full bg-[var(--card-2)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                {projects.length}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
            </button>

            {workspaceMenuOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 rounded-[18px] bg-[var(--card)] p-2 shadow-2xl ring-1 ring-[var(--line-2)]">
                <div className="border-b border-[var(--line)] px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Workspaces ({workspaces.length})
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">
                    Tiap workspace menyimpan daftar desain undangannya sendiri secara terpisah.
                  </div>
                </div>

                <div className="mt-1 max-h-68 space-y-1 overflow-y-auto">
                  {workspaces.map((ws) => {
                    const isCurrent = ws.id === activeWorkspace?.id;
                    const count = projectCountByWorkspace[ws.id] ?? 0;
                    return (
                      <div
                        key={ws.id}
                        className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                          isCurrent
                            ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                            : 'text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectWorkspace(ws.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className={`truncate ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                              {ws.name}
                            </span>
                            {isCurrent && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
                          </div>
                          <div className="text-[10px] text-[var(--muted)]">
                            {count} {count === 1 ? 'invitation design' : 'invitation designs'}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setWorkspaceMenuOpen(false);
                              setWsEditTarget(ws);
                              setWsEditName(ws.name);
                              setWsEditDesc(ws.description ?? '');
                            }}
                            title="Edit workspace"
                            aria-label={`Edit workspace ${ws.name}`}
                            className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {workspaces.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setWorkspaceMenuOpen(false);
                                setWsError(null);
                                setWsDeleteTarget(ws);
                              }}
                              title="Hapus workspace"
                              aria-label={`Delete workspace ${ws.name}`}
                              className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-1.5 border-t border-[var(--line)] pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceMenuOpen(false);
                      setWsNewName('');
                      setWsNewDesc('');
                      setWsCreateOpen(true);
                    }}
                    className="flex w-full items-center justify-center rounded-full bg-[var(--panel)] py-2 text-xs font-semibold text-white hover:bg-[var(--panel-2)]"
                  >
                    + Add Workspace
                  </button>
                </div>
              </div>
            )}
          </div>

          <Link to="/templates" className="inv-btn-secondary">
            <span>Templates</span>
          </Link>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inv-btn-primary"
          >
            <span>Create an invitation</span>
          </button>
        </div>
      </div>

      {/* Top 2fr 1fr Analytics Row (Spline Chart + Studio Health Ring) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Dual-Series Spline Area Chart */}
        <section className="inv-card p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                Invitation Engagement
              </div>
              <div className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.025em] text-[var(--ink)]">
                {totalVisits}{' '}
                <span className="text-base font-medium text-[var(--muted)]">views</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold"
                  style={
                    engagementBadge.neutral
                      ? { backgroundColor: 'var(--well)', color: 'var(--muted)' }
                      : engagementBadge.positive
                        ? { backgroundColor: 'var(--good-soft)', color: 'var(--good)' }
                        : { backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }
                  }
                >
                  {engagementBadge.text}
                </span>
                <span>
                  {totalRsvps} confirmed RSVPs · {totalGuests} personalized guest tokens
                </span>
              </div>
            </div>

            {/* Segmented Pill Toggle */}
            <SlidingPillGroup
              ariaLabel="Chart time range"
              value={chartRange}
              onChange={setChartRange}
              variant="accent"
              options={[
                { value: '6m', label: '6 months' },
                { value: '12m', label: '12 months' },
              ]}
            />
          </div>

          <div className="mt-5">
            <SplineAreaChart
              data={chartData}
              primaryLabel="Invitation Views"
              secondaryLabel="RSVP Responses"
            />
          </div>
        </section>

        {/* Right: Studio Health Ring + Next Up */}
        <section className="inv-card flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              Studio health
            </h2>
            <p className="text-xs font-medium text-[var(--muted)]">Updated {lastUpdatedLabel}</p>

            <div className="mt-5 flex items-center gap-5">
              <CircularHealthRing score={healthScore} />
              <div className="flex-1 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--ink-2)]">Published rate</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold"
                    style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                  >
                    ● {stats.total ? Math.round((stats.published / stats.total) * 100) : 0}%
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--ink-2)]">Guest tokens</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold"
                    style={{ backgroundColor: 'var(--info-soft)', color: 'var(--info)' }}
                  >
                    ● {totalGuests}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--ink-2)]">Open drafts</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold"
                    style={{ backgroundColor: 'var(--good-soft)', color: 'var(--good)' }}
                  >
                    ● {stats.drafts}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[var(--line)] pt-4">
            <div className="mb-2.5 text-xs font-semibold text-[var(--muted)]">Next up</div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  latestProject ? navigate(`/editor/${latestProject.id}`) : setCreateOpen(true)
                }
                className="flex w-full items-center justify-between rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--card-2)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--well)] text-[var(--ink-2)]">
                    <Paintbrush className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[var(--ink)]">
                      {latestProject ? `Continue "${latestProject.name}"` : 'Start first invitation'}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">Open freeform visual studio</div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>

              <button
                type="button"
                onClick={() =>
                  latestProject
                    ? navigate(`/projects/${latestProject.id}/guests`)
                    : setCreateOpen(true)
                }
                className="flex w-full items-center justify-between rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--card-2)]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--well)] text-[var(--ink-2)]">
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[var(--ink)]">
                      Import guest CSV list
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      Generate personalized /g/ links
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* 4 Signature Invelo Pastel KPI Action Tiles */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className="flex flex-col justify-between rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-peach)' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/55 text-[var(--ink)]">
              <FileText className="h-4 w-4" />
            </span>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-white"
            >
              <span>Create new</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-5">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Total invitations</div>
            <div className="mt-0.5 text-3xl font-bold tracking-tight text-[var(--ink)]">
              {stats.total}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-2)]/80">
              {stats.drafts} in draft · {stats.published} live
            </div>
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-sky)' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/55 text-[var(--ink)]">
              <Globe className="h-4 w-4" />
            </span>
            <Link
              to={latestProject ? `/projects/${latestProject.id}/publish` : '/templates'}
              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-white"
            >
              <span>Publish desk</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-5">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Published live</div>
            <div className="mt-0.5 text-3xl font-bold tracking-tight text-[var(--ink)]">
              {stats.published}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-2)]/80">
              Edge-ready public URLs & QR
            </div>
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-sand)' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/55 text-[var(--ink)]">
              <Users className="h-4 w-4" />
            </span>
            <Link
              to={latestProject ? `/projects/${latestProject.id}/guests` : '/dashboard'}
              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-white"
            >
              <span>Guest list</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-5">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Invited guests</div>
            <div className="mt-0.5 text-3xl font-bold tracking-tight text-[var(--ink)]">
              {totalGuests}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-2)]/80">
              Unique personalized links issued
            </div>
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-[20px] p-5"
          style={{ backgroundColor: 'var(--tile-teal)' }}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/55 text-[var(--ink)]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <Link
              to="/templates"
              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-white"
            >
              <span>Templates</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-5">
            <div className="text-xs font-semibold text-[var(--ink-2)]">Confirmed RSVPs</div>
            <div className="mt-0.5 text-3xl font-bold tracking-tight text-[var(--ink)]">
              {totalRsvps}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-2)]/80">
              Attending guests recorded
            </div>
          </div>
        </div>
      </div>

      {/* Projects Section (Invelo Card Container) */}
      <section className="inv-card mt-6 p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--line)] pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              Your invitations
            </h2>
            <p className="text-xs font-medium text-[var(--muted)]">
              Manage drafts, published links, guest lists, and visual designs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invitations..."
                className="inv-input h-[38px] w-56 pl-9 text-xs"
              />
            </div>

            <SlidingPillGroup
              ariaLabel="Filter invitations by status"
              value={statusFilter}
              onChange={setStatusFilter}
              variant="dark-pill"
              size="sm"
              options={[
                { value: 'all', label: 'All' },
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
                { value: 'unpublished', label: 'Unpublished' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-52 animate-pulse rounded-[18px] bg-[var(--card-2)]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-[18px] border border-dashed border-[var(--line-2)] bg-[var(--card-2)]/50 p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-[var(--accent)]" />
            <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">
              {projects.length === 0 ? 'Create your first invitation' : 'No matching invitations'}
            </h3>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Start from a blank freeform canvas or pick an editable template below.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inv-btn-primary mt-5"
            >
              <span>Create an invitation</span>
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project) => {
              const pill = STATUS_PILL[project.status];
              return (
                <article
                  key={project.id}
                  className="group flex flex-col overflow-hidden rounded-[18px] bg-[var(--card)] shadow-[inset_0_0_0_1px_var(--line)] transition-all hover:bg-[var(--card-2)]/40"
                >
                  <Link
                    to={`/editor/${project.id}`}
                    className="relative block h-52 overflow-hidden border-b border-[var(--line)] bg-[var(--well)]"
                  >
                    <InvitationSlideThumbnail project={project} />
                    <span
                      className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize shadow-sm backdrop-blur-sm"
                      style={{ backgroundColor: pill.bg, color: pill.text }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: pill.dot }}
                      />
                      {project.status}
                    </span>
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="truncate text-sm font-semibold text-[var(--ink)]">
                        {project.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">
                        {project.document.pages.length}{' '}
                        {project.document.pages.length === 1 ? 'page' : 'pages'} · Updated{' '}
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </p>
                      {project.status === 'published' && project.slug && (
                        <Link
                          to={`/${project.slug}`}
                          target="_blank"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--good)] hover:underline"
                        >
                          <Globe className="h-3 w-3" />
                          <span>/{project.slug}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[var(--card-2)] px-2.5 py-1.5 text-[11px]">
                        <a
                          href={`/w/${getProjectHandle(project)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1 font-mono font-medium text-[var(--ink-2)] hover:text-[var(--accent-text)] hover:underline"
                        >
                          <span className="truncate">/w/{getProjectHandle(project)}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {project.document.publish.clientPortalEnabled && (
                            <span
                              title="PIN akses klien aktif"
                              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--good-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--good)]"
                            >
                              <KeyRound className="h-2.5 w-2.5" />
                              PIN
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyWorkspaceUrl(project)}
                            className="shrink-0 font-semibold text-[var(--accent-text)] hover:underline"
                          >
                            {copiedWorkspaceId === project.id ? 'Tersalin!' : 'Copy Link'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/editor/${project.id}`}
                          className="inline-flex h-8 items-center rounded-full bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hi)]"
                        >
                          Edit
                        </Link>
                        <Link
                          to={`/projects/${project.id}/guests`}
                          className="inline-flex h-8 items-center rounded-full bg-[var(--card-2)] px-3 text-xs font-semibold text-[var(--ink-2)] hover:bg-[var(--well)]"
                        >
                          Guests
                        </Link>
                        <Link
                          to={`/projects/${project.id}/publish`}
                          title="Publish & Analytics"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--card-2)] text-[var(--ink-2)] hover:bg-[var(--well)]"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicate(project.id)}
                          aria-label={`Duplicate ${project.name}`}
                          className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(project)}
                          aria-label={`Delete ${project.name}`}
                          className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recommended Templates Row */}
      <section className="inv-card mt-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[17px] font-semibold text-[var(--ink)]">Starter templates</h2>
            <p className="text-xs font-medium text-[var(--muted)]">
              Every template is 100% component-based and freely editable on the canvas.
            </p>
          </div>
          <Link
            to="/templates"
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
          >
            All templates →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SYSTEM_TEMPLATES.slice(0, 4).map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-[16px] bg-[var(--card-2)]/70 p-4 shadow-[inset_0_0_0_1px_var(--line)]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: tpl.accentSwatch }}
                  />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    {tpl.category}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[var(--ink)]">{tpl.name}</h3>
                <p className="mt-1 text-xs text-[var(--muted)]">{tpl.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleQuickUseTemplate(tpl)}
                className="mt-4 inline-flex h-8 w-full items-center justify-center rounded-full bg-[var(--card)] text-xs font-semibold text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line-2)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                Use template
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Create New Project Dialog */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Invitation"
        subtitle="Start from a blank freeform canvas or begin with an editable template."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="new-proj-name" className="block text-xs font-semibold text-[var(--ink-2)]">
              Project Name
            </label>
            <input
              id="new-proj-name"
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Alya & Rafi Wedding"
              className="inv-input mt-1.5 w-full"
            />
          </div>

          <div>
            <label htmlFor="new-proj-event" className="block text-xs font-semibold text-[var(--ink-2)]">
              Event Type
            </label>
            <select
              id="new-proj-event"
              value={newEventType}
              onChange={(e) => setNewEventType(e.target.value as EventType)}
              className="inv-input mt-1.5 w-full"
            >
              <option value="wedding">Wedding</option>
              <option value="engagement">Engagement</option>
              <option value="birthday">Birthday</option>
              <option value="graduation">Graduation</option>
              <option value="corporate">Corporate Event</option>
              <option value="custom">Custom Event</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-proj-tpl" className="block text-xs font-semibold text-[var(--ink-2)]">
              Starting Point
            </label>
            <select
              id="new-proj-tpl"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="inv-input mt-1.5 w-full"
            >
              <option value="blank">Blank Canvas (Freeform)</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  Template: {t.name} ({t.category})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="inv-btn-secondary h-9 px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inv-btn-primary h-9 px-4 text-xs"
            >
              {creating ? 'Creating...' : 'Open in Visual Studio'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Workspace Dialog */}
      <ModalDialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Workspace Undangan"
      >
        {editTarget && (
          <form onSubmit={handleSaveWorkspaceEdit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
                Nama Workspace / Undangan
              </label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="inv-input w-full"
                placeholder="Contoh: Pernikahan Raka & Nadya"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
                  Jenis Acara
                </label>
                <select
                  value={editEventType}
                  onChange={(e) => setEditEventType(e.target.value as EventType)}
                  className="inv-input w-full capitalize"
                >
                  <option value="wedding">Wedding</option>
                  <option value="engagement">Engagement</option>
                  <option value="birthday">Birthday</option>
                  <option value="graduation">Graduation</option>
                  <option value="corporate">Corporate</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                  className="inv-input w-full capitalize"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="unpublished">Unpublished</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 rounded-xl bg-[var(--card-2)] p-3 text-xs">
              <div>
                <div className="font-semibold text-[var(--ink-2)]">Link Khusus Workspace</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-[11px] text-[var(--muted)]">
                    {origin}/w/{getProjectHandle(editTarget)}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyWorkspaceUrl(editTarget)}
                    className="shrink-0 rounded-full bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line-2)] hover:bg-[var(--well)]"
                  >
                    {copiedWorkspaceId === editTarget.id ? 'Tersalin!' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="border-t border-[var(--line)] pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-2)]">
                    <KeyRound className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>PIN Akses Klien (Dashboard /w/)</span>
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={
                      editTarget.document.publish.clientPortalEnabled
                        ? { backgroundColor: 'var(--good-soft)', color: 'var(--good)' }
                        : { backgroundColor: 'var(--well)', color: 'var(--muted)' }
                    }
                  >
                    {editTarget.document.publish.clientPortalEnabled ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={editPinDraft}
                    onChange={(e) => setEditPinDraft(e.target.value)}
                    placeholder="4-12 huruf/angka"
                    className="inv-input h-8 min-w-[140px] flex-1 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => setEditPinDraft(generateClientPin(6))}
                    className="inv-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-[11px]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Acak 6 Digit</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingEditPin || !editPinDraft.trim()}
                    onClick={handleSaveEditModalPin}
                    className="inv-btn-primary h-8 px-3 text-[11px] disabled:opacity-50"
                  >
                    {savingEditPin ? '...' : 'Simpan PIN'}
                  </button>
                  {editTarget.document.publish.clientPortalEnabled && (
                    <button
                      type="button"
                      disabled={savingEditPin}
                      onClick={handleDisableEditModalPin}
                      className="h-8 rounded-full px-2.5 text-[11px] font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)] disabled:opacity-50"
                    >
                      Nonaktifkan
                    </button>
                  )}
                </div>
                {editLastSavedPin && editTarget.document.publish.clientPortalEnabled && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--good-soft)] px-2.5 py-1.5 text-[11px] text-[var(--good)]">
                    <span>
                      PIN: <code className="font-mono font-bold">{editLastSavedPin}</code>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const wsUrl = `${origin}/w/${getProjectHandle(editTarget)}`;
                        navigator.clipboard
                          ?.writeText(
                            `Dashboard Tamu & RSVP (${editTarget.name})\nLink: ${wsUrl}\nPIN: ${editLastSavedPin}`
                          )
                          .catch(() => {});
                        setCopiedPinBundle(true);
                        window.setTimeout(() => setCopiedPinBundle(false), 1800);
                      }}
                      className="rounded-full bg-white px-2 py-0.5 font-semibold text-[var(--ink)] hover:bg-[var(--card-2)]"
                    >
                      {copiedPinBundle ? 'Tersalin!' : 'Copy Link + PIN'}
                    </button>
                  </div>
                )}
                {editPinFeedback && (
                  <p
                    className={`mt-1.5 text-[11px] font-medium ${
                      editPinFeedback.type === 'ok' ? 'text-[var(--good)]' : 'text-[var(--bad)]'
                    }`}
                  >
                    {editPinFeedback.text}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="inv-btn-secondary h-9 px-4 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inv-btn-primary h-9 px-5 text-xs disabled:opacity-50"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* Delete Confirmation Dialog */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete invitation project?"
        subtitle="This removes the project, its guest list, and unpublishes its public URL."
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-[var(--muted)]">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-[var(--ink)]">{deleteTarget?.name}</span>?
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setDeleteTarget(null)}
            className="inv-btn-secondary h-9 px-4 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            className="inline-flex h-9 items-center rounded-full bg-[var(--bad)] px-4 text-xs font-semibold text-white hover:opacity-90"
          >
            Delete Project
          </button>
        </div>
      </ModalDialog>

      {/* Create Workspace Modal */}
      <ModalDialog
        open={wsCreateOpen}
        onClose={() => setWsCreateOpen(false)}
        title="Create New Workspace"
        subtitle="Setiap workspace memiliki daftar desain undangan, tamu, dan analitik tersendiri."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
              Nama Workspace
            </label>
            <input
              type="text"
              required
              autoFocus
              value={wsNewName}
              onChange={(e) => setWsNewName(e.target.value)}
              className="inv-input w-full"
              placeholder="Contoh: Klien Budi & Siti / Studio Wedding A"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={wsNewDesc}
              onChange={(e) => setWsNewDesc(e.target.value)}
              className="inv-input w-full"
              placeholder="Deskripsi singkat workspace"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWsCreateOpen(false)}
              className="inv-btn-secondary h-9 px-4 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={wsCreating}
              className="inv-btn-primary h-9 px-5 text-xs disabled:opacity-50"
            >
              {wsCreating ? 'Membuat...' : 'Buat Workspace'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Workspace Modal */}
      <ModalDialog
        open={Boolean(wsEditTarget)}
        onClose={() => setWsEditTarget(null)}
        title="Edit Workspace"
        subtitle="Ubah nama atau catatan workspace ini."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveWorkspaceRename} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
              Nama Workspace
            </label>
            <input
              type="text"
              required
              value={wsEditName}
              onChange={(e) => setWsEditName(e.target.value)}
              className="inv-input w-full"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-2)]">
              Catatan
            </label>
            <input
              type="text"
              value={wsEditDesc}
              onChange={(e) => setWsEditDesc(e.target.value)}
              className="inv-input w-full"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWsEditTarget(null)}
              className="inv-btn-secondary h-9 px-4 text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={wsSaving}
              className="inv-btn-primary h-9 px-5 text-xs disabled:opacity-50"
            >
              {wsSaving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Workspace Confirmation */}
      <ModalDialog
        open={Boolean(wsDeleteTarget)}
        onClose={() => setWsDeleteTarget(null)}
        title="Hapus Workspace?"
        subtitle="Menghapus workspace ini juga akan menghapus seluruh desain undangan, daftar tamu, dan RSVP di dalamnya."
        maxWidthClass="max-w-md"
      >
        {wsError && (
          <div className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {wsError}
          </div>
        )}
        <p className="text-sm text-[var(--muted)]">
          Yakin ingin menghapus workspace{' '}
          <span className="font-semibold text-[var(--ink)]">{wsDeleteTarget?.name}</span>? Workspace lain tidak akan terpengaruh.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setWsDeleteTarget(null)}
            className="inv-btn-secondary h-9 px-4 text-xs"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmDeleteWorkspace}
            className="inline-flex h-9 items-center rounded-full bg-[var(--bad)] px-4 text-xs font-semibold text-white hover:opacity-90"
          >
            Hapus Workspace
          </button>
        </div>
      </ModalDialog>
    </>
  );
}
