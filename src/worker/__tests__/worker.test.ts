import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWorkerApp, type WorkerEnv } from '../index';
import { hashClientPin } from '../../core/utils/clientPortalAuth';

describe('Cloudflare Worker Hono API', () => {
  const app = createWorkerApp();

  it('returns health check, readiness check, correlation ID, and security headers', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    const json = (await res.json()) as { status: string; runtime: string };
    expect(json.status).toBe('ok');
    expect(json.runtime).toBe('cloudflare-workers');

    const readyRes = await app.request('/api/ready');
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as { status: string };
    expect(readyJson.status).toBe('ready');
  });

  it('validates upload MIME types and file size limits', async () => {
    const okRes = await app.request('/api/uploads/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'image',
        filename: 'photo.webp',
        mimeType: 'image/webp',
        sizeBytes: 250_000,
      }),
    });
    expect(okRes.status).toBe(200);

    const badMime = await app.request('/api/uploads/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'image',
        filename: 'evil.html',
        mimeType: 'text/html',
        sizeBytes: 1000,
      }),
    });
    expect(badMime.status).toBe(415);

    const tooLarge = await app.request('/api/uploads/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'font',
        filename: 'huge.woff2',
        mimeType: 'font/woff2',
        sizeBytes: 20 * 1024 * 1024,
      }),
    });
    expect(tooLarge.status).toBe(413);
  });

  it('validates public RSVP payloads and rejects malformed slugs/tokens', async () => {
    const badSlug = await app.request('/api/public/slug/INVALID%20SLUG!');
    expect(badSlug.status).toBe(400);

    const badToken = await app.request('/api/public/guest/short');
    expect(badToken.status).toBe(400);

    const rsvpOk = await app.request('/api/public/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'alya-rafi',
        respondentName: 'Budi Santoso',
        attendance: 'attending',
        guestCount: 2,
        message: 'Congratulations!',
      }),
    });
    expect(rsvpOk.status).toBe(200);
    const body = (await rsvpOk.json()) as { ok: boolean; guestCount: number };
    expect(body.ok).toBe(true);
    expect(body.guestCount).toBe(2);
  });

  describe('Client Workspace Portal API (/api/workspace/:handle/*)', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('rejects malformed handles, unconfigured Supabase, and missing Bearer tokens', async () => {
      const badHandle = await app.request('/api/workspace/bad%20handle!/info');
      expect(badHandle.status).toBe(400);

      const unconfigured = await app.request('/api/workspace/weddingfajardanadzro/info');
      expect(unconfigured.status).toBe(503);

      const noAuth = await app.request('/api/workspace/weddingfajardanadzro/summary');
      expect(noAuth.status).toBe(503);
    });

    it('supports info -> unlock -> summary -> invalidation on PIN change -> secret stripping', async () => {
      const salt = 'test-salt-1234';
      let currentPinHash = await hashClientPin('482910', salt);
      const projectId = '11111111-1111-4111-8111-111111111111';
      const env: WorkerEnv = {
        SUPABASE_URL: 'https://mock.supabase.co',
        SUPABASE_ANON_KEY: 'mock-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'mock-service-role-secret',
      };

      const makeProjectRow = () => ({
        id: projectId,
        workspace_id: 'ws-secret-id',
        owner_id: 'owner-secret-id',
        name: 'Fajar & Adzro',
        event_type: 'wedding',
        status: 'published',
        slug: 'weddingfajardanadzro',
        thumbnail_url: null,
        version_number: 3,
        document_json: {
          schemaVersion: 1,
          projectId,
          name: 'Fajar & Adzro',
          eventType: 'wedding',
          theme: {
            id: 't1',
            name: 'Default',
            primaryColor: '#ec6428',
            secondaryColor: '#f3d9cc',
            backgroundColor: '#f7f5f2',
            surfaceColor: '#ffffff',
            textColor: '#1b1b1d',
            mutedTextColor: '#6f6f76',
            headingFont: 'Playfair Display',
            bodyFont: 'Plus Jakarta Sans',
            borderRadius: 12,
            spacingScale: 1,
          },
          audio: { enabled: false },
          customFonts: [],
          mediaAssets: [],
          pages: [],
          publish: {
            slug: 'weddingfajardanadzro',
            seoTitle: 'Fajar & Adzro',
            seoDescription: 'Undangan pernikahan',
            ogImageUrl: '',
            shareMessageTemplate: 'Halo {{guest.name}}',
            clientPortalEnabled: true,
            clientPortalPinHash: currentPinHash,
            clientPortalPinSalt: salt,
          },
          updatedAt: '2026-12-28T00:00:00.000Z',
        },
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-28T00:00:00.000Z',
        published_at: '2026-12-15T00:00:00.000Z',
      });

      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/rest/v1/projects?slug=eq.weddingfajardanadzro&status=eq.published')) {
          const row = makeProjectRow();
          return new Response(
            JSON.stringify([
              {
                id: row.id,
                name: row.name,
                slug: row.slug,
                event_type: row.event_type,
                published_at: row.published_at,
                publication_versions: {
                  snapshot_json: row.document_json,
                  seo_json: { seoTitle: row.name },
                },
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/projects?slug=eq.weddingfajardanadzro')) {
          return new Response(JSON.stringify([makeProjectRow()]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/rest/v1/guests?')) {
          return new Response(
            JSON.stringify([
              {
                id: '22222222-2222-4222-8222-222222222222',
                project_id: projectId,
                full_name: 'Dinur Amalia',
                display_name: 'Dinur Amalia',
                email: 'dinur@example.com',
                phone: '0812345',
                group_name: 'Family',
                invitation_status: 'sent',
                rsvp_status: 'attending',
                custom_fields: {},
                created_at: '2026-12-20T00:00:00.000Z',
                invitation_tokens: [{ token: 'tok_abc123' }],
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/rsvp_responses?')) {
          return new Response(
            JSON.stringify([
              {
                id: '33333333-3333-4333-8333-333333333333',
                project_id: projectId,
                guest_id: '22222222-2222-4222-8222-222222222222',
                respondent_name: 'Dinur Amalia',
                attendance: 'attending',
                guest_count: 2,
                message: 'Selamat!',
                custom_answers: {},
                submitted_at: '2026-12-21T00:00:00.000Z',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('/rest/v1/analytics_events?')) {
          return new Response(
            JSON.stringify([
              {
                id: 'evt1',
                event_type: 'guest_view',
                device_category: 'mobile',
                visitor_hash: 'vh1',
                created_at: '2026-12-21T00:00:00.000Z',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
      });

      // 1. /info returns safe metadata only
      const infoRes = await app.request('/api/workspace/weddingfajardanadzro/info', {}, env);
      expect(infoRes.status).toBe(200);
      const info = (await infoRes.json()) as Record<string, unknown>;
      expect(info.pinEnabled).toBe(true);
      expect(info.name).toBe('Fajar & Adzro');
      expect(info.clientPortalPinHash).toBeUndefined();
      expect(info.owner_id).toBeUndefined();

      // 2. Public slug endpoint strips PIN secrets
      const pubRes = await app.request('/api/public/slug/weddingfajardanadzro', {}, env);
      expect(pubRes.status).toBe(200);
      const pubJson = (await pubRes.json()) as { document: { publish: Record<string, unknown> } };
      expect(pubJson.document.publish.clientPortalPinHash).toBeUndefined();
      expect(pubJson.document.publish.clientPortalPinSalt).toBeUndefined();
      expect(pubJson.document.publish.clientPortalEnabled).toBeUndefined();

      // 3. Missing auth on summary returns 401
      const noTokenRes = await app.request('/api/workspace/weddingfajardanadzro/summary', {}, env);
      expect(noTokenRes.status).toBe(401);

      // 4. Wrong PIN returns 401
      const wrongPinRes = await app.request(
        '/api/workspace/weddingfajardanadzro/unlock',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
          body: JSON.stringify({ pin: '999999' }),
        },
        env
      );
      expect(wrongPinRes.status).toBe(401);

      // 5. Right PIN returns 200 + signed session token (without leaking secrets)
      const okPinRes = await app.request(
        '/api/workspace/weddingfajardanadzro/unlock',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
          body: JSON.stringify({ pin: '482910' }),
        },
        env
      );
      expect(okPinRes.status).toBe(200);
      const unlockData = (await okPinRes.json()) as {
        token: string;
        project: { ownerId: string; document: { publish: Record<string, unknown> } };
      };
      expect(unlockData.token).toContain('.');
      expect(unlockData.project.ownerId).toBe('');
      expect(unlockData.project.document.publish.clientPortalPinHash).toBeUndefined();
      expect(unlockData.project.document.publish.shareMessageTemplate).toBe('Halo {{guest.name}}');

      // 6. Summary works with valid token
      const sumRes = await app.request(
        '/api/workspace/weddingfajardanadzro/summary',
        {
          headers: { Authorization: `Bearer ${unlockData.token}` },
        },
        env
      );
      expect(sumRes.status).toBe(200);
      const sumData = (await sumRes.json()) as {
        guests: Array<{ displayName: string }>;
        rsvps: Array<{ respondentName: string }>;
        analytics: { totalVisits: number; attendingCount: number; totalAttendees: number };
      };
      expect(sumData.guests).toHaveLength(1);
      expect(sumData.rsvps).toHaveLength(1);
      expect(sumData.analytics.totalVisits).toBe(1);
      expect(sumData.analytics.attendingCount).toBe(1);
      expect(sumData.analytics.totalAttendees).toBe(2);

      // 7. Changing the PIN immediately invalidates existing token
      currentPinHash = await hashClientPin('654321', salt);
      const invalidatedRes = await app.request(
        '/api/workspace/weddingfajardanadzro/summary',
        {
          headers: { Authorization: `Bearer ${unlockData.token}` },
        },
        env
      );
      expect(invalidatedRes.status).toBe(401);

      // 8. Rate-limiting blocks excessive unlock attempts (after 2 prior tries on 10.0.0.1, 6 more fill the 8-limit)
      for (let i = 0; i < 6; i++) {
        const res = await app.request(
          '/api/workspace/weddingfajardanadzro/unlock',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
            body: JSON.stringify({ pin: '111111' }),
          },
          env
        );
        expect(res.status).toBe(401);
      }
      const rateLimited = await app.request(
        '/api/workspace/weddingfajardanadzro/unlock',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
          body: JSON.stringify({ pin: '654321' }),
        },
        env
      );
      expect(rateLimited.status).toBe(429);
    });
  });
});
