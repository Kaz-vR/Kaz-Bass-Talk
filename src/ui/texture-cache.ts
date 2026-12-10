// The worn textures (texture.ts) are painted pixel by pixel, about a second of work at startup: the biggest part of
// the wait before the plugin window shows (owner's report, 29 Nov). They come out the same every time (fixed seeds),
// so they are painted once and kept in the browser's IndexedDB (several MB, too much for localStorage), keyed by a
// hash of texture.ts and texture-rust.ts: any change to how they are painted paints them afresh. Reading them back takes a few ms.
import textureSource0 from './texture.ts?raw';
import rustSource from './texture-rust.ts?raw';

const textureSource = textureSource0 + rustSource;

const DB = 'ruin1-textures', STORE = 'tex';
const VERSION = (() => {
  let h = 2166136261;
  for (let i = 0; i < textureSource.length; i++) h = Math.imul(h ^ textureSource.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
})();

const memo = new Map<string, string>();
const fresh = new Map<string, string>();

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Read the kept textures (before the page is built); never waits more than a moment, never fails. */
export async function primeTextures(): Promise<void> {
  try {
    const read = (async () => {
      const db = await open();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readonly'), st = tx.objectStore(STORE);
        const keys = st.getAllKeys(), vals = st.getAll();
        tx.oncomplete = () => {
          keys.result.forEach((k, i) => {
            if (String(k).startsWith(`${VERSION}:`) && typeof vals.result[i] === 'string') memo.set(String(k), vals.result[i]);
          });
          resolve();
        };
        tx.onerror = tx.onabort = () => resolve();
      });
      db.close();
    })();
    await Promise.race([read, new Promise((r) => setTimeout(r, 400))]);
  } catch {
    // no storage (a private window, blocked site data): paint them as before
  }
}

/** A texture by its key: kept, or painted now (and kept for next time). */
export function cachedTexture(key: string, paint: () => string): string {
  const k = `${VERSION}:${key}`;
  const hit = memo.get(k);
  if (hit) return hit;
  const v = paint();
  memo.set(k, v);
  if (!fresh.size) setTimeout(save, 0);
  fresh.set(k, v);
  return v;
}

async function save(): Promise<void> {
  const all = [...fresh];
  fresh.clear();
  try {
    const db = await open();
    const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
    // older versions go
    const keys = st.getAllKeys();
    keys.onsuccess = () => {
      for (const k of keys.result) if (!String(k).startsWith(`${VERSION}:`)) st.delete(k);
    };
    for (const [k, v] of all) st.put(v, k);
    tx.oncomplete = () => db.close();
  } catch {
    // (nothing kept: painted again next time)
  }
}
