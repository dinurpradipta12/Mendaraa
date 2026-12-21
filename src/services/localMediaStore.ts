/**
 * Persistent IndexedDB store + smart client-side image optimizer.
 * Guarantees projects, autosaves, and published snapshots NEVER vanish on refresh or navigation,
 * even when embedded media exceeds the 5MB localStorage quota.
 */

const IDB_NAME = 'mendaraa_persistent_store_v1';
const IDB_STORE = 'kv';
const PROJECT_KEY_PREFIX = 'project:';
const PUBLISHED_KEY_PREFIX = 'published:';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(key: string, value: T): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDel(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function idbSaveProject<T>(projectId: string, record: T): Promise<boolean> {
  return idbPut(`${PROJECT_KEY_PREFIX}${projectId}`, record);
}

export function idbLoadProject<T>(projectId: string): Promise<T | null> {
  return idbGet<T>(`${PROJECT_KEY_PREFIX}${projectId}`);
}

export function idbDeleteProject(projectId: string): Promise<void> {
  return idbDel(`${PROJECT_KEY_PREFIX}${projectId}`);
}

export async function idbListProjects<T>(): Promise<T[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const results: T[] = [];
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve(results);
          return;
        }
        if (typeof cursor.key === 'string' && cursor.key.startsWith(PROJECT_KEY_PREFIX)) {
          results.push(cursor.value as T);
        }
        cursor.continue();
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export function idbSavePublishedSnapshot<T>(slug: string, snapshot: T): Promise<boolean> {
  return idbPut(`${PUBLISHED_KEY_PREFIX}${slug}`, snapshot);
}

export function idbLoadPublishedSnapshot<T>(slug: string): Promise<T | null> {
  return idbGet<T>(`${PUBLISHED_KEY_PREFIX}${slug}`);
}

export function idbDeletePublishedSnapshot(slug: string): Promise<void> {
  return idbDel(`${PUBLISHED_KEY_PREFIX}${slug}`);
}

export async function idbListPublishedSnapshots<T>(): Promise<T[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const results: T[] = [];
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve(results);
          return;
        }
        if (typeof cursor.key === 'string' && cursor.key.startsWith(PUBLISHED_KEY_PREFIX)) {
          results.push(cursor.value as T);
        }
        cursor.continue();
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

/**
 * Optimizes large raster images (JPG/PNG/WebP) to a crisp max dimension (1440px)
 * so Local Mode data URLs stay lightweight while preserving PNG/WebP transparency.
 * SVG and animated GIFs are returned untouched as data URLs.
 */
export async function fileToOptimizedDataUrl(file: File, maxDim = 1440): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

  const mime = (file.type || '').toLowerCase();
  const isRaster =
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    mime === 'image/png' ||
    mime === 'image/webp';

  if (
    !isRaster ||
    file.size < 220 * 1024 ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || 1;
        const h = img.naturalHeight || 1;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const hasAlpha = mime === 'image/png' || mime === 'image/webp';
        let optimized = canvas.toDataURL(hasAlpha ? 'image/webp' : 'image/jpeg', 0.86);
        if (hasAlpha && !optimized.startsWith('data:image/webp')) {
          optimized = canvas.toDataURL('image/png');
        }
        resolve(optimized.length < rawDataUrl.length ? optimized : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
