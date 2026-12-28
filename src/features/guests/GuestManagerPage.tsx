import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { GuestRecord, ProjectRecord, RsvpRecord } from '../../core/document/schema';
import {
  exportGuestsToCsv,
  GUEST_CSV_TEMPLATE,
  inferColumnMapping,
  parseCsv,
  validateGuestImport,
  type CsvColumnMapping,
  type ParsedCsv,
} from '../../core/utils/csv';
import {
  buildWhatsAppShareUrl,
  DEFAULT_SHARE_MESSAGE_TEMPLATE,
  renderShareMessage,
  SHARE_MESSAGE_PRESETS,
} from '../../core/utils/shareTemplates';
import { buildGuestInvitationPath, getProjectHandle } from '../../core/utils/tokens';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { useWorkspacePortal } from '../workspace/WorkspacePortalContext';

export function GuestManagerPage({ mode = 'admin' }: { mode?: 'admin' | 'workspace' }) {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuthStore();
  const portal = useWorkspacePortal();
  const isClientMode =
    mode === 'workspace' && portal?.accessMode === 'client' && Boolean(portal.clientToken);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [rsvps, setRsvps] = useState<RsvpRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'guests' | 'template' | 'rsvps'>('guests');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedMode, setCopiedMode] = useState<'message' | 'link' | null>(null);
  const [shareTemplate, setShareTemplate] = useState(DEFAULT_SHARE_MESSAGE_TEMPLATE);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);

  // Manual add modal
  const [addOpen, setAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [groupName, setGroupName] = useState('Family');

  // CSV Import Wizard state
  const [csvOpen, setCsvOpen] = useState(false);
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping>({ fullName: '' });
  const [importSummary, setImportSummary] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : import.meta.env.VITE_APP_BASE_URL || 'https://mendaraa.com';

  const handleClientError = (err: unknown) => {
    const status = (err as { status?: number } | null)?.status;
    if (status === 401 && portal) {
      portal.lockClientSession();
    }
  };

  const loadData = async () => {
    if (!projectId) return;
    if (isClientMode && portal?.clientToken) {
      try {
        const summary = await repository.getClientWorkspaceSummary(projectId, portal.clientToken);
        setProject(summary.project);
        setGuests(summary.guests);
        setRsvps(summary.rsvps);
        setShareTemplate(
          summary.project.document.publish.shareMessageTemplate || DEFAULT_SHARE_MESSAGE_TEMPLATE
        );
        portal.refreshProject(summary.project);
      } catch (err) {
        handleClientError(err);
      }
      return;
    }

    if (!user) return;
    const p = await repository.getProject(user, projectId);
    setProject(p);
    if (!p) {
      setGuests([]);
      setRsvps([]);
      return;
    }
    const [g, r] = await Promise.all([
      repository.listGuests(user, p.id),
      repository.listRsvps(user, p.id),
    ]);
    setGuests(g);
    setRsvps(r);
    setShareTemplate(p.document.publish.shareMessageTemplate || DEFAULT_SHARE_MESSAGE_TEMPLATE);
  };

  useEffect(() => {
    loadData();
  }, [user, projectId, isClientMode, portal?.clientToken]);

  const groups = useMemo(
    () => ['all', ...Array.from(new Set(guests.map((g) => g.groupName || 'General')))],
    [guests]
  );

  const filteredGuests = useMemo(() => {
    return guests.filter((g) => {
      const grpOk = groupFilter === 'all' || g.groupName === groupFilter;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        g.fullName.toLowerCase().includes(q) ||
        g.displayName.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.groupName.toLowerCase().includes(q);
      return grpOk && qOk;
    });
  }, [guests, groupFilter, search]);

  const existingKeys = useMemo(
    () =>
      new Set(
        guests.map(
          (g) => `${g.fullName.toLowerCase()}|${g.email.toLowerCase()}|${g.phone.toLowerCase()}`
        )
      ),
    [guests]
  );

  const validationReport = useMemo(() => {
    if (!parsedCsv) return null;
    return validateGuestImport(parsedCsv, mapping, existingKeys);
  }, [parsedCsv, mapping, existingKeys]);

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !fullName.trim()) return;
    const rows = [
      {
        fullName: fullName.trim(),
        displayName: displayName.trim() || fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        groupName: groupName.trim() || 'General',
      },
    ];
    try {
      if (isClientMode && portal?.clientToken && projectId) {
        await repository.clientAddGuestsBulk(projectId, portal.clientToken, rows);
      } else if (user) {
        await repository.addGuestsBulk(user, project.id, rows);
      } else {
        return;
      }
      setFullName('');
      setDisplayName('');
      setEmail('');
      setPhone('');
      setAddOpen(false);
      await loadData();
    } catch (err) {
      handleClientError(err);
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([GUEST_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = 'mendaraa-guests-template.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsv(text);
    setParsedCsv(parsed);
    setMapping(inferColumnMapping(parsed.headers));
    setImportSummary(null);
    e.target.value = '';
  };

  const handleConfirmCsvImport = async () => {
    if (!project || !validationReport || validationReport.validRows.length === 0) return;
    const rows = validationReport.validRows.map((r) => ({
      fullName: r.fullName,
      displayName: r.displayName,
      email: r.email,
      phone: r.phone,
      groupName: r.groupName,
    }));
    try {
      if (isClientMode && portal?.clientToken && projectId) {
        await repository.clientAddGuestsBulk(projectId, portal.clientToken, rows);
      } else if (user) {
        await repository.addGuestsBulk(user, project.id, rows);
      } else {
        return;
      }
      setImportSummary(
        `Imported ${validationReport.validRows.length} guests (${validationReport.duplicateRows.length} duplicates skipped, ${validationReport.errorRows.length} errors).`
      );
      setParsedCsv(null);
      await loadData();
    } catch (err) {
      handleClientError(err);
    }
  };

  const handleExportCsv = () => {
    const csv = exportGuestsToCsv(
      guests.map((g) => ({
        fullName: g.fullName,
        displayName: g.displayName,
        email: g.email,
        phone: g.phone,
        groupName: g.groupName,
        invitationStatus: g.invitationStatus,
        rsvpStatus: g.rsvpStatus,
        personalizedUrl: `${origin}${buildGuestInvitationPath(project, g)}`,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${project?.slug || 'mendaraa'}-guests.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getFormattedInvitationMessage = (guest: GuestRecord) => {
    const url = `${origin}${buildGuestInvitationPath(project, guest)}`;
    return renderShareMessage(shareTemplate, {
      guestName: guest.displayName || guest.fullName,
      guestGroup: guest.groupName,
      eventName: project?.name || 'Acara Spesial Kami',
      invitationUrl: url,
    });
  };

  const markGuestSent = async (guest: GuestRecord) => {
    if (guest.invitationStatus !== 'pending') return;
    try {
      if (isClientMode && portal?.clientToken && projectId) {
        await repository.clientUpdateGuest(projectId, portal.clientToken, guest.id, {
          invitationStatus: 'sent',
        });
        await loadData();
      } else if (user) {
        await repository.updateGuest(user, guest.id, { invitationStatus: 'sent' });
        await loadData();
      }
    } catch (err) {
      handleClientError(err);
    }
  };

  const copyGuestInvitation = async (guest: GuestRecord) => {
    const message = getFormattedInvitationMessage(guest);
    await navigator.clipboard?.writeText(message).catch(() => {});
    setCopiedId(guest.id);
    setCopiedMode('message');
    await markGuestSent(guest);
    setTimeout(() => {
      setCopiedId(null);
      setCopiedMode(null);
    }, 2000);
  };

  const copyGuestLink = async (guest: GuestRecord) => {
    const url = `${origin}${buildGuestInvitationPath(project, guest)}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(guest.id);
    setCopiedMode('link');
    await markGuestSent(guest);
    setTimeout(() => {
      setCopiedId(null);
      setCopiedMode(null);
    }, 2000);
  };

  const handleSaveShareTemplate = async () => {
    if (!project) return;
    setSavingTemplate(true);
    try {
      if (isClientMode && portal?.clientToken && projectId) {
        await repository.clientSaveShareTemplate(projectId, portal.clientToken, shareTemplate);
        setProject({
          ...project,
          document: {
            ...project.document,
            publish: {
              ...project.document.publish,
              shareMessageTemplate: shareTemplate,
            },
          },
        });
      } else if (user) {
        const updatedDoc = {
          ...project.document,
          publish: {
            ...project.document.publish,
            shareMessageTemplate: shareTemplate,
          },
        };
        const saved = await repository.saveProjectDocument(user, project.id, updatedDoc);
        setProject(saved);
      } else {
        return;
      }
      setTemplateSaved(true);
      setTimeout(() => setTemplateSaved(false), 2000);
    } catch (err) {
      handleClientError(err);
    } finally {
      setSavingTemplate(false);
    }
  };

  if (!project) {
    return <p className="py-10 text-sm text-[var(--muted)]">Loading project guest list...</p>;
  }

  const attendingCount = guests.filter((g) => g.rsvpStatus === 'attending').length;
  const openedCount = guests.filter((g) => g.invitationStatus === 'opened').length;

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
            Guests & RSVP · {project.name}
          </h1>
          <p className="mt-1 text-[13.5px] font-medium text-[var(--muted)]">
            Setiap tamu mendapat tautan personal rapi sesuai nama undangan (misal{' '}
            <code className="rounded bg-[var(--well)] px-1.5 py-0.5 text-xs">
              /{getProjectHandle(project)}/namatamu
            </code>
            ) tanpa mengekspos data pribadi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            title="Download file contoh CSV untuk diisi daftar nama tamu"
            className="inv-btn-secondary inline-flex h-10 items-center gap-1.5 px-4 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Template CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={guests.length === 0}
            className="inv-btn-secondary h-10 px-4 text-xs disabled:opacity-45"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setParsedCsv(null);
              setImportSummary(null);
              setCsvOpen(true);
            }}
            className="inv-btn-secondary h-10 px-4 text-xs"
          >
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inv-btn-primary h-10 px-4 text-xs"
          >
            Add guest
          </button>
        </div>
      </div>

      {/* 4 Invelo Pastel KPI Summary Tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-peach)' }}>
          <div className="text-xs font-semibold text-[var(--ink-2)]">Total guests</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)]">{guests.length}</div>
        </div>
        <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-teal)' }}>
          <div className="text-xs font-semibold text-[var(--ink-2)]">Attending</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)]">{attendingCount}</div>
        </div>
        <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-sand)' }}>
          <div className="text-xs font-semibold text-[var(--ink-2)]">Links opened</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)]">{openedCount}</div>
        </div>
        <div className="rounded-[18px] p-4" style={{ backgroundColor: 'var(--tile-sky)' }}>
          <div className="text-xs font-semibold text-[var(--ink-2)]">RSVP submissions</div>
          <div className="mt-1 text-2xl font-bold text-[var(--ink)]">{rsvps.length}</div>
        </div>
      </div>

      {project.status !== 'published' && (
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[16px] px-4 py-3 text-xs font-medium"
          style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
        >
          <span>
            This invitation is currently <strong>{project.status}</strong>. Publish it so
            personalized guest links go live.
          </span>
          <Link
            to={`/projects/${project.id}/publish`}
            className="rounded-full bg-[var(--panel)] px-3.5 py-1.5 font-semibold text-white hover:bg-[var(--panel-2)]"
          >
            Publish now
          </Link>
        </div>
      )}

      {/* Invelo Underline Tabs */}
      <div className="mt-6 flex items-center gap-2 border-b border-[var(--line)]">
        <button
          type="button"
          onClick={() => setActiveTab('guests')}
          className={`border-b-[3px] px-4 py-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'guests'
              ? 'border-[var(--accent)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          Guest List ({guests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('template')}
          className={`border-b-[3px] px-4 py-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'template'
              ? 'border-[var(--accent)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          Template Pesan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rsvps')}
          className={`border-b-[3px] px-4 py-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'rsvps'
              ? 'border-[var(--accent)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          RSVP Responses ({rsvps.length})
        </button>
      </div>

      {activeTab === 'guests' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guests..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-stone-400"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {groups.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                    groupFilter === grp
                      ? 'bg-stone-900 text-white'
                      : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-100 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Guest</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">RSVP</th>
                  <th className="px-4 py-3 text-right">Personalized Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredGuests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                      <div>
                        Belum ada daftar tamu. Tambahkan tamu secara manual atau unduh template CSV
                        untuk diisi daftar nama tamu.
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadTemplate}
                          className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download Template CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setParsedCsv(null);
                            setImportSummary(null);
                            setCsvOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent)] hover:text-white"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Import CSV</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredGuests.map((g) => (
                    <tr key={g.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-stone-900">{g.fullName}</div>
                        {g.displayName !== g.fullName && (
                          <div className="text-[11px] text-stone-500">Greeting: {g.displayName}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-700">
                          {g.groupName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-stone-500">
                        <div>{g.email || '—'}</div>
                        <div className="text-[11px]">{g.phone}</div>
                      </td>
                      <td className="px-4 py-3 capitalize text-stone-600">{g.invitationStatus}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            g.rsvpStatus === 'attending'
                              ? 'bg-emerald-50 text-emerald-700'
                              : g.rsvpStatus === 'not_attending'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {g.rsvpStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyGuestInvitation(g)}
                            className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-all duration-200 active:scale-95 ${
                              copiedId === g.id && copiedMode === 'message'
                                ? 'animate-btn-pop bg-emerald-600 text-white shadow-sm'
                                : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hi)]'
                            }`}
                          >
                            {copiedId === g.id && copiedMode === 'message' ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Tersalin!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy Undangan</span>
                              </>
                            )}
                          </button>
                          <a
                            href={buildWhatsAppShareUrl(getFormattedInvitationMessage(g), g.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={async () => {
                              await markGuestSent(g);
                            }}
                            className="inline-flex h-7 items-center rounded-full px-3 text-[11px] font-semibold transition-opacity hover:opacity-85"
                            style={{ backgroundColor: 'var(--good-soft)', color: 'var(--good)' }}
                          >
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => copyGuestLink(g)}
                            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-all duration-200 active:scale-95 ${
                              copiedId === g.id && copiedMode === 'link'
                                ? 'animate-btn-pop border-emerald-600 bg-emerald-600 text-white'
                                : 'border-[var(--line-2)] bg-white text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                            }`}
                          >
                            {copiedId === g.id && copiedMode === 'link' ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Tersalin!</span>
                              </>
                            ) : (
                              <span>Copy Link</span>
                            )}
                          </button>
                          <Link
                            to={buildGuestInvitationPath(project, g)}
                            target="_blank"
                            title="Open personalized invitation"
                            className="rounded-full border border-[var(--line-2)] p-1.5 text-[var(--ink-2)] hover:bg-[var(--card-2)]"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Delete ${g.fullName}`}
                            onClick={async () => {
                              try {
                                if (isClientMode && portal?.clientToken && projectId) {
                                  await repository.clientDeleteGuest(
                                    projectId,
                                    portal.clientToken,
                                    g.id
                                  );
                                } else if (user) {
                                  await repository.deleteGuest(user, g.id);
                                } else {
                                  return;
                                }
                                await loadData();
                              } catch (err) {
                                handleClientError(err);
                              }
                            }}
                            className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'template' && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="inv-card space-y-4 p-6 lg:col-span-7">
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--ink)]">
                Template Pesan Undangan ({project.name})
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Pilih template siap pakai atau sesuaikan sendiri. Saat klik{' '}
                <strong>Copy Undangan</strong> pada daftar tamu, pesan ini otomatis diisi nama tamu
                & link uniknya.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SHARE_MESSAGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setShareTemplate(preset.body)}
                  className="rounded-full bg-[var(--well)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div>
              <textarea
                rows={10}
                value={shareTemplate}
                onChange={(e) => setShareTemplate(e.target.value)}
                className="w-full rounded-[12px] bg-[var(--card-2)] p-3.5 text-xs leading-relaxed text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line-2)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--accent)]"
              />
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-[var(--muted)]">
                <span>Variabel tersedia:</span>
                {['{{guest.name}}', '{{guest.group}}', '{{event.name}}', '{{invitation.url}}'].map(
                  (token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setShareTemplate((prev) => `${prev}\n${token}`)}
                      className="rounded bg-[var(--well)] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink)] hover:bg-[var(--accent-soft)]"
                    >
                      {token}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={savingTemplate}
                onClick={handleSaveShareTemplate}
                className={`inv-btn-primary h-10 px-5 text-xs ${
                  templateSaved ? 'inv-btn-success animate-btn-pop' : ''
                }`}
              >
                {savingTemplate ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : templateSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Tersimpan!</span>
                  </>
                ) : (
                  <span>Simpan Template Pesan</span>
                )}
              </button>
              {templateSaved && (
                <span className="text-xs font-semibold text-[var(--good)]">
                  Template tersimpan untuk undangan ini!
                </span>
              )}
            </div>
          </div>

          <div className="inv-card flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Preview Pesan Tersalin
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Contoh tampilan saat dibagikan ke{' '}
                <strong>{guests[0]?.displayName || 'Budi Santoso'}</strong>:
              </p>
              <pre className="mt-4 whitespace-pre-wrap rounded-[16px] bg-[var(--card-2)] p-4 font-sans text-xs leading-relaxed text-[var(--ink)] shadow-[inset_0_0_0_1px_var(--line)]">
                {renderShareMessage(shareTemplate, {
                  guestName: guests[0]?.displayName || 'Budi Santoso',
                  guestGroup: guests[0]?.groupName || 'Family',
                  eventName: project.name,
                  invitationUrl: `${origin}${
                    guests[0]
                      ? buildGuestInvitationPath(project, guests[0])
                      : `/${getProjectHandle(project)}/budisantoso`
                  }`,
                })}
              </pre>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'rsvps' && (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-100 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Respondent</th>
                <th className="px-4 py-3">Attendance</th>
                <th className="px-4 py-3">Party Size</th>
                <th className="px-4 py-3">Message & Notes</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rsvps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-stone-400">
                    No RSVP responses received yet.
                  </td>
                </tr>
              ) : (
                rsvps.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold text-stone-900">{r.respondentName}</td>
                    <td className="px-4 py-3 capitalize">{r.attendance.replace('_', ' ')}</td>
                    <td className="px-4 py-3">{r.guestCount}</td>
                    <td className="px-4 py-3 text-stone-600">
                      <div>{r.message || '—'}</div>
                      {Object.entries(r.customAnswers).map(([k, v]) =>
                        v ? (
                          <div key={k} className="mt-0.5 text-[11px] text-stone-400">
                            {k}: {v}
                          </div>
                        ) : null
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(r.submittedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        title="Hapus RSVP & komentar ini"
                        aria-label={`Hapus ucapan dari ${r.respondentName}`}
                        onClick={async () => {
                          if (!project) return;
                          if (
                            !window.confirm(
                              `Hapus RSVP dan komentar dari "${r.respondentName}"? Komentar juga akan hilang dari halaman undangan.`
                            )
                          ) {
                            return;
                          }
                          try {
                            if (isClientMode && portal?.clientToken && projectId) {
                              await repository.clientDeleteRsvp(
                                projectId,
                                portal.clientToken,
                                r.id
                              );
                            } else if (user) {
                              await repository.deleteRsvp(user, project.id, r.id);
                            } else {
                              return;
                            }
                            await loadData();
                          } catch (err) {
                            handleClientError(err);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-stone-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Guest Modal */}
      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Guest"
        subtitle="Creates a guest entry and generates a unique personalized invitation token."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddManual} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700">Full Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Budi Santoso"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">
              Display / Greeting Name (optional)
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Mr. Budi Santoso & Family"
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@example.com"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700">Group / Category</label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Family, Friends, VIP..."
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white"
            >
              Add Guest
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* CSV Import Wizard Modal */}
      <ModalDialog
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Import Guests from CSV"
        subtitle="Download the template, upload your UTF-8 CSV, map columns, and verify before importing."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-3.5">
            <div>
              <div className="font-semibold text-stone-900">Step 1: CSV Template</div>
              <div className="text-stone-500">
                Columns: <code>guest_name,guest_email,guest_phone,guest_group</code>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template
            </button>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white py-5 font-medium text-stone-700 hover:border-stone-400 hover:bg-stone-50"
            >
              <Upload className="h-4 w-4" />
              <span>Upload UTF-8 CSV File</span>
            </button>
          </div>

          {importSummary && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 font-medium text-emerald-800">
              {importSummary}
            </div>
          )}

          {parsedCsv && validationReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    ['Guest Name *', 'fullName'],
                    ['Email', 'email'],
                    ['Phone', 'phone'],
                    ['Group', 'groupName'],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-medium text-stone-600">{label}</span>
                    <select
                      value={mapping[key] ?? ''}
                      onChange={(e) => setMapping({ ...mapping, [key]: e.target.value || undefined })}
                      className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">— Skip —</option>
                      {parsedCsv.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-[11px] text-emerald-700">Ready to Import</div>
                  <div className="text-lg font-semibold text-emerald-900">
                    {validationReport.validRows.length}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-[11px] text-amber-800">Duplicates Skipped</div>
                  <div className="text-lg font-semibold text-amber-900">
                    {validationReport.duplicateRows.length}
                  </div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <div className="text-[11px] text-rose-700">Validation Errors</div>
                  <div className="text-lg font-semibold text-rose-900">
                    {validationReport.errorRows.length}
                  </div>
                </div>
              </div>

              {validationReport.errorRows.length > 0 && (
                <div className="max-h-28 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 text-[11px] text-rose-800">
                  {validationReport.errorRows.map((err) => (
                    <div key={err.rowIndex}>
                      Row {err.rowIndex}: {err.errors.join(', ')}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setParsedCsv(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 font-medium"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={validationReport.validRows.length === 0}
                  onClick={handleConfirmCsvImport}
                  className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-800 disabled:opacity-45"
                >
                  Confirm Import ({validationReport.validRows.length} Guests)
                </button>
              </div>
            </div>
          )}
        </div>
      </ModalDialog>
    </>
  );
}
