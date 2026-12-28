export const CLIENT_PIN_MIN_LENGTH = 4;
export const CLIENT_PIN_MAX_LENGTH = 12;

const CLIENT_PIN_REGEX = /^[A-Za-z0-9]{4,12}$/;
const PBKDF2_ITERATIONS = 50_000;

export function normalizeClientPin(raw: string): string {
  return raw.replace(/\s+/g, '').trim();
}

export function validateClientPinFormat(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeClientPin(raw);
  if (normalized.length < CLIENT_PIN_MIN_LENGTH || normalized.length > CLIENT_PIN_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `PIN harus terdiri dari ${CLIENT_PIN_MIN_LENGTH}-${CLIENT_PIN_MAX_LENGTH} huruf atau angka.`,
    };
  }
  if (!CLIENT_PIN_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'PIN hanya boleh menggunakan huruf (A-Z) dan angka (0-9) tanpa simbol.',
    };
  }
  return { valid: true, normalized };
}

/**
 * Generates an unbiased numeric client PIN using Web Crypto API.
 */
export function generateClientPin(length = 6): string {
  const safeLen = Math.max(CLIENT_PIN_MIN_LENGTH, Math.min(CLIENT_PIN_MAX_LENGTH, Math.floor(length)));
  const digits: string[] = [];
  // Rejection sampling with threshold 250 prevents modulo bias for base-10 digits (0-9)
  while (digits.length < safeLen) {
    const buf = new Uint8Array(safeLen * 2);
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && digits.length < safeLen; i++) {
      const byte = buf[i];
      if (byte < 250) {
        digits.push(String(byte % 10));
      }
    }
  }
  return digits.join('');
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  const normA = a.toLowerCase();
  const normB = b.toLowerCase();
  if (normA.length !== normB.length || normA.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Hashes a client portal PIN with PBKDF2-SHA256 (Web Standard SubtleCrypto).
 */
export async function hashClientPin(pin: string, salt: string): Promise<string> {
  const normalized = normalizeClientPin(pin);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(normalized),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(`mendaraa-client-pin:${salt}`),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function verifyClientPin(
  pin: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!pin || !salt || !expectedHash) return false;
  const computed = await hashClientPin(pin, salt);
  return constantTimeEqualHex(computed, expectedHash);
}

/**
 * Strips client portal authentication metadata from an invitation document
 * before saving public snapshots or returning documents over public/client endpoints.
 * Does not mutate the input object.
 */
export function stripClientPortalSecrets<T>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc;
  const rec = doc as Record<string, unknown>;
  const publish = rec.publish;
  if (!publish || typeof publish !== 'object' || Array.isArray(publish)) {
    return doc;
  }
  const pubRec = publish as Record<string, unknown>;
  if (
    !('clientPortalEnabled' in pubRec) &&
    !('clientPortalPinHash' in pubRec) &&
    !('clientPortalPinSalt' in pubRec)
  ) {
    return doc;
  }
  const cleanPublish = { ...pubRec };
  delete cleanPublish.clientPortalEnabled;
  delete cleanPublish.clientPortalPinHash;
  delete cleanPublish.clientPortalPinSalt;
  return {
    ...rec,
    publish: cleanPublish,
  } as T;
}
