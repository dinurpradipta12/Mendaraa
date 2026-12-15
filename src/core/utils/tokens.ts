/**
 * Cryptographically secure URL-safe token generator using Web Crypto API.
 * Compatible with both modern browsers and Cloudflare Workers.
 */
export function generateSecureToken(byteLength = 24): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${generateSecureToken(9)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

/**
 * Compact couple-name URL slug (e.g., "Fajar & Azro" -> "fajarazro").
 * Strips connectors (&, and, dan, +, ×, ♡) and whitespace for clean, memorable invitation URLs.
 */
export function coupleSlugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/\b(the wedding of|wedding of|undangan pernikahan|undangan|dan|and)\b/gi, ' ')
    .replace(/[&+×♡]/g, ' ')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 48);
}

export function getProjectHandle(project: {
  slug?: string | null;
  name: string;
  id: string;
}): string {
  const fromSlug = project.slug ? slugify(project.slug) : '';
  if (fromSlug) return fromSlug;
  const fromName = coupleSlugify(project.name);
  if (fromName.length >= 2) return fromName;
  return project.id.slice(0, 8);
}
