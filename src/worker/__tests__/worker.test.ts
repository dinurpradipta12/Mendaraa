import { describe, expect, it } from 'vitest';
import { createWorkerApp } from '../index';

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
});
