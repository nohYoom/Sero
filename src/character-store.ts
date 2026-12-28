/* VTuber character file persistence: the picked file (VRM or image) is
   kept as a Blob in IndexedDB so it survives reloads without bloating
   localStorage; only its kind + name live in localStorage. */

export type CharKind = 'dot' | 'image' | 'vrm';
export type CharSource = { kind: CharKind; name?: string };

const DB = 'dot-ui';
const STORE = 'files';
const KEY = 'character';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveCharacterFile = (file: Blob) => tx('readwrite', (s) => s.put(file, KEY));
export const loadCharacterFile = () => tx<Blob | undefined>('readonly', (s) => s.get(KEY));
export const clearCharacterFile = () => tx('readwrite', (s) => s.delete(KEY));
