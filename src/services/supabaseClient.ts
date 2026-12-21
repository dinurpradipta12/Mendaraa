import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let runtimeSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
let runtimeSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
let cachedClient: SupabaseClient | null = null;
let initPromise: Promise<boolean> | null = null;

function hasValidConfig(url: string, key: string): boolean {
  return Boolean(
    url &&
      key &&
      !url.includes('your-project.supabase.co') &&
      !key.includes('your-supabase-anon-key')
  );
}

export function isSupabaseConfigured(): boolean {
  if (import.meta.env.MODE === 'test') return false;
  return hasValidConfig(runtimeSupabaseUrl, runtimeSupabaseAnonKey);
}

/**
 * Hydrates public Supabase client config from Cloudflare Worker `/api/config`
 * when build-time VITE_SUPABASE_* variables were not injected during CI/GitHub auto-builds.
 * Ensures the live app NEVER silently falls back to localStorage after a deployment.
 */
export function initSupabaseConfig(): Promise<boolean> {
  if (import.meta.env.MODE === 'test') return Promise.resolve(false);
  if (isSupabaseConfigured()) return Promise.resolve(true);
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch('/api/config', {
        headers: { Accept: 'application/json' },
        signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(3500)
          : undefined,
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) return false;
      const data = (await res.json()) as {
        supabaseUrl?: string | null;
        supabaseAnonKey?: string | null;
      };
      const url = (data.supabaseUrl ?? '').trim();
      const key = (data.supabaseAnonKey ?? '').trim();
      if (hasValidConfig(url, key)) {
        runtimeSupabaseUrl = url;
        runtimeSupabaseAnonKey = key;
        cachedClient = null;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient && runtimeSupabaseUrl && runtimeSupabaseAnonKey) {
    cachedClient = createClient(runtimeSupabaseUrl, runtimeSupabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}
