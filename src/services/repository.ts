import {
  type AnalyticsSummary,
  type EventType,
  type GuestRecord,
  type InvitationDocument,
  type MediaAssetRef,
  type ProjectRecord,
  type ProjectStatus,
  type RsvpRecord,
  type TemplateCategory,
  type ThemeConfig,
} from '../core/document/schema';
import { migrateDocument } from '../core/document/migrations';
import { createBlankDocument, SYSTEM_THEMES } from '../core/document/defaults';
import { SYSTEM_TEMPLATES, cloneDocumentAsTemplate, type TemplateDefinition } from '../core/templates/catalog';
import {
  resolveLicenseMetadata,
  type CompatibilityStatus,
  type TemplateImportJobRecord,
  type TemplateImportMetadata,
  type TemplateImportReport,
  type TemplateLicenseMetadata,
  type TemplateVersionRecord,
} from '../core/importer/types';
import { coupleSlugify, generateId, generateSecureToken, getProjectHandle, guestSlugify, slugify } from '../core/utils/tokens';
import {
  hashClientPin,
  stripClientPortalSecrets,
  validateClientPinFormat,
  verifyClientPin,
} from '../core/utils/clientPortalAuth';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  fileToOptimizedDataUrl,
  idbDeleteProject,
  idbDeletePublishedSnapshot,
  idbListProjects,
  idbListPublishedSnapshots,
  idbLoadProject,
  idbLoadPublishedSnapshot,
  idbSaveProject,
  idbSavePublishedSnapshot,
} from './localMediaStore';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  workspaceId: string;
}

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

interface LocalDbState {
  users: Array<AuthUser & { passwordHash: string }>;
  workspaces?: WorkspaceRecord[];
  projects: ProjectRecord[];
  publishedSnapshots: Record<
    string,
    {
      projectId: string;
      slug: string;
      document: InvitationDocument;
      publishedAt: string;
    }
  >;
  guests: GuestRecord[];
  rsvps: RsvpRecord[];
  analytics: Array<{
    id: string;
    projectId: string;
    token: string | null;
    eventType: 'page_view' | 'guest_view' | 'rsvp_submit' | 'share_click';
    deviceCategory: 'mobile' | 'tablet' | 'desktop' | 'unknown';
    visitorHash: string;
    createdAt: string;
  }>;
  customTemplates: Array<{
    id: string;
    ownerId: string;
    name: string;
    description?: string;
    category: TemplateCategory;
    tags?: string[];
    author?: string;
    version?: string;
    sourceUrl?: string;
    importedAt?: string;
    thumbnailUrl?: string;
    compatibilityStatus?: CompatibilityStatus;
    license?: TemplateLicenseMetadata;
    isImported?: boolean;
    versionHistory?: TemplateVersionRecord[];
    importReport?: TemplateImportReport;
    document: InvitationDocument;
  }>;
  templateImportJobs?: TemplateImportJobRecord[];
  customThemes: Array<{
    ownerId: string;
    theme: ThemeConfig;
  }>;
}

const STORAGE_KEY = 'mendaraa_studio_db_v1';
const SESSION_KEY = 'mendaraa_studio_session_v1';
const ACTIVE_WORKSPACE_KEY = 'mendaraa_active_workspace_id';

function readLocalDb(): LocalDbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDbState;
      return {
        ...parsed,
        workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
        templateImportJobs: Array.isArray(parsed.templateImportJobs)
          ? parsed.templateImportJobs
          : [],
      };
    }
  } catch {
    // ignore storage read errors
  }
  return {
    users: [],
    workspaces: [],
    projects: [],
    publishedSnapshots: {},
    guests: [],
    rsvps: [],
    analytics: [],
    customTemplates: [],
    templateImportJobs: [],
    customThemes: [],
  };
}

function writeLocalDb(state: LocalDbState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

async function hashLocalPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`mendaraa:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(password);
}

function normalizeAuthIdentifier(identifier: string): string {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return '';
  return clean.includes('@') ? clean : `${clean}@mendaraa.com`;
}

export const repository = {
  isCloudMode(): boolean {
    return isSupabaseConfigured();
  },

  // --- AUTHENTICATION ---
  async getCurrentUser(): Promise<AuthUser | null> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb.auth.getUser();
      if (!data.user) return null;
      const { data: ws } = await sb
        .from('workspaces')
        .select('id')
        .eq('owner_id', data.user.id)
        .limit(1)
        .maybeSingle();
      return {
        id: data.user.id,
        email: data.user.email ?? '',
        fullName: (data.user.user_metadata?.full_name as string) || data.user.email?.split('@')[0] || 'Creator',
        workspaceId: ws?.id ?? data.user.id,
      };
    }

    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  },

  async register(emailOrUsername: string, password: string, fullName: string): Promise<AuthUser> {
    const rawIdentifier = emailOrUsername.trim();
    const cleanEmail = normalizeAuthIdentifier(rawIdentifier);
    const displayName = fullName.trim() || rawIdentifier.split('@')[0];
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: displayName, username: rawIdentifier } },
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Registration failed');
      }
      return {
        id: data.user.id,
        email: cleanEmail,
        fullName: displayName,
        workspaceId: data.user.id,
      };
    }

    const db = readLocalDb();
    if (db.users.some((u) => u.email === cleanEmail)) {
      throw new Error('An account with this username or email already exists.');
    }
    const user: AuthUser = {
      id: generateId('usr'),
      email: cleanEmail,
      fullName: displayName,
      workspaceId: generateId('ws'),
    };
    const passwordHash = await hashLocalPassword(password);
    db.users.push({ ...user, passwordHash });
    writeLocalDb(db);
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async login(emailOrUsername: string, password: string): Promise<AuthUser> {
    const rawIdentifier = emailOrUsername.trim().toLowerCase();
    const cleanEmail = normalizeAuthIdentifier(rawIdentifier);
    const sb = getSupabaseClient();
    if (sb) {
      let { data, error } = await sb.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      // Legacy fallback if an older Supabase account was created with @mendaraa.local
      if ((error || !data.user) && !rawIdentifier.includes('@')) {
        const legacyAttempt = await sb.auth.signInWithPassword({
          email: `${rawIdentifier}@mendaraa.local`,
          password,
        });
        if (!legacyAttempt.error && legacyAttempt.data.user) {
          data = legacyAttempt.data;
          error = null;
        }
      }
      if (error || !data.user) {
        throw new Error(error?.message || 'Invalid credentials');
      }
      const user = await this.getCurrentUser();
      if (!user) throw new Error('Unable to load user profile');
      return user;
    }

    const db = readLocalDb();
    // Ensure default studio account (Arunika) is provisioned in any fresh browser localStorage
    if (
      cleanEmail === 'arunika@mendaraa.com' &&
      !db.users.some((u) => u.email === 'arunika@mendaraa.com')
    ) {
      const defaultHash = await hashLocalPassword('Ar4925');
      db.users.push({
        id: 'usr_arunika_default',
        email: 'arunika@mendaraa.com',
        fullName: 'Arunika',
        workspaceId: 'ws_arunika_default',
        passwordHash: defaultHash,
      });
      writeLocalDb(db);
    }

    const passwordHash = await hashLocalPassword(password);
    const found = db.users.find((u) => u.email === cleanEmail && u.passwordHash === passwordHash);
    if (!found) {
      throw new Error('Invalid username/email or password.');
    }
    const sessionUser: AuthUser = {
      id: found.id,
      email: found.email,
      fullName: found.fullName,
      workspaceId: found.workspaceId,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    return sessionUser;
  },

  async logout(): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut();
      return;
    }
    localStorage.removeItem(SESSION_KEY);
  },

  // --- WORKSPACES (TRUE MULTI-WORKSPACE ISOLATION) ---
  getActiveWorkspaceId(user: AuthUser): string {
    const isUuid = (v: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    try {
      const saved = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
      if (saved) {
        if (!isSupabaseConfigured() || isUuid(saved)) {
          return saved;
        }
        // Clear stale local-mode workspace ID (e.g. 'ws_arunika_default') when running in Supabase Cloud mode
        localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
      }
    } catch {
      // ignore
    }
    return user.workspaceId;
  },

  setActiveWorkspaceId(workspaceId: string): void {
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
    } catch {
      // ignore
    }
  },

  async listWorkspaces(user: AuthUser): Promise<WorkspaceRecord[]> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('workspaces')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      if (data && data.length > 0) {
        return data.map((w) => ({
          id: w.id,
          ownerId: w.owner_id,
          name: w.name,
          description: w.description ?? '',
          createdAt: w.created_at,
          updatedAt: w.updated_at,
        }));
      }
    }

    const db = readLocalDb();
    let owned = (db.workspaces ?? []).filter((w) => w.ownerId === user.id);
    if (owned.length === 0) {
      const now = new Date().toISOString();
      const defaultWs: WorkspaceRecord = {
        id: user.workspaceId,
        ownerId: user.id,
        name: 'Main Workspace',
        description: 'Default workspace for your invitations.',
        createdAt: now,
        updatedAt: now,
      };
      db.workspaces = [...(db.workspaces ?? []), defaultWs];
      writeLocalDb(db);
      owned = [defaultWs];
    }
    return owned;
  },

  async createWorkspace(
    user: AuthUser,
    input: { name: string; description?: string }
  ): Promise<WorkspaceRecord> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID ? crypto.randomUUID() : generateId('ws');
    const record: WorkspaceRecord = {
      id,
      ownerId: user.id,
      name: input.name.trim() || 'New Workspace',
      description: input.description?.trim() ?? '',
      createdAt: now,
      updatedAt: now,
    };

    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb.from('workspaces').insert({
        id: record.id,
        owner_id: record.ownerId,
        name: record.name,
      });
      if (error) throw new Error(error.message);
      return record;
    }

    const db = readLocalDb();
    // Ensure default workspace exists first so existing projects stay attached to it
    if (!(db.workspaces ?? []).some((w) => w.ownerId === user.id)) {
      db.workspaces = [
        ...(db.workspaces ?? []),
        {
          id: user.workspaceId,
          ownerId: user.id,
          name: 'Main Workspace',
          description: 'Default workspace for your invitations.',
          createdAt: now,
          updatedAt: now,
        },
      ];
    }
    db.workspaces = [...(db.workspaces ?? []), record];
    writeLocalDb(db);
    return record;
  },

  async updateWorkspace(
    user: AuthUser,
    workspaceId: string,
    updates: { name?: string; description?: string }
  ): Promise<WorkspaceRecord | null> {
    const now = new Date().toISOString();
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('workspaces')
        .update({
          ...(updates.name ? { name: updates.name.trim() } : {}),
          updated_at: now,
        })
        .eq('id', workspaceId)
        .eq('owner_id', user.id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        id: data.id,
        ownerId: data.owner_id,
        name: data.name,
        description: updates.description ?? '',
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    }

    const db = readLocalDb();
    const list = db.workspaces ?? [];
    const idx = list.findIndex((w) => w.id === workspaceId && w.ownerId === user.id);
    if (idx === -1) return null;
    list[idx] = {
      ...list[idx],
      name: updates.name?.trim() || list[idx].name,
      description: updates.description !== undefined ? updates.description.trim() : list[idx].description,
      updatedAt: now,
    };
    db.workspaces = list;
    writeLocalDb(db);
    return list[idx];
  },

  async deleteWorkspace(user: AuthUser, workspaceId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      const now = new Date().toISOString();
      await sb.from('projects').update({ deleted_at: now }).eq('workspace_id', workspaceId);
      const { error } = await sb
        .from('workspaces')
        .update({ deleted_at: now })
        .eq('id', workspaceId)
        .eq('owner_id', user.id);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readLocalDb();
    const owned = (db.workspaces ?? []).filter((w) => w.ownerId === user.id);
    if (owned.length <= 1) {
      throw new Error('Minimal harus ada 1 workspace aktif.');
    }

    const projectIdsToDelete = new Set(
      db.projects
        .filter((p) => p.ownerId === user.id && p.workspaceId === workspaceId)
        .map((p) => p.id)
    );

    db.workspaces = (db.workspaces ?? []).filter(
      (w) => !(w.id === workspaceId && w.ownerId === user.id)
    );
    db.projects = db.projects.filter((p) => !projectIdsToDelete.has(p.id));
    db.guests = db.guests.filter((g) => !projectIdsToDelete.has(g.projectId));
    db.rsvps = db.rsvps.filter((r) => !projectIdsToDelete.has(r.projectId));
    db.analytics = db.analytics.filter((a) => !projectIdsToDelete.has(a.projectId));
    for (const [slug, snap] of Object.entries(db.publishedSnapshots)) {
      if (projectIdsToDelete.has(snap.projectId)) {
        delete db.publishedSnapshots[slug];
      }
    }
    writeLocalDb(db);

    const remaining = db.workspaces.filter((w) => w.ownerId === user.id);
    if (remaining[0] && this.getActiveWorkspaceId(user) === workspaceId) {
      this.setActiveWorkspaceId(remaining[0].id);
    }
  },

  // --- PROJECTS ---
  async listProjects(user: AuthUser, workspaceId?: string): Promise<ProjectRecord[]> {
    const sb = getSupabaseClient();
    if (sb) {
      let query = sb
        .from('projects')
        .select('*')
        .is('deleted_at', null)
        .order('updated_at', { ascending: false });
      if (workspaceId) {
        query = query.eq('workspace_id', workspaceId);
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        workspaceId: row.workspace_id,
        ownerId: row.owner_id,
        name: row.name,
        eventType: row.event_type as EventType,
        status: row.status as ProjectStatus,
        slug: row.slug,
        thumbnailUrl: row.thumbnail_url,
        versionNumber: row.version_number ?? 1,
        document: migrateDocument(row.document_json),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        publishedAt: row.published_at,
      }));
    }

    const db = readLocalDb();
    const idbAll = await idbListProjects<ProjectRecord>();
    const merged = new Map<string, ProjectRecord>();
    for (const p of db.projects) {
      if (p.ownerId === user.id && (!workspaceId || p.workspaceId === workspaceId)) {
        merged.set(p.id, p);
      }
    }
    for (const p of idbAll) {
      if (p.ownerId === user.id && (!workspaceId || p.workspaceId === workspaceId)) {
        const cur = merged.get(p.id);
        if (!cur || p.updatedAt >= cur.updatedAt || p.versionNumber >= cur.versionNumber) {
          merged.set(p.id, p);
        }
      }
    }
    return Array.from(merged.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getProject(user: AuthUser, projectIdOrSlug: string): Promise<ProjectRecord | null> {
    const cleanKey = projectIdOrSlug.trim().toLowerCase();
    const isUuidLike = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      projectIdOrSlug
    );
    const sb = getSupabaseClient();
    if (sb) {
      if (isUuidLike) {
        const { data, error } = await sb
          .from('projects')
          .select('*')
          .eq('id', projectIdOrSlug)
          .is('deleted_at', null)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (data) {
          return {
            id: data.id,
            workspaceId: data.workspace_id,
            ownerId: data.owner_id,
            name: data.name,
            eventType: data.event_type as EventType,
            status: data.status as ProjectStatus,
            slug: data.slug,
            thumbnailUrl: data.thumbnail_url,
            versionNumber: data.version_number ?? 1,
            document: migrateDocument(data.document_json),
            createdAt: data.created_at,
            updatedAt: data.updated_at,
            publishedAt: data.published_at,
          };
        }
      }
      // Fallback: match by slug or coupleSlugify(name)
      const all = await this.listProjects(user);
      const matched = all.find(
        (p) =>
          p.id === projectIdOrSlug ||
          (p.slug && p.slug.toLowerCase() === cleanKey) ||
          coupleSlugify(p.name) === cleanKey
      );
      return matched ?? null;
    }

    const db = readLocalDb();
    const allIdb = await idbListProjects<ProjectRecord>();
    const combined = new Map<string, ProjectRecord>();
    for (const p of db.projects) {
      if (p.ownerId === user.id) combined.set(p.id, p);
    }
    for (const p of allIdb) {
      if (p.ownerId === user.id) {
        const cur = combined.get(p.id);
        if (!cur || (p.updatedAt >= cur.updatedAt && p.versionNumber >= cur.versionNumber)) {
          combined.set(p.id, p);
        }
      }
    }
    const owned = Array.from(combined.values());
    const found =
      owned.find((p) => p.id === projectIdOrSlug) ??
      owned.find((p) => p.slug && p.slug.toLowerCase() === cleanKey) ??
      owned.find((p) => coupleSlugify(p.name) === cleanKey) ??
      null;
    return found ? { ...found, document: migrateDocument(found.document) } : null;
  },

  async createProject(
    user: AuthUser,
    input: {
      name: string;
      eventType: EventType;
      template?: TemplateDefinition | null;
      workspaceId?: string;
    }
  ): Promise<ProjectRecord> {
    const now = new Date().toISOString();
    const projectId = crypto.randomUUID ? crypto.randomUUID() : generateId('proj');
    const isUuid = (v: string | undefined | null): v is string =>
      Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v));
    const allowedEventTypes: EventType[] = [
      'wedding',
      'engagement',
      'birthday',
      'graduation',
      'corporate',
      'custom',
    ];
    const safeEventType: EventType = allowedEventTypes.includes(input.eventType)
      ? input.eventType
      : 'custom';

    let targetWorkspaceId = input.workspaceId || this.getActiveWorkspaceId(user);
    const sb = getSupabaseClient();
    if (sb) {
      // Ensure targetWorkspaceId is a real workspace UUID belonging to this user in Supabase
      const workspaces = await this.listWorkspaces(user);
      const validWs =
        workspaces.find((w) => w.id === targetWorkspaceId) ??
        workspaces.find((w) => w.id === user.workspaceId) ??
        workspaces[0];
      if (validWs) {
        targetWorkspaceId = validWs.id;
        this.setActiveWorkspaceId(validWs.id);
      } else if (!isUuid(targetWorkspaceId)) {
        const createdWs = await this.createWorkspace(user, { name: 'Main Workspace' });
        targetWorkspaceId = createdWs.id;
        this.setActiveWorkspaceId(createdWs.id);
      }
    }

    const rawDoc = input.template
      ? input.template.buildDocument(projectId, input.name)
      : createBlankDocument(projectId, input.name, safeEventType);

    // Deduplicate customFonts by id/name to prevent redundant base64 bloat in imported JSON templates
    const seenFontKeys = new Set<string>();
    const dedupedCustomFonts = (rawDoc.customFonts ?? []).filter((f) => {
      const k = f.id || f.familyName;
      if (seenFontKeys.has(k)) return false;
      seenFontKeys.add(k);
      return true;
    });
    const document: InvitationDocument = {
      ...rawDoc,
      customFonts: dedupedCustomFonts,
    };

    const record: ProjectRecord = {
      id: projectId,
      workspaceId: targetWorkspaceId,
      ownerId: user.id,
      name: input.name,
      eventType: safeEventType,
      status: 'draft',
      slug: null,
      thumbnailUrl: document.publish.ogImageUrl || null,
      versionNumber: 1,
      document,
      createdAt: now,
      updatedAt: now,
      publishedAt: null,
    };

    if (sb) {
      const { error } = await sb.from('projects').insert({
        id: record.id,
        workspace_id: record.workspaceId,
        owner_id: record.ownerId,
        name: record.name,
        event_type: record.eventType,
        status: record.status,
        document_json: record.document,
        version_number: 1,
      });
      if (error) throw new Error(error.message);
      await idbSaveProject(record.id, record);
      return record;
    }

    // Always persist to IndexedDB first (handles large 2MB+ imported JSON templates with embedded images/fonts)
    await idbSaveProject(record.id, record);
    const db = readLocalDb();
    db.projects.unshift(record);
    writeLocalDb(db);
    return record;
  },

  async saveProjectDocument(
    user: AuthUser,
    projectId: string,
    document: InvitationDocument,
    meta?: { name?: string; status?: ProjectStatus }
  ): Promise<ProjectRecord> {
    const validated = migrateDocument({
      ...document,
      updatedAt: new Date().toISOString(),
    });
    const now = validated.updatedAt;

    const sb = getSupabaseClient();
    if (sb) {
      // 1. Prefer atomic RPC if installed via persistence_and_autosave.sql
      const { data: rpcRow, error: rpcErr } = await sb.rpc('save_project_document_atomic', {
        p_project_id: projectId,
        p_name: meta?.name ?? validated.name,
        p_document_json: validated,
        p_thumbnail_url: validated.publish.ogImageUrl || null,
        p_status: meta?.status ?? null,
      });

      if (!rpcErr && rpcRow) {
        const row = Array.isArray(rpcRow) ? rpcRow[0] : rpcRow;
        if (row) {
          const rec: ProjectRecord = {
            id: row.id,
            workspaceId: row.workspace_id,
            ownerId: row.owner_id,
            name: row.name,
            eventType: row.event_type as EventType,
            status: row.status as ProjectStatus,
            slug: row.slug,
            thumbnailUrl: row.thumbnail_url,
            versionNumber: row.version_number ?? 1,
            document: validated,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            publishedAt: row.published_at,
          };
          await idbSaveProject(projectId, rec);
          return rec;
        }
      }

      // 2. Standard Supabase update/upsert fallback
      const updatePayload: Record<string, unknown> = {
        name: meta?.name ?? validated.name,
        document_json: validated,
        thumbnail_url: validated.publish.ogImageUrl || null,
        updated_at: now,
      };
      if (meta?.status) {
        updatePayload.status = meta.status;
      }

      const { data: existing, error: updateErr } = await sb
        .from('projects')
        .update(updatePayload)
        .eq('id', projectId)
        .eq('owner_id', user.id)
        .select('*')
        .maybeSingle();

      if (updateErr) throw new Error(updateErr.message);

      let data = existing;
      if (!data) {
        const workspaces = await this.listWorkspaces(user);
        const wsId = workspaces[0]?.id || this.getActiveWorkspaceId(user);
        const { data: upserted, error: upsertErr } = await sb
          .from('projects')
          .upsert(
            {
              id: projectId,
              workspace_id: wsId,
              owner_id: user.id,
              name: meta?.name ?? validated.name,
              event_type: validated.eventType ?? 'wedding',
              status: meta?.status ?? 'draft',
              document_json: validated,
              thumbnail_url: validated.publish.ogImageUrl || null,
              version_number: 1,
              updated_at: now,
            },
            { onConflict: 'id' }
          )
          .select('*')
          .single();
        if (upsertErr) throw new Error(upsertErr.message);
        data = upserted;
      } else {
        const nextVersion = (data.version_number ?? 1) + 1;
        await sb
          .from('projects')
          .update({ version_number: nextVersion })
          .eq('id', projectId)
          .eq('owner_id', user.id);
        data = { ...data, version_number: nextVersion };
      }

      const rec: ProjectRecord = {
        id: data.id,
        workspaceId: data.workspace_id,
        ownerId: data.owner_id,
        name: data.name,
        eventType: data.event_type as EventType,
        status: data.status as ProjectStatus,
        slug: data.slug,
        thumbnailUrl: data.thumbnail_url,
        versionNumber: data.version_number ?? 1,
        document: validated,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        publishedAt: data.published_at,
      };
      await idbSaveProject(projectId, rec);
      return rec;
    }

    const db = readLocalDb();
    const idx = db.projects.findIndex((p) => p.id === projectId && p.ownerId === user.id);
    const idbExisting =
      idx === -1
        ? (await idbListProjects<ProjectRecord>()).find(
            (p) => p.id === projectId && p.ownerId === user.id
          ) ?? null
        : null;
    const baseProject = idx !== -1 ? db.projects[idx] : idbExisting;

    if (!baseProject) throw new Error('Project not found or unauthorized');

    const updated: ProjectRecord = {
      ...baseProject,
      name: meta?.name ?? validated.name,
      status: meta?.status ?? baseProject.status,
      versionNumber: (baseProject.versionNumber ?? 1) + 1,
      document: validated,
      updatedAt: now,
    };

    // Always persist full project (including embedded images & custom fonts) to IndexedDB so 5MB localStorage quota never fails saves
    await idbSaveProject(projectId, updated);

    if (idx !== -1) {
      db.projects[idx] = updated;
    } else {
      db.projects.unshift(updated);
    }
    const wroteFull = writeLocalDb(db);
    if (!wroteFull) {
      // localStorage hit quota: keep lightweight project metadata in localStorage while full media-rich document lives in IndexedDB
      const targetIdx = idx !== -1 ? idx : 0;
      db.projects[targetIdx] = {
        ...updated,
        document: {
          ...updated.document,
          mediaAssets: [],
          customFonts: [],
        },
      };
      writeLocalDb(db);
    }
    return updated;
  },

  async updateProjectMeta(
    user: AuthUser,
    projectId: string,
    patch: { name?: string; eventType?: EventType; status?: ProjectStatus }
  ): Promise<ProjectRecord> {
    const existing = await this.getProject(user, projectId);
    if (!existing) throw new Error('Workspace not found or unauthorized');

    const now = new Date().toISOString();
    const nextName = patch.name?.trim() || existing.name;
    const nextEventType = patch.eventType ?? existing.eventType;
    const nextStatus = patch.status ?? existing.status;

    const updatedDoc: InvitationDocument = {
      ...existing.document,
      name: nextName,
      eventType: nextEventType,
      updatedAt: now,
    };

    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('projects')
        .update({
          name: nextName,
          event_type: nextEventType,
          status: nextStatus,
          document_json: updatedDoc,
          updated_at: now,
        })
        .eq('id', projectId);
      if (error) throw new Error(error.message);
      return {
        ...existing,
        name: nextName,
        eventType: nextEventType,
        status: nextStatus,
        document: updatedDoc,
        updatedAt: now,
      };
    }

    const db = readLocalDb();
    const idx = db.projects.findIndex((p) => p.id === projectId && p.ownerId === user.id);
    if (idx === -1) throw new Error('Workspace not found or unauthorized');

    if (nextStatus === 'unpublished' || nextStatus === 'archived') {
      const slug = db.projects[idx].slug;
      if (slug && db.publishedSnapshots[slug]?.projectId === projectId) {
        delete db.publishedSnapshots[slug];
      }
    }

    const updated: ProjectRecord = {
      ...db.projects[idx],
      name: nextName,
      eventType: nextEventType,
      status: nextStatus,
      document: updatedDoc,
      updatedAt: now,
    };
    await idbSaveProject(projectId, updated);
    db.projects[idx] = updated;
    writeLocalDb(db);
    return updated;
  },

  async duplicateProject(user: AuthUser, projectId: string): Promise<ProjectRecord> {
    const existing = await this.getProject(user, projectId);
    if (!existing) throw new Error('Project not found');
    const copyName = `${existing.name} (Copy)`;
    const tpl = cloneDocumentAsTemplate(existing.document, copyName, 'custom');
    return this.createProject(user, {
      name: copyName,
      eventType: existing.eventType,
      template: tpl,
    });
  },

  async deleteProject(user: AuthUser, projectId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('projects')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', projectId)
        .eq('owner_id', user.id);
      if (error) throw new Error(error.message);
      await idbDeleteProject(projectId);
      try {
        localStorage.removeItem(`mendaraa_recovery_${projectId}`);
      } catch {
        // ignore
      }
      return;
    }

    const db = readLocalDb();
    const localTarget = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    const idbTarget = !localTarget
      ? (await idbListProjects<ProjectRecord>()).find(
          (p) => p.id === projectId && p.ownerId === user.id
        ) ?? null
      : null;
    const target = localTarget ?? idbTarget;
    if (!target) return;

    if (target.slug && db.publishedSnapshots[target.slug]?.projectId === projectId) {
      delete db.publishedSnapshots[target.slug];
      await idbDeletePublishedSnapshot(target.slug);
    }
    for (const [snapSlug, snap] of Object.entries(db.publishedSnapshots)) {
      if (snap.projectId === projectId) {
        delete db.publishedSnapshots[snapSlug];
        await idbDeletePublishedSnapshot(snapSlug);
      }
    }
    db.projects = db.projects.filter((p) => !(p.id === projectId && p.ownerId === user.id));
    db.guests = db.guests.filter((g) => g.projectId !== projectId);
    db.rsvps = db.rsvps.filter((r) => r.projectId !== projectId);
    db.analytics = db.analytics.filter((a) => a.projectId !== projectId);
    await idbDeleteProject(projectId);
    try {
      localStorage.removeItem(`mendaraa_recovery_${projectId}`);
    } catch {
      // ignore
    }
    writeLocalDb(db);
  },

  // --- PUBLISHING ---
  async publishProject(
    user: AuthUser,
    projectId: string,
    options: { slug: string; seoTitle: string; seoDescription: string; ogImageUrl: string }
  ): Promise<ProjectRecord> {
    const project = await this.getProject(user, projectId);
    if (!project) throw new Error('Project not found');

    const cleanSlug = slugify(options.slug || project.name);
    if (cleanSlug.length < 3) {
      throw new Error('Slug must be at least 3 URL-safe characters.');
    }

    const now = new Date().toISOString();
    const updatedDoc: InvitationDocument = {
      ...project.document,
      publish: {
        ...project.document.publish,
        slug: cleanSlug,
        seoTitle: options.seoTitle || project.name,
        seoDescription: options.seoDescription,
        ogImageUrl: options.ogImageUrl,
      },
      updatedAt: now,
    };

    const publicSnapshotDoc = stripClientPortalSecrets(updatedDoc);

    const sb = getSupabaseClient();
    if (sb) {
      const seoJson = {
        seoTitle: updatedDoc.publish.seoTitle,
        seoDescription: updatedDoc.publish.seoDescription,
        ogImageUrl: updatedDoc.publish.ogImageUrl,
      };
      const { data: pubRpcRow, error: pubRpcErr } = await sb.rpc('publish_project_atomic', {
        p_project_id: project.id,
        p_slug: cleanSlug,
        p_document_json: publicSnapshotDoc,
        p_seo_json: seoJson,
      });
      if (!pubRpcErr && pubRpcRow) {
        const row = Array.isArray(pubRpcRow) ? pubRpcRow[0] : pubRpcRow;
        if (row) {
          // Ensure projects.document_json retains Client Portal PIN config while publication_versions stays clean
          if (
            updatedDoc.publish.clientPortalPinHash ||
            updatedDoc.publish.clientPortalEnabled
          ) {
            await sb
              .from('projects')
              .update({ document_json: updatedDoc })
              .eq('id', project.id);
          }
          const rec: ProjectRecord = {
            ...project,
            slug: row.slug,
            status: 'published',
            versionNumber: row.version_number ?? project.versionNumber + 1,
            document: updatedDoc,
            publishedAt: row.published_at ?? now,
            updatedAt: row.updated_at ?? now,
          };
          await idbSaveProject(project.id, rec);
          await idbSavePublishedSnapshot(cleanSlug, {
            projectId: project.id,
            slug: cleanSlug,
            document: structuredClone(publicSnapshotDoc),
            publishedAt: rec.publishedAt ?? now,
          });
          return rec;
        }
      }

      const nextVersion = project.versionNumber + 1;
      const { data: pubVer, error: pubErr } = await sb
        .from('publication_versions')
        .insert({
          project_id: project.id,
          version_number: nextVersion,
          slug: cleanSlug,
          snapshot_json: publicSnapshotDoc,
          seo_json: seoJson,
          published_by: user.id,
        })
        .select('id')
        .single();
      if (pubErr) throw new Error(pubErr.message);

      const { error: updErr } = await sb
        .from('projects')
        .update({
          slug: cleanSlug,
          status: 'published',
          document_json: updatedDoc,
          version_number: nextVersion,
          published_version_id: pubVer.id,
          published_at: now,
        })
        .eq('id', project.id);
      if (updErr) throw new Error(updErr.message);

      const rec: ProjectRecord = {
        ...project,
        slug: cleanSlug,
        status: 'published',
        versionNumber: nextVersion,
        document: updatedDoc,
        publishedAt: now,
        updatedAt: now,
      };
      await idbSaveProject(project.id, rec);
      await idbSavePublishedSnapshot(cleanSlug, {
        projectId: project.id,
        slug: cleanSlug,
        document: structuredClone(publicSnapshotDoc),
        publishedAt: now,
      });
      return rec;
    }

    const db = readLocalDb();
    const idbAll = await idbListProjects<ProjectRecord>();
    const conflict =
      db.projects.find((p) => p.slug === cleanSlug && p.id !== projectId) ??
      idbAll.find((p) => p.slug === cleanSlug && p.id !== projectId);
    if (conflict) {
      throw new Error(`The URL slug "${cleanSlug}" is already in use.`);
    }

    const idx = db.projects.findIndex((p) => p.id === projectId && p.ownerId === user.id);
    const prevSlug = idx !== -1 ? db.projects[idx].slug : project.slug;
    if (prevSlug && prevSlug !== cleanSlug) {
      delete db.publishedSnapshots[prevSlug];
      await idbDeletePublishedSnapshot(prevSlug);
    }

    const updated: ProjectRecord = {
      ...project,
      slug: cleanSlug,
      status: 'published',
      versionNumber: project.versionNumber + 1,
      document: updatedDoc,
      publishedAt: now,
      updatedAt: now,
    };
    const snapshot = {
      projectId: updated.id,
      slug: cleanSlug,
      document: structuredClone(publicSnapshotDoc),
      publishedAt: now,
    };

    // Always persist both full project & published snapshot to IndexedDB so large images never fail to publish
    await idbSaveProject(projectId, updated);
    await idbSavePublishedSnapshot(cleanSlug, snapshot);

    if (idx !== -1) {
      db.projects[idx] = updated;
    } else {
      db.projects.unshift(updated);
    }
    db.publishedSnapshots[cleanSlug] = snapshot;
    const wroteFull = writeLocalDb(db);
    if (!wroteFull) {
      const targetIdx = idx !== -1 ? idx : 0;
      db.projects[targetIdx] = {
        ...updated,
        document: {
          ...updated.document,
          mediaAssets: [],
          customFonts: [],
        },
      };
      delete db.publishedSnapshots[cleanSlug];
      writeLocalDb(db);
    }
    return updated;
  },

  async unpublishProject(user: AuthUser, projectId: string): Promise<ProjectRecord> {
    const project = await this.getProject(user, projectId);
    if (!project) throw new Error('Project not found');
    const now = new Date().toISOString();

    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('projects')
        .update({ status: 'unpublished', updated_at: now })
        .eq('id', projectId);
      if (error) throw new Error(error.message);
      if (project.slug) {
        await idbDeletePublishedSnapshot(project.slug);
      }
      return { ...project, status: 'unpublished', updatedAt: now };
    }

    const db = readLocalDb();
    const idx = db.projects.findIndex((p) => p.id === projectId && p.ownerId === user.id);
    const prevSlug = (idx !== -1 ? db.projects[idx].slug : null) ?? project.slug;
    if (prevSlug) {
      delete db.publishedSnapshots[prevSlug];
      await idbDeletePublishedSnapshot(prevSlug);
    }
    const updatedUnpub: ProjectRecord = { ...project, status: 'unpublished', updatedAt: now };
    await idbSaveProject(projectId, updatedUnpub);
    if (idx !== -1) {
      db.projects[idx] = updatedUnpub;
      writeLocalDb(db);
    }
    return updatedUnpub;
  },

  // --- PUBLIC RESOLUTION (Used by Public Renderer) ---
  async resolvePublicBySlug(slug: string): Promise<{
    slug: string;
    projectId: string;
    document: InvitationDocument;
    guest: { displayName: string; groupName: string; rsvpStatus: string } | null;
  } | null> {
    const cleanSlug = slug.trim().toLowerCase();
    if (isSupabaseConfigured()) {
      try {
        const res = await fetch(`/api/public/slug/${encodeURIComponent(cleanSlug)}`);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const payload = (await res.json()) as {
            slug: string;
            document: InvitationDocument;
            guest: null;
          };
          return {
            slug: payload.slug,
            projectId: payload.document.projectId,
            document: migrateDocument(stripClientPortalSecrets(payload.document)),
            guest: null,
          };
        }
      } catch {
        // Fall through to Supabase RPC / local cache fallback
      }

      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { data: rpcData, error: rpcErr } = await sb.rpc(
            'resolve_public_invitation_by_slug',
            { p_slug: cleanSlug }
          );
          if (!rpcErr && rpcData && typeof rpcData === 'object' && 'document' in rpcData) {
            const payload = rpcData as { slug: string; document: InvitationDocument };
            return {
              slug: payload.slug,
              projectId: payload.document.projectId,
              document: migrateDocument(stripClientPortalSecrets(payload.document)),
              guest: null,
            };
          }
        } catch {
          // ignore if RPC not installed yet
        }
      }

      // Same-browser fallback (useful during local dev or before Worker secrets are added)
      const idbFallback = await idbLoadPublishedSnapshot<{
        projectId: string;
        slug: string;
        document: InvitationDocument;
        publishedAt: string;
      }>(cleanSlug);
      if (idbFallback) {
        return {
          slug: idbFallback.slug,
          projectId: idbFallback.projectId,
          document: migrateDocument(stripClientPortalSecrets(idbFallback.document)),
          guest: null,
        };
      }
      return null;
    }

    const idbSnap = await idbLoadPublishedSnapshot<{
      projectId: string;
      slug: string;
      document: InvitationDocument;
      publishedAt: string;
    }>(cleanSlug);
    const db = readLocalDb();
    const snap = idbSnap ?? db.publishedSnapshots[cleanSlug];
    if (!snap) return null;
    return {
      slug: snap.slug,
      projectId: snap.projectId,
      document: migrateDocument(stripClientPortalSecrets(snap.document)),
      guest: null,
    };
  },

  async resolvePublicByGuestToken(token: string): Promise<{
    slug: string;
    projectId: string;
    document: InvitationDocument;
    guest: { displayName: string; groupName: string; rsvpStatus: string };
  } | null> {
    const cleanToken = token.trim();
    if (isSupabaseConfigured()) {
      try {
        const res = await fetch(`/api/public/guest/${encodeURIComponent(cleanToken)}`);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const payload = (await res.json()) as {
            slug: string;
            document: InvitationDocument;
            guest: { displayName: string; groupName: string; rsvpStatus: string };
          };
          return {
            slug: payload.slug,
            projectId: payload.document.projectId,
            document: migrateDocument(stripClientPortalSecrets(payload.document)),
            guest: payload.guest,
          };
        }
      } catch {
        // Fall through to Supabase RPC fallback
      }

      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { data: rpcData, error: rpcErr } = await sb.rpc(
            'resolve_public_invitation_by_token',
            { p_token: cleanToken }
          );
          if (!rpcErr && rpcData && typeof rpcData === 'object' && 'document' in rpcData) {
            const payload = rpcData as {
              slug: string;
              document: InvitationDocument;
              guest: { displayName: string; groupName: string; rsvpStatus: string };
            };
            return {
              slug: payload.slug,
              projectId: payload.document.projectId,
              document: migrateDocument(stripClientPortalSecrets(payload.document)),
              guest: payload.guest,
            };
          }
        } catch {
          // ignore if RPC not installed yet
        }
      }
      return null;
    }

    const db = readLocalDb();
    const guest = db.guests.find((g) => g.token === cleanToken);
    if (!guest) return null;

    type PublishedSnap = {
      projectId: string;
      slug: string;
      document: InvitationDocument;
      publishedAt: string;
    };

    const localProj =
      db.projects.find((p) => p.id === guest.projectId) ??
      (await idbLoadProject<ProjectRecord>(guest.projectId));

    let snap: PublishedSnap | null = localProj?.slug
      ? await idbLoadPublishedSnapshot<PublishedSnap>(localProj.slug)
      : null;

    if (!snap) {
      const allIdbSnaps = await idbListPublishedSnapshots<PublishedSnap>();
      snap = allIdbSnaps.find((s) => s.projectId === guest.projectId) ?? null;
    }

    if (!snap) {
      snap =
        Object.values(db.publishedSnapshots).find((s) => s.projectId === guest.projectId) ?? null;
    }

    // Final safety fallback: if project itself is marked published in IndexedDB, serve its document
    if (!snap && localProj && localProj.status === 'published' && localProj.slug) {
      snap = {
        projectId: localProj.id,
        slug: localProj.slug,
        document: localProj.document,
        publishedAt: localProj.publishedAt ?? localProj.updatedAt,
      };
    }

    if (!snap) return null;

    // Mark opened without exposing guest PII
    if (guest.invitationStatus !== 'opened') {
      guest.invitationStatus = 'opened';
      writeLocalDb(db);
    }

    return {
      slug: snap.slug,
      projectId: snap.projectId,
      document: migrateDocument(stripClientPortalSecrets(snap.document)),
      guest: {
        displayName: guest.displayName,
        groupName: guest.groupName,
        rsvpStatus: guest.rsvpStatus,
      },
    };
  },

  async resolvePublicBySlugAndGuest(
    slug: string,
    guestSlug: string
  ): Promise<{
    slug: string;
    projectId: string;
    document: InvitationDocument;
    guest: { displayName: string; groupName: string; rsvpStatus: string } | null;
  } | null> {
    const cleanSlug = slug.trim().toLowerCase();
    const cleanGuestSlug = guestSlugify(decodeURIComponent(guestSlug || ''));
    const rawGuestParam = decodeURIComponent(guestSlug || '').trim();

    if (isSupabaseConfigured()) {
      try {
        const res = await fetch(
          `/api/public/slug/${encodeURIComponent(cleanSlug)}/guest/${encodeURIComponent(cleanGuestSlug || rawGuestParam)}`
        );
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const payload = (await res.json()) as {
            slug: string;
            document: InvitationDocument;
            guest: { displayName: string; groupName: string; rsvpStatus: string } | null;
          };
          return {
            slug: payload.slug,
            projectId: payload.document.projectId,
            document: migrateDocument(stripClientPortalSecrets(payload.document)),
            guest: payload.guest,
          };
        }
      } catch {
        // Fall through to Supabase RPC / slug fallback
      }

      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { data: rpcData, error: rpcErr } = await sb.rpc(
            'resolve_public_invitation_by_slug_and_guest',
            { p_slug: cleanSlug, p_guest_slug: cleanGuestSlug || rawGuestParam }
          );
          if (!rpcErr && rpcData && typeof rpcData === 'object' && 'document' in rpcData) {
            const payload = rpcData as {
              slug: string;
              document: InvitationDocument;
              guest: { displayName: string; groupName: string; rsvpStatus: string } | null;
            };
            return {
              slug: payload.slug,
              projectId: payload.document.projectId,
              document: migrateDocument(stripClientPortalSecrets(payload.document)),
              guest: payload.guest,
            };
          }
        } catch {
          // ignore if RPC not installed yet
        }
      }

      // Graceful fallback: open the published invitation by slug
      const base = await this.resolvePublicBySlug(cleanSlug);
      if (!base) return null;
      return {
        ...base,
        guest: rawGuestParam
          ? { displayName: rawGuestParam.replace(/[-_]+/g, ' '), groupName: 'Guest', rsvpStatus: 'pending' }
          : null,
      };
    }

    const base = await this.resolvePublicBySlug(cleanSlug);
    if (!base) return null;

    const db = readLocalDb();
    const matchedGuest = db.guests.find(
      (g) =>
        g.projectId === base.projectId &&
        (guestSlugify(g.displayName || '') === cleanGuestSlug ||
          guestSlugify(g.fullName || '') === cleanGuestSlug ||
          g.token === rawGuestParam)
    );

    if (matchedGuest) {
      if (matchedGuest.invitationStatus !== 'opened') {
        matchedGuest.invitationStatus = 'opened';
        writeLocalDb(db);
      }
      return {
        ...base,
        guest: {
          displayName: matchedGuest.displayName || matchedGuest.fullName,
          groupName: matchedGuest.groupName,
          rsvpStatus: matchedGuest.rsvpStatus,
        },
      };
    }

    return {
      ...base,
      guest: rawGuestParam
        ? { displayName: rawGuestParam.replace(/[-_]+/g, ' '), groupName: 'Guest', rsvpStatus: 'pending' }
        : null,
    };
  },

  // --- GUESTS ---
  async listGuests(user: AuthUser, projectId: string): Promise<GuestRecord[]> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('guests')
        .select('*, invitation_tokens(token)')
        .eq('project_id', projectId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        projectId: row.project_id,
        fullName: row.full_name,
        displayName: row.display_name,
        email: row.email ?? '',
        phone: row.phone ?? '',
        groupName: row.group_name ?? 'General',
        invitationStatus: row.invitation_status,
        rsvpStatus: row.rsvp_status,
        token: Array.isArray(row.invitation_tokens)
          ? row.invitation_tokens[0]?.token ?? ''
          : (row.invitation_tokens as { token?: string } | null)?.token ?? '',
        customFields: row.custom_fields ?? {},
        createdAt: row.created_at,
      }));
    }

    const db = readLocalDb();
    const proj = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    if (!proj) return [];
    return db.guests
      .filter((g) => g.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async addGuestsBulk(
    user: AuthUser,
    projectId: string,
    rows: Array<{
      fullName: string;
      displayName?: string;
      email?: string;
      phone?: string;
      groupName?: string;
    }>
  ): Promise<GuestRecord[]> {
    const now = new Date().toISOString();
    const created: GuestRecord[] = rows.map((r) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : generateId('gst'),
      projectId,
      fullName: r.fullName.trim(),
      displayName: (r.displayName || r.fullName).trim(),
      email: (r.email || '').trim(),
      phone: (r.phone || '').trim(),
      groupName: (r.groupName || 'General').trim(),
      invitationStatus: 'pending',
      rsvpStatus: 'pending',
      token: generateSecureToken(24),
      customFields: {},
      createdAt: now,
    }));

    const sb = getSupabaseClient();
    if (sb) {
      const { error: gErr } = await sb.from('guests').insert(
        created.map((g) => ({
          id: g.id,
          project_id: g.projectId,
          full_name: g.fullName,
          display_name: g.displayName,
          email: g.email || null,
          phone: g.phone || null,
          group_name: g.groupName,
        }))
      );
      if (gErr) throw new Error(gErr.message);

      const { error: tErr } = await sb.from('invitation_tokens').insert(
        created.map((g) => ({
          project_id: g.projectId,
          guest_id: g.id,
          token: g.token,
        }))
      );
      if (tErr) throw new Error(tErr.message);
      return created;
    }

    const db = readLocalDb();
    const proj = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    if (!proj) throw new Error('Unauthorized');
    db.guests.unshift(...created);
    writeLocalDb(db);
    return created;
  },

  async updateGuest(
    user: AuthUser,
    guestId: string,
    patch: Partial<Pick<GuestRecord, 'fullName' | 'displayName' | 'email' | 'phone' | 'groupName' | 'invitationStatus'>>
  ): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('guests')
        .update({
          full_name: patch.fullName,
          display_name: patch.displayName,
          email: patch.email,
          phone: patch.phone,
          group_name: patch.groupName,
          invitation_status: patch.invitationStatus,
        })
        .eq('id', guestId);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readLocalDb();
    const idx = db.guests.findIndex((g) => g.id === guestId);
    if (idx === -1) return;
    const proj = db.projects.find((p) => p.id === db.guests[idx].projectId && p.ownerId === user.id);
    if (!proj) throw new Error('Unauthorized');
    db.guests[idx] = { ...db.guests[idx], ...patch };
    writeLocalDb(db);
  },

  async deleteGuest(user: AuthUser, guestId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('guests')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', guestId);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readLocalDb();
    const target = db.guests.find((g) => g.id === guestId);
    if (!target) return;
    const proj = db.projects.find((p) => p.id === target.projectId && p.ownerId === user.id);
    if (!proj) throw new Error('Unauthorized');
    db.guests = db.guests.filter((g) => g.id !== guestId);
    writeLocalDb(db);
  },

  // --- RSVPS ---
  async submitPublicRsvp(input: {
    projectId: string;
    slug?: string;
    token?: string;
    respondentName: string;
    attendance: 'attending' | 'not_attending' | 'maybe';
    guestCount: number;
    message: string;
    customAnswers?: Record<string, string>;
  }): Promise<RsvpRecord> {
    if (isSupabaseConfigured()) {
      const res = await fetch('/api/public/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to submit RSVP');
      }
    }

    const db = readLocalDb();
    const matchedGuest = input.token ? db.guests.find((g) => g.token === input.token) : null;
    const now = new Date().toISOString();

    const existingIdx = matchedGuest
      ? db.rsvps.findIndex((r) => r.projectId === input.projectId && r.guestId === matchedGuest.id)
      : -1;

    const record: RsvpRecord = {
      id: existingIdx >= 0 ? db.rsvps[existingIdx].id : generateId('rsvp'),
      projectId: input.projectId,
      guestId: matchedGuest?.id ?? null,
      token: input.token ?? null,
      respondentName: input.respondentName.trim(),
      attendance: input.attendance,
      guestCount: input.attendance === 'not_attending' ? 0 : input.guestCount,
      message: input.message.trim(),
      customAnswers: input.customAnswers ?? {},
      submittedAt: now,
    };

    if (existingIdx >= 0) {
      db.rsvps[existingIdx] = record;
    } else {
      db.rsvps.unshift(record);
    }

    if (matchedGuest) {
      matchedGuest.rsvpStatus = input.attendance;
    }

    db.analytics.unshift({
      id: generateId('evt'),
      projectId: input.projectId,
      token: input.token ?? null,
      eventType: 'rsvp_submit',
      deviceCategory: detectDeviceCategory(),
      visitorHash: 'rsvp',
      createdAt: now,
    });
    writeLocalDb(db);
    return record;
  },

  async listRsvps(user: AuthUser, projectId: string): Promise<RsvpRecord[]> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('rsvp_responses')
        .select('*')
        .eq('project_id', projectId)
        .order('submitted_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => ({
        id: r.id,
        projectId: r.project_id,
        guestId: r.guest_id,
        token: null,
        respondentName: r.respondent_name,
        attendance: r.attendance,
        guestCount: r.guest_count,
        message: r.message ?? '',
        customAnswers: r.custom_answers ?? {},
        submittedAt: r.submitted_at,
      }));
    }

    const db = readLocalDb();
    const proj = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    if (!proj) return [];
    return db.rsvps.filter((r) => r.projectId === projectId);
  },

  async listPublicRsvps(input: {
    projectId?: string;
    slug?: string;
  }): Promise<
    Array<{
      id: string;
      respondentName: string;
      attendance: 'attending' | 'not_attending' | 'maybe';
      message: string;
      submittedAt: string;
    }>
  > {
    if (isSupabaseConfigured() && input.slug) {
      try {
        const res = await fetch(`/api/public/rsvps/${encodeURIComponent(input.slug)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            wishes?: Array<{
              id: string;
              respondentName: string;
              attendance: 'attending' | 'not_attending' | 'maybe';
              message: string;
              submittedAt: string;
            }>;
          };
          if (Array.isArray(data.wishes)) return data.wishes;
        }
      } catch {
        // fall back to local cache below
      }
    }

    const db = readLocalDb();
    return db.rsvps
      .filter((r) => (input.projectId ? r.projectId === input.projectId : true))
      .map((r) => ({
        id: r.id,
        respondentName: r.respondentName,
        attendance: r.attendance,
        message: r.message,
        submittedAt: r.submittedAt,
      }));
  },

  async deleteRsvp(user: AuthUser, projectId: string, rsvpId: string): Promise<void> {
    const sb = getSupabaseClient();
    if (sb) {
      const { error } = await sb
        .from('rsvp_responses')
        .delete()
        .eq('id', rsvpId)
        .eq('project_id', projectId);
      if (error) throw new Error(error.message);
    }

    const db = readLocalDb();
    const proj = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    if (proj || !sb) {
      db.rsvps = db.rsvps.filter((r) => !(r.id === rsvpId && r.projectId === projectId));
      writeLocalDb(db);
    }
  },

  // --- ANALYTICS ---
  async recordPublicVisit(input: {
    projectId: string;
    slug?: string;
    token?: string;
    eventType: 'page_view' | 'guest_view' | 'share_click';
  }): Promise<void> {
    const deviceCategory = detectDeviceCategory();
    if (isSupabaseConfigured()) {
      await fetch('/api/public/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: input.slug,
          token: input.token,
          eventType: input.eventType,
          deviceCategory,
        }),
      }).catch(() => {});
      return;
    }

    const db = readLocalDb();
    db.analytics.unshift({
      id: generateId('evt'),
      projectId: input.projectId,
      token: input.token ?? null,
      eventType: input.eventType,
      deviceCategory,
      visitorHash: input.token ? `g_${input.token.slice(0, 8)}` : `anon_${deviceCategory}`,
      createdAt: new Date().toISOString(),
    });
    writeLocalDb(db);
  },

  async listProjectAnalyticsEvents(
    user: AuthUser,
    projectId: string
  ): Promise<
    Array<{
      id: string;
      eventType: 'page_view' | 'guest_view' | 'rsvp_submit' | 'share_click';
      createdAt: string;
    }>
  > {
    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb
        .from('analytics_events')
        .select('id, event_type, created_at')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(2000);
      return (data ?? []).map((e) => ({
        id: e.id,
        eventType: e.event_type,
        createdAt: e.created_at,
      }));
    }

    const db = readLocalDb();
    const proj = db.projects.find((p) => p.id === projectId && p.ownerId === user.id);
    if (!proj) return [];
    return db.analytics
      .filter((a) => a.projectId === projectId)
      .map((a) => ({
        id: a.id,
        eventType: a.eventType,
        createdAt: a.createdAt,
      }));
  },

  async getProjectAnalytics(user: AuthUser, projectId: string): Promise<AnalyticsSummary> {
    const rsvps = await this.listRsvps(user, projectId);
    let events: Array<{
      id: string;
      eventType: 'page_view' | 'guest_view' | 'rsvp_submit' | 'share_click';
      deviceCategory: 'mobile' | 'tablet' | 'desktop' | 'unknown';
      visitorHash: string;
      createdAt: string;
    }> = [];

    const sb = getSupabaseClient();
    if (sb) {
      const { data } = await sb
        .from('analytics_events')
        .select('id, event_type, device_category, visitor_hash, created_at')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(500);
      events = (data ?? []).map((e) => ({
        id: e.id,
        eventType: e.event_type,
        deviceCategory: e.device_category,
        visitorHash: e.visitor_hash ?? e.id,
        createdAt: e.created_at,
      }));
    } else {
      const db = readLocalDb();
      events = db.analytics.filter((e) => e.projectId === projectId);
    }

    const visitEvents = events.filter((e) => e.eventType === 'page_view' || e.eventType === 'guest_view');
    const uniqueHashes = new Set(visitEvents.map((e) => e.visitorHash));
    const devices = { mobile: 0, tablet: 0, desktop: 0 };
    for (const e of visitEvents) {
      if (e.deviceCategory === 'mobile') devices.mobile += 1;
      else if (e.deviceCategory === 'tablet') devices.tablet += 1;
      else if (e.deviceCategory === 'desktop') devices.desktop += 1;
    }

    return {
      totalVisits: visitEvents.length,
      uniqueVisits: uniqueHashes.size,
      guestLinkVisits: visitEvents.filter((e) => e.eventType === 'guest_view').length,
      rsvpTotal: rsvps.length,
      attendingCount: rsvps.filter((r) => r.attendance === 'attending').length,
      notAttendingCount: rsvps.filter((r) => r.attendance === 'not_attending').length,
      maybeCount: rsvps.filter((r) => r.attendance === 'maybe').length,
      totalAttendees: rsvps
        .filter((r) => r.attendance === 'attending')
        .reduce((acc, r) => acc + r.guestCount, 0),
      devices,
      recentEvents: events.slice(0, 20).map((e) => ({
        id: e.id,
        eventType: e.eventType,
        deviceCategory: e.deviceCategory,
        createdAt: e.createdAt,
      })),
    };
  },

  // --- CUSTOM TEMPLATES, IMPORTER & VERSIONING ---
  listTemplates(user: AuthUser | null): TemplateDefinition[] {
    const db = readLocalDb();
    const userTemplates = user
      ? db.customTemplates
          .filter((t) => t.ownerId === user.id)
          .map((t) =>
            cloneDocumentAsTemplate(t.document, t.name, t.category, {
              id: t.id,
              description: t.description,
              tags: t.tags,
              author: t.author,
              version: t.version ?? '1.0.0',
              sourceUrl: t.sourceUrl,
              importedAt: t.importedAt,
              thumbnailUrl: t.thumbnailUrl,
              compatibilityStatus: t.compatibilityStatus ?? 'native',
              license: t.license,
              isImported: t.isImported ?? false,
              versionHistory: t.versionHistory,
              importReport: t.importReport,
            })
          )
      : [];
    return [...userTemplates, ...SYSTEM_TEMPLATES];
  },

  saveCustomTemplate(
    user: AuthUser,
    doc: InvitationDocument,
    name: string,
    category: TemplateCategory,
    extra?: {
      description?: string;
      tags?: string[];
      author?: string;
      sourceUrl?: string;
      license?: TemplateLicenseMetadata;
    }
  ): TemplateDefinition {
    const db = readLocalDb();
    const id = generateId('tpl');
    const now = new Date().toISOString();
    const snapshot = structuredClone(doc);
    const author = extra?.author ?? user.fullName;
    const license =
      extra?.license ??
      resolveLicenseMetadata({
        licenseName: 'MIT',
        spdxId: 'MIT',
        originalAuthor: author,
        attributionRequired: false,
        commercialUseAllowed: true,
        modificationAllowed: true,
        redistributionAllowed: true,
      });

    const initialVersion: TemplateVersionRecord = {
      id: generateId('tver'),
      version: '1.0.0',
      changelog: 'Initial template saved to library.',
      createdAt: now,
      author,
      document: structuredClone(snapshot),
      compatibilityStatus: 'native',
      validationIssueCount: 0,
    };

    db.customTemplates.unshift({
      id,
      ownerId: user.id,
      name,
      description: extra?.description ?? `Custom template saved from "${doc.name}".`,
      category,
      tags: extra?.tags ?? [category, 'custom'],
      author,
      version: '1.0.0',
      sourceUrl: extra?.sourceUrl,
      importedAt: now,
      compatibilityStatus: 'native',
      license,
      isImported: false,
      versionHistory: [initialVersion],
      document: snapshot,
    });
    writeLocalDb(db);
    return cloneDocumentAsTemplate(snapshot, name, category, {
      id,
      description: extra?.description,
      tags: extra?.tags ?? [category, 'custom'],
      author,
      version: '1.0.0',
      sourceUrl: extra?.sourceUrl,
      importedAt: now,
      compatibilityStatus: 'native',
      license,
      isImported: false,
      versionHistory: [initialVersion],
    });
  },

  async saveImportedTemplate(
    user: AuthUser,
    input: {
      document: InvitationDocument;
      metadata: TemplateImportMetadata;
      report: TemplateImportReport;
      changelog?: string;
    }
  ): Promise<{ template: TemplateDefinition; job: TemplateImportJobRecord }> {
    const db = readLocalDb();
    const id = generateId('tpl_imp');
    const now = new Date().toISOString();
    const snapshot = structuredClone(input.document);
    snapshot.name = input.metadata.name;
    snapshot.eventType = input.metadata.eventType;

    const initialVersion: TemplateVersionRecord = {
      id: generateId('tver'),
      version: input.metadata.version || '1.0.0',
      changelog:
        input.changelog ||
        `Imported from ${input.report.fileName} (${input.report.sourceSchemaName}).`,
      createdAt: now,
      author: input.metadata.author || user.fullName,
      document: structuredClone(snapshot),
      compatibilityStatus: input.report.compatibilityStatus,
      validationIssueCount: input.report.validationIssues.length,
    };

    db.customTemplates.unshift({
      id,
      ownerId: user.id,
      name: input.metadata.name,
      description: input.metadata.description,
      category: input.metadata.category,
      tags: input.metadata.tags,
      author: input.metadata.author,
      version: input.metadata.version || '1.0.0',
      sourceUrl: input.metadata.sourceUrl || undefined,
      importedAt: now,
      thumbnailUrl: input.metadata.thumbnailUrl,
      compatibilityStatus: input.report.compatibilityStatus,
      license: input.metadata.license,
      isImported: true,
      versionHistory: [initialVersion],
      importReport: input.report,
      document: snapshot,
    });

    const job: TemplateImportJobRecord = {
      id: generateId('impjob'),
      ownerId: user.id,
      templateId: id,
      templateName: input.metadata.name,
      sourceFileName: input.report.fileName,
      detectedFormat: input.report.detectedFormat,
      status: input.report.isValid ? 'succeeded' : 'needs_review',
      compatibilityStatus: input.report.compatibilityStatus,
      licenseName: input.metadata.license.licenseName,
      commercialUseAllowed: input.metadata.license.commercialUseAllowed,
      errorCount: input.report.validationIssues.filter((i) => i.severity === 'error').length,
      warningCount: input.report.validationIssues.filter((i) => i.severity === 'warning').length,
      unsupportedCount: input.report.unsupportedItems.length,
      report: input.report,
      createdAt: now,
    };
    db.templateImportJobs = [job, ...(db.templateImportJobs ?? [])].slice(0, 100);
    writeLocalDb(db);

    // Best-effort sync to Supabase cloud tables when configured
    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data: licRow } = await sb
          .from('template_licenses')
          .insert({
            workspace_id: user.workspaceId,
            license_name: input.metadata.license.licenseName,
            spdx_id: input.metadata.license.spdxId ?? null,
            license_url: input.metadata.license.licenseUrl ?? null,
            source_repository: input.metadata.license.sourceRepository || null,
            original_author: input.metadata.license.originalAuthor,
            attribution_required: input.metadata.license.attributionRequired,
            commercial_use_allowed: input.metadata.license.commercialUseAllowed,
            modification_allowed: input.metadata.license.modificationAllowed,
            redistribution_allowed: input.metadata.license.redistributionAllowed,
            is_unknown_license: input.metadata.license.isUnknownLicense,
          })
          .select('id')
          .single();

        const { data: srcRow } = await sb
          .from('template_sources')
          .insert({
            workspace_id: user.workspaceId,
            owner_id: user.id,
            source_name: input.report.fileName,
            source_type:
              input.report.detectedFormat === 'mendaraa-native-json'
                ? 'native_json'
                : input.report.detectedFormat === 'html-css-package'
                  ? 'html_css'
                  : input.report.detectedFormat === 'zip-package'
                    ? 'zip_package'
                    : 'compatible_json',
            source_url: input.metadata.sourceUrl || null,
            repository_url: input.metadata.sourceRepository || null,
          })
          .select('id')
          .single();

        if (licRow?.id) {
          const { data: libRow } = await sb
            .from('template_library')
            .insert({
              workspace_id: user.workspaceId,
              owner_id: user.id,
              source_id: srcRow?.id ?? null,
              license_id: licRow.id,
              name: input.metadata.name,
              description: input.metadata.description,
              category: input.metadata.category,
              event_type: input.metadata.eventType,
              style_tags: input.metadata.tags,
              author: input.metadata.author,
              version: input.metadata.version || '1.0.0',
              source_url: input.metadata.sourceUrl || null,
              thumbnail_url: input.metadata.thumbnailUrl ?? null,
              compatibility_status: input.report.compatibilityStatus,
              active_document: snapshot,
            })
            .select('id')
            .single();

          if (libRow?.id) {
            await sb.from('template_versions').insert({
              library_template_id: libRow.id,
              version_number: 1,
              version_tag: input.metadata.version || '1.0.0',
              changelog: initialVersion.changelog,
              author: initialVersion.author,
              compatibility_status: input.report.compatibilityStatus,
              validation_report: input.report,
              document: snapshot,
              is_active: true,
            });
            await sb.from('template_import_jobs').insert({
              workspace_id: user.workspaceId,
              owner_id: user.id,
              library_template_id: libRow.id,
              source_id: srcRow?.id ?? null,
              source_file_name: input.report.fileName,
              detected_format: input.report.detectedFormat,
              status: job.status,
              compatibility_status: input.report.compatibilityStatus,
              error_count: job.errorCount,
              warning_count: job.warningCount,
              unsupported_count: job.unsupportedCount,
              validation_report: input.report,
              pipeline_stages: input.report.stages,
            });
          }
        }
      } catch {
        // Local studio state remains authoritative if cloud tables are not migrated yet
      }
    }

    const template = cloneDocumentAsTemplate(snapshot, input.metadata.name, input.metadata.category, {
      id,
      description: input.metadata.description,
      tags: input.metadata.tags,
      author: input.metadata.author,
      version: input.metadata.version || '1.0.0',
      sourceUrl: input.metadata.sourceUrl || undefined,
      importedAt: now,
      thumbnailUrl: input.metadata.thumbnailUrl,
      compatibilityStatus: input.report.compatibilityStatus,
      license: input.metadata.license,
      isImported: true,
      versionHistory: [initialVersion],
      importReport: input.report,
    });

    return { template, job };
  },

  recordFailedImportJob(
    user: AuthUser,
    input: {
      templateName: string;
      report: TemplateImportReport;
      license: TemplateLicenseMetadata;
    }
  ): TemplateImportJobRecord {
    const db = readLocalDb();
    const job: TemplateImportJobRecord = {
      id: generateId('impjob'),
      ownerId: user.id,
      templateName: input.templateName,
      sourceFileName: input.report.fileName,
      detectedFormat: input.report.detectedFormat,
      status: 'failed',
      compatibilityStatus: input.report.compatibilityStatus,
      licenseName: input.license.licenseName,
      commercialUseAllowed: input.license.commercialUseAllowed,
      errorCount: input.report.validationIssues.filter((i) => i.severity === 'error').length,
      warningCount: input.report.validationIssues.filter((i) => i.severity === 'warning').length,
      unsupportedCount: input.report.unsupportedItems.length,
      report: input.report,
      createdAt: new Date().toISOString(),
    };
    db.templateImportJobs = [job, ...(db.templateImportJobs ?? [])].slice(0, 100);
    writeLocalDb(db);
    return job;
  },

  listImportJobs(user: AuthUser | null): TemplateImportJobRecord[] {
    if (!user) return [];
    const db = readLocalDb();
    return (db.templateImportJobs ?? []).filter((j) => j.ownerId === user.id);
  },

  updateCustomTemplate(
    user: AuthUser,
    templateId: string,
    updates: {
      name?: string;
      description?: string;
      category?: TemplateCategory;
      tags?: string[];
      document?: InvitationDocument;
      changelog?: string;
    }
  ): TemplateDefinition | null {
    const db = readLocalDb();
    const idx = db.customTemplates.findIndex(
      (t) => t.id === templateId && t.ownerId === user.id
    );
    if (idx === -1) return null;

    const current = db.customTemplates[idx];
    const nextVersion = bumpPatchVersion(current.version ?? '1.0.0');
    const now = new Date().toISOString();
    const nextDoc = updates.document ? structuredClone(updates.document) : structuredClone(current.document);
    const nextName = updates.name?.trim() || current.name;
    const nextCategory = updates.category ?? current.category;
    const nextDescription = updates.description ?? current.description;
    const nextTags = updates.tags ?? current.tags;

    const versionEntry: TemplateVersionRecord = {
      id: generateId('tver'),
      version: nextVersion,
      changelog: updates.changelog?.trim() || `Updated template to v${nextVersion}.`,
      createdAt: now,
      author: user.fullName,
      document: structuredClone(nextDoc),
      compatibilityStatus: current.compatibilityStatus ?? 'native',
      validationIssueCount: current.importReport?.validationIssues.length ?? 0,
    };

    const existingHistory = current.versionHistory ?? [];
    db.customTemplates[idx] = {
      ...current,
      name: nextName,
      description: nextDescription,
      category: nextCategory,
      tags: nextTags,
      version: nextVersion,
      document: nextDoc,
      versionHistory: [versionEntry, ...existingHistory].slice(0, 30),
    };
    writeLocalDb(db);

    const updated = db.customTemplates[idx];
    return cloneDocumentAsTemplate(updated.document, updated.name, updated.category, {
      id: updated.id,
      description: updated.description,
      tags: updated.tags,
      author: updated.author,
      version: updated.version,
      sourceUrl: updated.sourceUrl,
      importedAt: updated.importedAt,
      thumbnailUrl: updated.thumbnailUrl,
      compatibilityStatus: updated.compatibilityStatus,
      license: updated.license,
      isImported: updated.isImported,
      versionHistory: updated.versionHistory,
      importReport: updated.importReport,
    });
  },

  rollbackCustomTemplateVersion(
    user: AuthUser,
    templateId: string,
    versionId: string
  ): TemplateDefinition | null {
    const db = readLocalDb();
    const idx = db.customTemplates.findIndex(
      (t) => t.id === templateId && t.ownerId === user.id
    );
    if (idx === -1) return null;

    const current = db.customTemplates[idx];
    const history = current.versionHistory ?? [];
    const targetVersion = history.find((v) => v.id === versionId);
    if (!targetVersion) return null;

    const nextVersion = bumpPatchVersion(current.version ?? '1.0.0');
    const now = new Date().toISOString();
    const restoredDoc = structuredClone(targetVersion.document);

    const rollbackEntry: TemplateVersionRecord = {
      id: generateId('tver'),
      version: nextVersion,
      changelog: `Rolled back to v${targetVersion.version}.`,
      createdAt: now,
      author: user.fullName,
      document: structuredClone(restoredDoc),
      compatibilityStatus: targetVersion.compatibilityStatus,
      validationIssueCount: targetVersion.validationIssueCount,
    };

    db.customTemplates[idx] = {
      ...current,
      version: nextVersion,
      document: restoredDoc,
      versionHistory: [rollbackEntry, ...history].slice(0, 30),
    };
    writeLocalDb(db);

    const updated = db.customTemplates[idx];
    return cloneDocumentAsTemplate(updated.document, updated.name, updated.category, {
      id: updated.id,
      description: updated.description,
      tags: updated.tags,
      author: updated.author,
      version: updated.version,
      sourceUrl: updated.sourceUrl,
      importedAt: updated.importedAt,
      thumbnailUrl: updated.thumbnailUrl,
      compatibilityStatus: updated.compatibilityStatus,
      license: updated.license,
      isImported: updated.isImported,
      versionHistory: updated.versionHistory,
      importReport: updated.importReport,
    });
  },

  deleteCustomTemplate(user: AuthUser, templateId: string): boolean {
    const db = readLocalDb();
    const before = db.customTemplates.length;
    db.customTemplates = db.customTemplates.filter(
      (t) => !(t.id === templateId && t.ownerId === user.id)
    );
    if (db.customTemplates.length !== before) {
      writeLocalDb(db);
      return true;
    }
    return false;
  },

  listThemes(user: AuthUser | null): ThemeConfig[] {
    const db = readLocalDb();
    const custom = user
      ? db.customThemes.filter((t) => t.ownerId === user.id).map((t) => t.theme)
      : [];
    return [...custom, ...SYSTEM_THEMES];
  },

  saveCustomTheme(user: AuthUser, theme: ThemeConfig): ThemeConfig {
    const db = readLocalDb();
    const saved = { ...theme, id: generateId('theme') };
    db.customThemes.unshift({ ownerId: user.id, theme: saved });
    writeLocalDb(db);
    return saved;
  },

  // --- MEDIA & FONT UPLOAD ---
  async uploadAsset(
    user: AuthUser,
    file: File,
    kind: 'image' | 'audio' | 'video' | 'font',
    folder = 'All Media'
  ): Promise<MediaAssetRef> {
    const maxBytes =
      kind === 'audio'
        ? 15 * 1024 * 1024
        : kind === 'font'
          ? 15 * 1024 * 1024
          : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(`File exceeds max allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`);
    }

    const sb = getSupabaseClient();
    if (sb) {
      const bucket =
        kind === 'audio' ? 'audio-tracks' : kind === 'font' ? 'custom-fonts' : 'invitation-media';
      const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      // Resolve live workspace UUID so Supabase Storage RLS (is_workspace_member) always passes even after DB reset
      const workspaces = await this.listWorkspaces(user).catch(() => []);
      const activeWsId = this.getActiveWorkspaceId(user);
      const validWs =
        workspaces.find((w) => w.id === activeWsId)?.id ||
        workspaces[0]?.id ||
        user.workspaceId;
      const path = `${validWs}/${safeName}`;
      const { error } = await sb.storage.from(bucket).upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: true,
      });
      if (error) throw new Error(error.message);
      const { data: pub } = sb.storage.from(bucket).getPublicUrl(path);
      return {
        id: generateId('ast'),
        kind,
        name: file.name,
        folder,
        url: pub.publicUrl,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        createdAt: new Date().toISOString(),
      };
    }

    // Local Studio Mode: optimize large raster images (preserving PNG/WebP transparency) to prevent storage bloat
    const url =
      kind === 'image'
        ? await fileToOptimizedDataUrl(file)
        : await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsDataURL(file);
          });

    return {
      id: generateId('ast'),
      kind,
      name: file.name,
      folder,
      url,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      createdAt: new Date().toISOString(),
    };
  },

  // --- CUSTOM & LOCAL FONT CLOUD SYNC ---
  async listCustomFonts(user: AuthUser): Promise<
    Array<{
      id: string;
      familyName: string;
      format: 'woff2' | 'woff' | 'ttf' | 'otf';
      url: string;
      weight: string;
      style: string;
      source: 'upload' | 'local-sync';
    }>
  > {
    const cacheKey = `mendaraa_custom_fonts_${user.id}`;
    const readLocal = () => {
      try {
        const raw = localStorage.getItem(cacheKey);
        return raw ? (JSON.parse(raw) as Array<{
          id: string;
          familyName: string;
          format: 'woff2' | 'woff' | 'ttf' | 'otf';
          url: string;
          weight: string;
          style: string;
          source: 'upload' | 'local-sync';
        }>) : [];
      } catch {
        return [];
      }
    };

    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('custom_fonts')
        .select('id, family_name, format, file_url, font_weight, font_style, source')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map((row) => ({
          id: String(row.id),
          familyName: String(row.family_name),
          format: (['woff2', 'woff', 'ttf', 'otf'].includes(String(row.format))
            ? String(row.format)
            : 'ttf') as 'woff2' | 'woff' | 'ttf' | 'otf',
          url: String(row.file_url),
          weight: String(row.font_weight ?? '400'),
          style: String(row.font_style ?? 'normal'),
          source: (row.source === 'local-sync' ? 'local-sync' : 'upload') as
            | 'upload'
            | 'local-sync',
        }));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(mapped));
        } catch {
          // ignore quota
        }
        return mapped;
      }
    }
    return readLocal();
  },

  async saveCustomFont(
    user: AuthUser,
    font: {
      id?: string;
      familyName: string;
      format: 'woff2' | 'woff' | 'ttf' | 'otf';
      url: string;
      weight?: string;
      style?: string;
      sizeBytes?: number;
      source?: 'upload' | 'local-sync';
    }
  ): Promise<{
    id: string;
    familyName: string;
    format: 'woff2' | 'woff' | 'ttf' | 'otf';
    url: string;
    weight: string;
    style: string;
    source: 'upload' | 'local-sync';
  }> {
    const cacheKey = `mendaraa_custom_fonts_${user.id}`;
    const weight = font.weight ?? '400';
    const style = font.style ?? 'normal';
    const source = font.source ?? 'upload';
    const sb = getSupabaseClient();

    let saved = {
      id: font.id || generateId('fnt'),
      familyName: font.familyName.trim(),
      format: font.format,
      url: font.url,
      weight,
      style,
      source,
    };

    if (sb) {
      const workspaces = await this.listWorkspaces(user).catch(() => []);
      const activeWsId = this.getActiveWorkspaceId(user);
      const validWs =
        workspaces.find((w) => w.id === activeWsId)?.id ||
        workspaces[0]?.id ||
        user.workspaceId;

      const { data, error } = await sb
        .from('custom_fonts')
        .insert({
          workspace_id: validWs,
          owner_id: user.id,
          family_name: saved.familyName,
          font_weight: weight,
          font_style: style,
          format: saved.format,
          file_url: saved.url,
          source,
          size_bytes: font.sizeBytes ?? 0,
        })
        .select('id, family_name, format, file_url, font_weight, font_style, source')
        .maybeSingle();

      if (!error && data) {
        saved = {
          id: String(data.id),
          familyName: String(data.family_name),
          format: saved.format,
          url: String(data.file_url),
          weight: String(data.font_weight ?? weight),
          style: String(data.font_style ?? style),
          source: data.source === 'local-sync' ? 'local-sync' : 'upload',
        };
      }
    }

    try {
      const existing = await this.listCustomFonts(user).catch(() => []);
      const deduped = [
        saved,
        ...existing.filter(
          (f) => f.familyName.toLowerCase() !== saved.familyName.toLowerCase()
        ),
      ];
      localStorage.setItem(cacheKey, JSON.stringify(deduped));
    } catch {
      // ignore
    }

    return saved;
  },

  async deleteCustomFont(user: AuthUser, fontId: string): Promise<void> {
    const cacheKey = `mendaraa_custom_fonts_${user.id}`;
    const sb = getSupabaseClient();
    if (sb) {
      await sb.from('custom_fonts').delete().eq('id', fontId);
    }
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const list = JSON.parse(raw) as Array<{ id: string }>;
        localStorage.setItem(
          cacheKey,
          JSON.stringify(list.filter((f) => f.id !== fontId))
        );
      }
    } catch {
      // ignore
    }
  },

  // --- CUSTOMIZABLE STUDIO WORKSPACE LAYOUTS ---
  async listStudioLayouts(user: AuthUser): Promise<
    Array<{
      id: string;
      name: string;
      config: {
        showTopTools: boolean;
        showLeftPanels: boolean;
        showTimeline: boolean;
        showPreview: boolean;
        timelineDock: 'bottom' | 'left' | 'right';
        previewDock: 'right' | 'left' | 'bottom';
      };
      isActive?: boolean;
      updatedAt?: string;
    }>
  > {
    const cacheKey = `mendaraa_saved_studio_layouts_${user.id}`;
    const readLocal = () => {
      try {
        const raw = localStorage.getItem(cacheKey);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb
        .from('user_studio_layouts')
        .select('id, name, layout_config, is_active, updated_at')
        .eq('owner_id', user.id)
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map((row) => ({
          id: String(row.id),
          name: String(row.name),
          config: row.layout_config as {
            showTopTools: boolean;
            showLeftPanels: boolean;
            showTimeline: boolean;
            showPreview: boolean;
            timelineDock: 'bottom' | 'left' | 'right';
            previewDock: 'right' | 'left' | 'bottom';
          },
          isActive: Boolean(row.is_active),
          updatedAt: String(row.updated_at ?? ''),
        }));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(mapped));
        } catch {
          // ignore
        }
        return mapped;
      }
    }
    return readLocal();
  },

  async saveStudioLayout(
    user: AuthUser,
    name: string,
    config: {
      showTopTools: boolean;
      showLeftPanels: boolean;
      showTimeline: boolean;
      showPreview: boolean;
      timelineDock: 'bottom' | 'left' | 'right';
      previewDock: 'right' | 'left' | 'bottom';
    }
  ): Promise<{
    id: string;
    name: string;
    config: typeof config;
    isActive: boolean;
    updatedAt: string;
  }> {
    const cacheKey = `mendaraa_saved_studio_layouts_${user.id}`;
    const trimmed = name.trim() || 'Custom Layout';
    const now = new Date().toISOString();
    let saved = {
      id: generateId('lay'),
      name: trimmed,
      config,
      isActive: true,
      updatedAt: now,
    };

    const sb = getSupabaseClient();
    if (sb) {
      await sb
        .from('user_studio_layouts')
        .update({ is_active: false })
        .eq('owner_id', user.id);

      const { data: existing } = await sb
        .from('user_studio_layouts')
        .select('id')
        .eq('owner_id', user.id)
        .ilike('name', trimmed)
        .maybeSingle();

      if (existing?.id) {
        const { data } = await sb
          .from('user_studio_layouts')
          .update({
            name: trimmed,
            layout_config: config,
            is_active: true,
            updated_at: now,
          })
          .eq('id', existing.id)
          .select('id, name, layout_config, is_active, updated_at')
          .maybeSingle();
        if (data) {
          saved = {
            id: String(data.id),
            name: String(data.name),
            config,
            isActive: Boolean(data.is_active),
            updatedAt: String(data.updated_at ?? now),
          };
        }
      } else {
        const { data } = await sb
          .from('user_studio_layouts')
          .insert({
            owner_id: user.id,
            name: trimmed,
            layout_config: config,
            is_active: true,
            updated_at: now,
          })
          .select('id, name, layout_config, is_active, updated_at')
          .maybeSingle();
        if (data) {
          saved = {
            id: String(data.id),
            name: String(data.name),
            config,
            isActive: Boolean(data.is_active),
            updatedAt: String(data.updated_at ?? now),
          };
        }
      }
    }

    try {
      const list = await this.listStudioLayouts(user).catch(() => []);
      const next = [
        saved,
        ...list
          .filter((l) => l.name.toLowerCase() !== saved.name.toLowerCase())
          .map((l) => ({ ...l, isActive: false })),
      ];
      localStorage.setItem(cacheKey, JSON.stringify(next));
    } catch {
      // ignore
    }

    return saved;
  },

  async deleteStudioLayout(user: AuthUser, layoutId: string): Promise<void> {
    const cacheKey = `mendaraa_saved_studio_layouts_${user.id}`;
    const sb = getSupabaseClient();
    if (sb) {
      await sb
        .from('user_studio_layouts')
        .delete()
        .eq('id', layoutId)
        .eq('owner_id', user.id);
    }
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const list = JSON.parse(raw) as Array<{ id: string }>;
        localStorage.setItem(
          cacheKey,
          JSON.stringify(list.filter((l) => l.id !== layoutId))
        );
      }
    } catch {
      // ignore
    }
  },

  // --- CLIENT WORKSPACE PORTAL (PIN-based access without Admin login) ---
  async setProjectClientPin(
    user: AuthUser,
    projectId: string,
    pin: string | null
  ): Promise<ProjectRecord> {
    const existing = await this.getProject(user, projectId);
    if (!existing) throw new Error('Workspace tidak ditemukan atau Anda tidak memiliki akses.');

    const nextPublish = { ...existing.document.publish };
    if (!pin || !pin.trim()) {
      nextPublish.clientPortalEnabled = false;
      delete nextPublish.clientPortalPinHash;
      delete nextPublish.clientPortalPinSalt;
    } else {
      const check = validateClientPinFormat(pin);
      if (!check.valid) {
        throw new Error(check.error || 'Format PIN tidak valid.');
      }
      const salt = generateSecureToken(16);
      const pinHash = await hashClientPin(check.normalized, salt);
      nextPublish.clientPortalEnabled = true;
      nextPublish.clientPortalPinHash = pinHash;
      nextPublish.clientPortalPinSalt = salt;
    }

    const updatedDoc: InvitationDocument = {
      ...existing.document,
      publish: nextPublish,
      updatedAt: new Date().toISOString(),
    };

    return this.saveProjectDocument(user, existing.id, updatedDoc);
  },

  async getClientWorkspaceInfo(handle: string): Promise<{
    exists: boolean;
    name: string;
    eventType: EventType;
    status: ProjectStatus;
    slug: string | null;
    pinEnabled: boolean;
  } | null> {
    const cleanHandle = handle.trim();
    if (!cleanHandle) return null;

    if (isSupabaseConfigured()) {
      const res = await fetch(`/api/workspace/${encodeURIComponent(cleanHandle)}/info`, {
        headers: { Accept: 'application/json' },
      });
      if (res.status === 404 || res.status === 400) return null;
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal memuat informasi workspace.', res.status);
      }
      return (await res.json()) as {
        exists: boolean;
        name: string;
        eventType: EventType;
        status: ProjectStatus;
        slug: string | null;
        pinEnabled: boolean;
      };
    }

    const proj = await findLocalProjectByHandle(cleanHandle);
    if (!proj) return null;
    const pinEnabled = Boolean(
      proj.document.publish.clientPortalEnabled &&
        proj.document.publish.clientPortalPinHash &&
        proj.document.publish.clientPortalPinSalt
    );
    return {
      exists: true,
      name: proj.name,
      eventType: proj.eventType,
      status: proj.status,
      slug: proj.slug,
      pinEnabled,
    };
  },

  async unlockClientWorkspace(
    handle: string,
    pin: string
  ): Promise<{
    token: string;
    expiresAt: string;
    project: ProjectRecord;
  }> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(`/api/workspace/${encodeURIComponent(cleanHandle)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
        throw createHttpError(
          err.error || 'PIN tidak sesuai.',
          res.status,
          err.code
        );
      }
      return (await res.json()) as {
        token: string;
        expiresAt: string;
        project: ProjectRecord;
      };
    }

    const check = validateClientPinFormat(pin);
    if (!check.valid) throw createHttpError(check.error || 'Format PIN tidak valid.', 400);
    const proj = await findLocalProjectByHandle(cleanHandle);
    if (!proj) throw createHttpError('Workspace tidak ditemukan.', 404);
    const pub = proj.document.publish;
    if (!pub.clientPortalEnabled || !pub.clientPortalPinHash || !pub.clientPortalPinSalt) {
      throw createHttpError(
        'PIN akses klien belum diaktifkan oleh admin untuk workspace ini.',
        403,
        'PIN_NOT_CONFIGURED'
      );
    }
    const ok = await verifyClientPin(check.normalized, pub.clientPortalPinSalt, pub.clientPortalPinHash);
    if (!ok) {
      throw createHttpError('PIN tidak sesuai. Periksa kembali PIN dari admin.', 401, 'INVALID_PIN');
    }
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    const token = `local:${proj.id}:${pub.clientPortalPinHash.slice(0, 16)}:${Date.now() + 12 * 60 * 60 * 1000}`;
    return {
      token,
      expiresAt,
      project: {
        ...proj,
        ownerId: '',
        workspaceId: '',
        document: stripClientPortalSecrets(proj.document),
      },
    };
  },

  async getClientWorkspaceSummary(
    handle: string,
    token: string
  ): Promise<{
    project: ProjectRecord;
    guests: GuestRecord[];
    rsvps: RsvpRecord[];
    analytics: AnalyticsSummary;
  }> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(`/api/workspace/${encodeURIComponent(cleanHandle)}/summary`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Sesi PIN berakhir atau tidak valid.', res.status);
      }
      return (await res.json()) as {
        project: ProjectRecord;
        guests: GuestRecord[];
        rsvps: RsvpRecord[];
        analytics: AnalyticsSummary;
      };
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const db = readLocalDb();
    const guests = db.guests
      .filter((g) => g.projectId === proj.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const rsvps = db.rsvps.filter((r) => r.projectId === proj.id);
    const events = db.analytics.filter((e) => e.projectId === proj.id);
    const visitEvents = events.filter(
      (e) => e.eventType === 'page_view' || e.eventType === 'guest_view'
    );
    const uniqueHashes = new Set(visitEvents.map((e) => e.visitorHash));
    const devices = { mobile: 0, tablet: 0, desktop: 0 };
    for (const e of visitEvents) {
      if (e.deviceCategory === 'mobile') devices.mobile += 1;
      else if (e.deviceCategory === 'tablet') devices.tablet += 1;
      else if (e.deviceCategory === 'desktop') devices.desktop += 1;
    }
    return {
      project: {
        ...proj,
        ownerId: '',
        workspaceId: '',
        document: stripClientPortalSecrets(proj.document),
      },
      guests,
      rsvps,
      analytics: {
        totalVisits: visitEvents.length,
        uniqueVisits: uniqueHashes.size,
        guestLinkVisits: visitEvents.filter((e) => e.eventType === 'guest_view').length,
        rsvpTotal: rsvps.length,
        attendingCount: rsvps.filter((r) => r.attendance === 'attending').length,
        notAttendingCount: rsvps.filter((r) => r.attendance === 'not_attending').length,
        maybeCount: rsvps.filter((r) => r.attendance === 'maybe').length,
        totalAttendees: rsvps
          .filter((r) => r.attendance === 'attending')
          .reduce((acc, r) => acc + r.guestCount, 0),
        devices,
        recentEvents: events.slice(0, 20).map((e) => ({
          id: e.id,
          eventType: e.eventType,
          deviceCategory: e.deviceCategory,
          createdAt: e.createdAt,
        })),
      },
    };
  },

  async clientAddGuestsBulk(
    handle: string,
    token: string,
    rows: Array<{
      fullName: string;
      displayName?: string;
      email?: string;
      phone?: string;
      groupName?: string;
    }>
  ): Promise<GuestRecord[]> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(`/api/workspace/${encodeURIComponent(cleanHandle)}/guests/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rows }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal menambahkan tamu.', res.status);
      }
      const data = (await res.json()) as { guests: GuestRecord[] };
      return data.guests;
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const now = new Date().toISOString();
    const created: GuestRecord[] = rows.map((r) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : generateId('gst'),
      projectId: proj.id,
      fullName: r.fullName.trim(),
      displayName: (r.displayName || r.fullName).trim(),
      email: (r.email || '').trim(),
      phone: (r.phone || '').trim(),
      groupName: (r.groupName || 'General').trim(),
      invitationStatus: 'pending',
      rsvpStatus: 'pending',
      token: generateSecureToken(24),
      customFields: {},
      createdAt: now,
    }));
    const db = readLocalDb();
    db.guests.unshift(...created);
    writeLocalDb(db);
    return created;
  },

  async clientUpdateGuest(
    handle: string,
    token: string,
    guestId: string,
    patch: Partial<
      Pick<GuestRecord, 'fullName' | 'displayName' | 'email' | 'phone' | 'groupName' | 'invitationStatus'>
    >
  ): Promise<void> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(
        `/api/workspace/${encodeURIComponent(cleanHandle)}/guests/${encodeURIComponent(guestId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal memperbarui data tamu.', res.status);
      }
      return;
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const db = readLocalDb();
    const idx = db.guests.findIndex((g) => g.id === guestId && g.projectId === proj.id);
    if (idx !== -1) {
      db.guests[idx] = { ...db.guests[idx], ...patch };
      writeLocalDb(db);
    }
  },

  async clientDeleteGuest(handle: string, token: string, guestId: string): Promise<void> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(
        `/api/workspace/${encodeURIComponent(cleanHandle)}/guests/${encodeURIComponent(guestId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal menghapus tamu.', res.status);
      }
      return;
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const db = readLocalDb();
    db.guests = db.guests.filter((g) => !(g.id === guestId && g.projectId === proj.id));
    writeLocalDb(db);
  },

  async clientDeleteRsvp(handle: string, token: string, rsvpId: string): Promise<void> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(
        `/api/workspace/${encodeURIComponent(cleanHandle)}/rsvps/${encodeURIComponent(rsvpId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal menghapus RSVP.', res.status);
      }
      return;
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const db = readLocalDb();
    db.rsvps = db.rsvps.filter((r) => !(r.id === rsvpId && r.projectId === proj.id));
    writeLocalDb(db);
  },

  async clientSaveShareTemplate(
    handle: string,
    token: string,
    shareMessageTemplate: string
  ): Promise<void> {
    const cleanHandle = handle.trim();
    if (isSupabaseConfigured()) {
      const res = await fetch(
        `/api/workspace/${encodeURIComponent(cleanHandle)}/share-template`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ shareMessageTemplate }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw createHttpError(err.error || 'Gagal menyimpan template pesan.', res.status);
      }
      return;
    }

    const proj = await assertLocalClientToken(cleanHandle, token);
    const now = new Date().toISOString();
    const updated: ProjectRecord = {
      ...proj,
      document: {
        ...proj.document,
        publish: {
          ...proj.document.publish,
          shareMessageTemplate,
        },
        updatedAt: now,
      },
      updatedAt: now,
    };
    await idbSaveProject(proj.id, updated);
    const db = readLocalDb();
    const idx = db.projects.findIndex((p) => p.id === proj.id);
    if (idx !== -1) {
      db.projects[idx] = updated;
      writeLocalDb(db);
    }
  },
};

function createHttpError(message: string, status: number, code?: string): Error & { status: number; code?: string } {
  const err = new Error(message) as Error & { status: number; code?: string };
  err.status = status;
  if (code) err.code = code;
  return err;
}

async function findLocalProjectByHandle(handle: string): Promise<ProjectRecord | null> {
  const cleanKey = handle.trim().toLowerCase();
  const db = readLocalDb();
  const allIdb = await idbListProjects<ProjectRecord>();
  const combined = new Map<string, ProjectRecord>();
  for (const p of db.projects) combined.set(p.id, p);
  for (const p of allIdb) {
    const cur = combined.get(p.id);
    if (!cur || (p.updatedAt >= cur.updatedAt && p.versionNumber >= cur.versionNumber)) {
      combined.set(p.id, p);
    }
  }
  const all = Array.from(combined.values());
  const found =
    all.find((p) => p.id === handle) ??
    all.find((p) => p.slug && p.slug.toLowerCase() === cleanKey) ??
    all.find((p) => getProjectHandle(p).toLowerCase() === cleanKey) ??
    all.find((p) => coupleSlugify(p.name) === cleanKey) ??
    null;
  return found ? { ...found, document: migrateDocument(found.document) } : null;
}

async function assertLocalClientToken(handle: string, token: string): Promise<ProjectRecord> {
  const proj = await findLocalProjectByHandle(handle);
  if (!proj) throw createHttpError('Workspace tidak ditemukan.', 404);
  const parts = token.split(':');
  if (parts.length !== 4 || parts[0] !== 'local') {
    throw createHttpError('Sesi PIN tidak valid.', 401);
  }
  const [, pid, pfx, expStr] = parts;
  const exp = Number(expStr);
  const pub = proj.document.publish;
  if (
    pid !== proj.id ||
    !Number.isFinite(exp) ||
    Date.now() > exp ||
    !pub.clientPortalEnabled ||
    !pub.clientPortalPinHash ||
    pub.clientPortalPinHash.slice(0, 16) !== pfx
  ) {
    throw createHttpError('Sesi PIN berakhir atau tidak valid.', 401);
  }
  return proj;
}

function bumpPatchVersion(version: string): string {
  const parts = version.split('.').map((n) => parseInt(n, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return '1.0.1';
}

function detectDeviceCategory(): 'mobile' | 'tablet' | 'desktop' | 'unknown' {
  if (typeof window === 'undefined') return 'unknown';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}
