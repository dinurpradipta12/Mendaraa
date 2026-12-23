import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { z } from 'zod';
import { escapeHtmlAttr } from '../core/utils/sanitize';
import { guestSlugify } from '../core/utils/tokens';

export interface WorkerEnv {
  ASSETS?: Fetcher;
  APP_NAME?: string;
  APP_BASE_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  UNSPLASH_ACCESS_KEY?: string;
  PEXELS_API_KEY?: string;
}

const ALLOWED_UPLOAD_RULES: Record<string, { maxBytes: number; mimes: Set<string> }> = {
  image: {
    maxBytes: 10 * 1024 * 1024,
    mimes: new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']),
  },
  audio: {
    maxBytes: 15 * 1024 * 1024,
    mimes: new Set(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']),
  },
  font: {
    maxBytes: 5 * 1024 * 1024,
    mimes: new Set(['font/woff2', 'font/woff', 'font/ttf', 'font/otf', 'application/octet-stream']),
  },
  video: {
    maxBytes: 25 * 1024 * 1024,
    mimes: new Set(['video/mp4', 'video/webm']),
  },
};

const RsvpSubmitSchema = z.object({
  slug: z.string().min(1).max(80).optional(),
  token: z.string().min(8).max(128).optional(),
  respondentName: z.string().trim().min(1).max(120),
  attendance: z.enum(['attending', 'not_attending', 'maybe']),
  guestCount: z.number().int().min(0).max(20).default(1),
  message: z.string().trim().max(1000).optional().default(''),
  customAnswers: z.record(z.string(), z.string().max(300)).optional().default({}),
});

const AnalyticsEventSchema = z.object({
  slug: z.string().min(1).max(80).optional(),
  token: z.string().min(8).max(128).optional(),
  eventType: z.enum(['page_view', 'guest_view', 'rsvp_submit', 'share_click']),
  deviceCategory: z.enum(['mobile', 'tablet', 'desktop', 'unknown']).default('unknown'),
});

const UploadValidationSchema = z.object({
  kind: z.enum(['image', 'audio', 'font', 'video']),
  filename: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});

// Per-isolate sliding window rate limiter for public write endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 24);
}

async function supabaseRestFetch<T>(
  env: WorkerEnv,
  path: string,
  init: RequestInit = {},
  useServiceRole = false
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const baseUrl = env.SUPABASE_URL?.replace(/\/$/, '');
  const apiKey = useServiceRole ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY;
  if (!baseUrl || !apiKey) {
    return { ok: false, status: 503, data: null };
  }

  const headers = new Headers(init.headers);
  headers.set('apikey', apiKey);
  if (!headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${apiKey}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return { ok: false, status: res.status, data: null };
  }
  const text = await res.text();
  return { ok: true, status: res.status, data: text ? (JSON.parse(text) as T) : null };
}

async function verifyBearerToken(env: WorkerEnv, authHeader?: string): Promise<{ id: string; email?: string } | null> {
  if (!authHeader?.startsWith('Bearer ') || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const res = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  return user.id ? { id: user.id, email: user.email } : null;
}

function redactPathForLog(pathname: string): string {
  return pathname
    .replace(/^\/g\/[^/]+/, '/g/[redacted]')
    .replace(/^\/api\/public\/guest\/[^/]+/, '/api/public/guest/[redacted]');
}

export function createWorkerApp() {
  const app = new Hono<{ Bindings: WorkerEnv }>();

  // Correlation ID, structured logging (PII-redacted), and security headers
  app.use('*', async (c, next) => {
    const requestId = c.req.header('X-Request-Id') || crypto.randomUUID();
    const start = Date.now();
    await next();
    c.header('X-Request-Id', requestId);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('X-Frame-Options', 'SAMEORIGIN');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const pathname = new URL(c.req.url).pathname;
    if (pathname.startsWith('/api/')) {
      console.log(
        JSON.stringify({
          level: c.res.status >= 500 ? 'error' : 'info',
          requestId,
          method: c.req.method,
          path: redactPathForLog(pathname),
          status: c.res.status,
          durationMs: Date.now() - start,
        })
      );
    }
  });

  app.onError((err, c) => {
    const requestId = c.req.header('X-Request-Id') || crypto.randomUUID();
    console.error(
      JSON.stringify({
        level: 'error',
        requestId,
        message: err.message,
      })
    );
    return c.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Internal server error', requestId } },
      500
    );
  });

  app.use(
    '/api/*',
    cors({
      origin: (origin) => origin || '*',
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    })
  );

  // Public runtime client config (ONLY public Supabase URL & anon key — NEVER service role key)
  app.get('/api/config', (c) => {
    const supabaseUrl = c.env?.SUPABASE_URL?.trim() || '';
    const supabaseAnonKey = c.env?.SUPABASE_ANON_KEY?.trim() || '';
    c.header('Cache-Control', 'public, max-age=300');
    return c.json({
      supabaseUrl:
        supabaseUrl && !supabaseUrl.includes('your-project.supabase.co') ? supabaseUrl : null,
      supabaseAnonKey:
        supabaseAnonKey && !supabaseAnonKey.includes('your-supabase-anon-key')
          ? supabaseAnonKey
          : null,
    });
  });

  // Liveness check (process/isolate alive)
  app.get('/api/health', (c) => {
    return c.json({
      status: 'ok',
      service: c.env?.APP_NAME ?? 'Mendaraa Invitation',
      runtime: 'cloudflare-workers',
      supabaseConfigured: Boolean(c.env?.SUPABASE_URL && c.env?.SUPABASE_ANON_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness check (verifies upstream Supabase reachability when configured)
  app.get('/api/ready', async (c) => {
    const configured = Boolean(c.env?.SUPABASE_URL && c.env?.SUPABASE_ANON_KEY);
    if (!configured) {
      return c.json({
        status: 'ready',
        mode: 'local-studio-fallback',
        supabase: 'not_configured',
        timestamp: new Date().toISOString(),
      });
    }
    try {
      const res = await fetch(`${c.env.SUPABASE_URL!.replace(/\/$/, '')}/rest/v1/`, {
        headers: {
          apikey: c.env.SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${c.env.SUPABASE_ANON_KEY!}`,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) {
        return c.json({ status: 'degraded', supabase: `http_${res.status}` }, 503);
      }
      return c.json({
        status: 'ready',
        mode: 'cloud',
        supabase: 'ok',
        timestamp: new Date().toISOString(),
      });
    } catch {
      return c.json({ status: 'degraded', supabase: 'unreachable' }, 503);
    }
  });

  // Upload validation endpoint (requires authenticated Supabase session when configured)
  app.post('/api/uploads/validate', async (c) => {
    if (c.env?.SUPABASE_URL && c.env?.SUPABASE_ANON_KEY) {
      const user = await verifyBearerToken(c.env, c.req.header('Authorization'));
      if (!user) {
        return c.json({ error: 'Unauthorized' }, 401);
      }
    }

    const body = await c.req.json().catch(() => null);
    const parsed = UploadValidationSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid upload metadata', issues: parsed.error.issues }, 400);
    }

    const { kind, mimeType, sizeBytes } = parsed.data;
    const rule = ALLOWED_UPLOAD_RULES[kind];
    if (!rule.mimes.has(mimeType)) {
      return c.json({ error: `Unsupported MIME type "${mimeType}" for ${kind}` }, 415);
    }
    if (sizeBytes > rule.maxBytes) {
      return c.json(
        { error: `File exceeds maximum size of ${Math.round(rule.maxBytes / (1024 * 1024))} MB` },
        413
      );
    }

    return c.json({ valid: true, kind, maxBytes: rule.maxBytes });
  });

  // Public invitation lookup by slug (never exposes draft or private guest data)
  app.get('/api/public/slug/:slug', async (c) => {
    const slug = c.req.param('slug').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(slug)) {
      return c.json({ error: 'Invalid invitation slug' }, 400);
    }

    const query = `/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&status=eq.published&deleted_at=is.null&select=id,name,slug,event_type,published_at,publication_versions!projects_published_version_fk(snapshot_json,seo_json)`;
    const res = await supabaseRestFetch<
      Array<{
        id: string;
        name: string;
        slug: string;
        event_type: string;
        published_at: string | null;
        publication_versions: { snapshot_json: unknown; seo_json: Record<string, unknown> } | null;
      }>
    >(c.env, query, {}, true);

    if (!res.ok) {
      return c.json({ error: 'Public invitation storage not configured or unreachable' }, res.status === 503 ? 503 : 502);
    }

    const project = res.data?.[0];
    if (!project || !project.publication_versions) {
      return c.json({ error: 'Invitation not found' }, 404);
    }

    return c.json({
      slug: project.slug,
      eventType: project.event_type,
      publishedAt: project.published_at,
      document: project.publication_versions.snapshot_json,
      seo: project.publication_versions.seo_json,
      guest: null,
    });
  });

  // Clean human-readable personalized guest link lookup: /api/public/slug/:slug/guest/:guestSlug
  // STRICT SECURITY: Never returns guest.id, email, phone, or internal workspace/owner metadata
  app.get('/api/public/slug/:slug/guest/:guestSlug', async (c) => {
    const slug = c.req.param('slug').trim().toLowerCase();
    const rawGuestSlug = c.req.param('guestSlug').trim();
    const cleanGuestSlug = guestSlugify(rawGuestSlug);
    if (!/^[a-z0-9-]{2,64}$/.test(slug) || !cleanGuestSlug) {
      return c.json({ error: 'Invalid invitation or guest slug' }, 400);
    }

    const projQuery = `/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&status=eq.published&deleted_at=is.null&select=id,name,slug,event_type,published_at,publication_versions!projects_published_version_fk(snapshot_json,seo_json)`;
    const projRes = await supabaseRestFetch<
      Array<{
        id: string;
        name: string;
        slug: string;
        event_type: string;
        published_at: string | null;
        publication_versions: { snapshot_json: unknown; seo_json: Record<string, unknown> } | null;
      }>
    >(c.env, projQuery, {}, true);

    if (!projRes.ok) {
      return c.json(
        { error: 'Public invitation storage not configured or unreachable' },
        projRes.status === 503 ? 503 : 502
      );
    }

    const project = projRes.data?.[0];
    if (!project || !project.publication_versions) {
      return c.json({ error: 'Invitation not found' }, 404);
    }

    const guestsQuery = `/rest/v1/guests?project_id=eq.${encodeURIComponent(project.id)}&deleted_at=is.null&select=full_name,display_name,group_name,rsvp_status`;
    const guestsRes = await supabaseRestFetch<
      Array<{
        full_name: string;
        display_name: string | null;
        group_name: string | null;
        rsvp_status: string;
      }>
    >(c.env, guestsQuery, {}, true);

    const matched = (guestsRes.data ?? []).find(
      (g) =>
        guestSlugify(g.display_name || '') === cleanGuestSlug ||
        guestSlugify(g.full_name || '') === cleanGuestSlug
    );

    return c.json({
      slug: project.slug,
      eventType: project.event_type,
      publishedAt: project.published_at,
      document: project.publication_versions.snapshot_json,
      seo: project.publication_versions.seo_json,
      guest: matched
        ? {
            displayName: matched.display_name || matched.full_name,
            groupName: matched.group_name ?? 'Guest',
            rsvpStatus: matched.rsvp_status,
          }
        : {
            displayName: rawGuestSlug.replace(/[-_]+/g, ' '),
            groupName: 'Guest',
            rsvpStatus: 'pending',
          },
    });
  });

  // Public personalized invitation lookup by unpredictable guest token
  // STRICT SECURITY: Never returns guest.id, email, phone, or internal workspace/owner metadata
  app.get('/api/public/guest/:token', async (c) => {
    const token = c.req.param('token').trim();
    if (!/^[A-Za-z0-9_-]{12,128}$/.test(token)) {
      return c.json({ error: 'Invalid invitation token' }, 400);
    }

    const query = `/rest/v1/invitation_tokens?token=eq.${encodeURIComponent(token)}&revoked_at=is.null&select=id,open_count,guests(display_name,group_name,rsvp_status),projects(slug,status,event_type,published_at,publication_versions!projects_published_version_fk(snapshot_json,seo_json))`;
    const res = await supabaseRestFetch<
      Array<{
        id: string;
        open_count: number;
        guests: { display_name: string; group_name: string | null; rsvp_status: string } | null;
        projects: {
          slug: string;
          status: string;
          event_type: string;
          published_at: string | null;
          publication_versions: { snapshot_json: unknown; seo_json: Record<string, unknown> } | null;
        } | null;
      }>
    >(c.env, query, {}, true);

    if (!res.ok) {
      return c.json({ error: 'Public guest service unavailable' }, res.status === 503 ? 503 : 502);
    }

    const record = res.data?.[0];
    if (!record || !record.projects || record.projects.status !== 'published' || !record.projects.publication_versions) {
      return c.json({ error: 'Invitation link not found or unpublished' }, 404);
    }

    return c.json({
      slug: record.projects.slug,
      eventType: record.projects.event_type,
      publishedAt: record.projects.published_at,
      document: record.projects.publication_versions.snapshot_json,
      seo: record.projects.publication_versions.seo_json,
      guest: record.guests
        ? {
            displayName: record.guests.display_name,
            groupName: record.guests.group_name ?? 'Guest',
            rsvpStatus: record.guests.rsvp_status,
          }
        : null,
    });
  });

  // Public RSVP submission
  app.post('/api/public/rsvp', async (c) => {
    const ip = c.req.header('CF-Connecting-IP') ?? 'local';
    if (!checkRateLimit(`rsvp:${ip}`, 20, 60_000)) {
      return c.json({ error: 'Too many RSVP submissions. Please wait a moment.' }, 429);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = RsvpSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid RSVP payload', issues: parsed.error.issues }, 400);
    }

    const payload = parsed.data;
    if (!payload.slug && !payload.token) {
      return c.json({ error: 'Either slug or guest token is required' }, 400);
    }

    let insertedId: string | undefined;
    // If Supabase service role is configured, persist directly to rsvp_responses
    if (c.env?.SUPABASE_URL && c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      let projectId: string | null = null;
      let guestId: string | null = null;
      let tokenId: string | null = null;

      if (payload.token) {
        const tokRes = await supabaseRestFetch<Array<{ id: string; project_id: string; guest_id: string }>>(
          c.env,
          `/rest/v1/invitation_tokens?token=eq.${encodeURIComponent(payload.token)}&revoked_at=is.null&select=id,project_id,guest_id`,
          {},
          true
        );
        const match = tokRes.data?.[0];
        if (!match) {
          return c.json({ error: 'Invalid or revoked invitation token' }, 404);
        }
        tokenId = match.id;
        projectId = match.project_id;
        guestId = match.guest_id;
      } else if (payload.slug) {
        const projRes = await supabaseRestFetch<Array<{ id: string }>>(
          c.env,
          `/rest/v1/projects?slug=eq.${encodeURIComponent(payload.slug)}&status=eq.published&deleted_at=is.null&select=id`,
          {},
          true
        );
        projectId = projRes.data?.[0]?.id ?? null;
      }

      if (!projectId) {
        return c.json({ error: 'Published invitation not found' }, 404);
      }

      const insertRes = await supabaseRestFetch<Array<{ id: string }>>(
        c.env,
        '/rest/v1/rsvp_responses',
        {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            project_id: projectId,
            guest_id: guestId,
            token_id: tokenId,
            respondent_name: payload.respondentName,
            attendance: payload.attendance,
            guest_count: payload.guestCount,
            message: payload.message,
            custom_answers: payload.customAnswers,
          }),
        },
        true
      );

      if (!insertRes.ok) {
        return c.json({ error: 'Failed to save RSVP response' }, 502);
      }
      insertedId = insertRes.data?.[0]?.id;

      if (guestId) {
        await supabaseRestFetch(
          c.env,
          `/rest/v1/guests?id=eq.${encodeURIComponent(guestId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ rsvp_status: payload.attendance }),
          },
          true
        );
      }
    }

    return c.json({
      ok: true,
      id: insertedId,
      attendance: payload.attendance,
      guestCount: payload.guestCount,
      submittedAt: new Date().toISOString(),
    });
  });

  // Public non-PII wishes/comments feed for a published invitation
  app.get('/api/public/rsvps/:slug', async (c) => {
    const slug = c.req.param('slug').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(slug)) {
      return c.json({ error: 'Invalid invitation slug' }, 400);
    }

    if (!c.env?.SUPABASE_URL || !c.env?.SUPABASE_SERVICE_ROLE_KEY) {
      return c.json({ wishes: [] });
    }

    const projRes = await supabaseRestFetch<Array<{ id: string }>>(
      c.env,
      `/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&status=eq.published&deleted_at=is.null&select=id`,
      {},
      true
    );
    const projectId = projRes.data?.[0]?.id;
    if (!projectId) {
      return c.json({ wishes: [] });
    }

    const rsvpRes = await supabaseRestFetch<
      Array<{
        id: string;
        respondent_name: string;
        attendance: 'attending' | 'not_attending' | 'maybe';
        message: string | null;
        submitted_at: string;
      }>
    >(
      c.env,
      `/rest/v1/rsvp_responses?project_id=eq.${encodeURIComponent(projectId)}&select=id,respondent_name,attendance,message,submitted_at&order=submitted_at.desc&limit=100`,
      {},
      true
    );

    const wishes = (rsvpRes.data ?? []).map((row) => ({
      id: row.id,
      respondentName: row.respondent_name,
      attendance: row.attendance,
      message: row.message ?? '',
      submittedAt: row.submitted_at,
    }));

    return c.json({ wishes });
  });

  // Public privacy-minimal analytics event ingestion
  app.post('/api/public/analytics', async (c) => {
    const ip = c.req.header('CF-Connecting-IP') ?? 'local';
    if (!checkRateLimit(`analytics:${ip}`, 60, 60_000)) {
      return c.json({ ok: true, throttled: true }, 202);
    }

    const body = await c.req.json().catch(() => null);
    const parsed = AnalyticsEventSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid analytics payload' }, 400);
    }

    const ua = c.req.header('User-Agent') ?? '';
    const visitorHash = await sha256Hex(`${ip}:${ua.slice(0, 64)}`);

    if (c.env?.SUPABASE_URL && c.env?.SUPABASE_SERVICE_ROLE_KEY && parsed.data.slug) {
      const projRes = await supabaseRestFetch<Array<{ id: string }>>(
        c.env,
        `/rest/v1/projects?slug=eq.${encodeURIComponent(parsed.data.slug)}&status=eq.published&select=id`,
        {},
        true
      );
      const projectId = projRes.data?.[0]?.id;
      if (projectId) {
        await supabaseRestFetch(
          c.env,
          '/rest/v1/analytics_events',
          {
            method: 'POST',
            body: JSON.stringify({
              project_id: projectId,
              event_type: parsed.data.eventType,
              device_category: parsed.data.deviceCategory,
              visitor_hash: visitorHash,
            }),
          },
          true
        );
      }
    }

    return c.json({ ok: true, visitorHash });
  });

  // Design Asset Hub: Server-side Stock Photo Search Proxy (Unsplash / Pexels)
  app.get('/api/assets/stock', async (c) => {
    const ip = c.req.header('cf-connecting-ip') ?? 'local';
    if (!checkRateLimit(`stock:${ip}`, 40, 60_000)) {
      return c.json({ error: 'Rate limit exceeded. Please try again shortly.' }, 429);
    }

    const q = (c.req.query('q') ?? '').trim().slice(0, 80);
    if (!q) {
      return c.json({ source: 'curated', items: [] });
    }

    // 1. Unsplash API (when UNSPLASH_ACCESS_KEY secret is configured)
    if (c.env?.UNSPLASH_ACCESS_KEY) {
      try {
        const res = await fetch(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=18&orientation=portrait`,
          {
            headers: { Authorization: `Client-ID ${c.env.UNSPLASH_ACCESS_KEY}` },
            signal: AbortSignal.timeout(6000),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{
              id: string;
              alt_description?: string | null;
              width?: number;
              height?: number;
              urls?: { regular?: string; small?: string };
              user?: { name?: string; links?: { html?: string } };
            }>;
          };
          const items = (data.results ?? [])
            .filter((r) => r.urls?.regular && r.urls?.small)
            .map((r) => ({
              id: `unsplash-${r.id}`,
              title: r.alt_description || q,
              url: r.urls!.regular!,
              thumbUrl: r.urls!.small!,
              author: r.user?.name || 'Unsplash Photographer',
              authorUrl: r.user?.links?.html || 'https://unsplash.com',
              license: 'Unsplash License (Free Commercial)',
              category: 'decor',
              tags: [q.toLowerCase()],
              width: r.width ?? 1080,
              height: r.height ?? 1350,
            }));
          return c.json(
            { source: 'unsplash', items },
            200,
            { 'Cache-Control': 'public, max-age=300' }
          );
        }
      } catch {
        // Fall through to Pexels or curated response
      }
    }

    // 2. Pexels API (when PEXELS_API_KEY secret is configured)
    if (c.env?.PEXELS_API_KEY) {
      try {
        const res = await fetch(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=18`,
          {
            headers: { Authorization: c.env.PEXELS_API_KEY },
            signal: AbortSignal.timeout(6000),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            photos?: Array<{
              id: number;
              alt?: string;
              width?: number;
              height?: number;
              photographer?: string;
              photographer_url?: string;
              src?: { large?: string; medium?: string };
            }>;
          };
          const items = (data.photos ?? [])
            .filter((p) => p.src?.large && p.src?.medium)
            .map((p) => ({
              id: `pexels-${p.id}`,
              title: p.alt || q,
              url: p.src!.large!,
              thumbUrl: p.src!.medium!,
              author: p.photographer || 'Pexels Photographer',
              authorUrl: p.photographer_url || 'https://www.pexels.com',
              license: 'Pexels License (Free Commercial)',
              category: 'decor',
              tags: [q.toLowerCase()],
              width: p.width ?? 1080,
              height: p.height ?? 1350,
            }));
          return c.json(
            { source: 'pexels', items },
            200,
            { 'Cache-Control': 'public, max-age=300' }
          );
        }
      } catch {
        // Fall through to curated response
      }
    }

    return c.json({ source: 'curated', items: [] }, 200);
  });

  // Dynamic Open Graph & SEO injection for public invitation URLs (/i/:slug & /g/:token)
  app.get('/i/:slug', async (c) => {
    if (!c.env?.ASSETS) {
      return c.text('Static assets binding not configured in this environment.', 404);
    }
    const slug = c.req.param('slug');
    const assetRes = await c.env.ASSETS.fetch(new Request(new URL('/', c.req.url)));
    let html = await assetRes.text();

    let title = `${slug.replace(/-/g, ' ')} — Mendaraa Invitation`;
    let description = 'You are warmly invited. Open to view event details and RSVP.';
    let ogImage = '';

    if (c.env.SUPABASE_URL && c.env.SUPABASE_SERVICE_ROLE_KEY) {
      const res = await supabaseRestFetch<
        Array<{
          name: string;
          publication_versions: { seo_json: { seoTitle?: string; seoDescription?: string; ogImageUrl?: string } } | null;
        }>
      >(
        c.env,
        `/rest/v1/projects?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=name,publication_versions!projects_published_version_fk(seo_json)`,
        {},
        true
      );
      const seo = res.data?.[0]?.publication_versions?.seo_json;
      if (seo?.seoTitle) title = seo.seoTitle;
      if (seo?.seoDescription) description = seo.seoDescription;
      if (seo?.ogImageUrl) ogImage = seo.ogImageUrl;
    }

    const safeTitle = escapeHtmlAttr(title);
    const safeDesc = escapeHtmlAttr(description);
    const ogTags = [
      `<title>${safeTitle}</title>`,
      `<meta name="description" content="${safeDesc}" />`,
      `<meta property="og:title" content="${safeTitle}" />`,
      `<meta property="og:description" content="${safeDesc}" />`,
      ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />` : '',
    ]
      .filter(Boolean)
      .join('\n');

    html = html.replace(/<title>.*?<\/title>/i, ogTags);
    return c.html(html, 200, {
      'Cache-Control': 'public, max-age=60, s-maxage=300',
    });
  });

  app.get('/g/:token', async (c) => {
    if (!c.env?.ASSETS) {
      return c.text('Static assets binding not configured in this environment.', 404);
    }
    const assetRes = await c.env.ASSETS.fetch(new Request(new URL('/', c.req.url)));
    return new Response(assetRes.body, {
      status: assetRes.status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    });
  });

  // Fallback to static SPA assets
  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.json({ error: 'Not Found' }, 404);
  });

  return app;
}

const app = createWorkerApp();

export default app;
