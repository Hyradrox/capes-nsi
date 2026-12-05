// @ts-check
/**
 * Accès à IndexedDB (sans dépendance). Une table par type de donnée de progression.
 * Toutes les données restent dans le navigateur de l'utilisateur.
 */
import { STORE_KEYS, STORE_NAMES, emptyData } from './backup.js';

/** @typedef {import('./backup.js').StoreName} StoreName */
/** @typedef {import('../types.js').AppData} AppData */

const DB_VERSION = 1;
let dbName = 'capes-nsi';
/** @type {Promise<IDBDatabase> | null} */
let dbPromise = null;
/** @type {Set<(store: string) => void>} */
const listeners = new Set();

/** Change de base (utilisé par les tests pour travailler sur une base jetable). @param {string} name */
export async function useDatabase(name) {
  if (dbPromise) {
    try {
      (await dbPromise).close();
    } catch {
      /* base déjà fermée */
    }
  }
  dbPromise = null;
  dbName = name;
}

/** @returns {Promise<IDBDatabase>} */
export function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in globalThis)) {
        reject(new Error('Ce navigateur ne permet pas de stocker les données (IndexedDB indisponible).'));
        return;
      }
      const req = indexedDB.open(dbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const store of STORE_NAMES) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: STORE_KEYS[store] });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error('Ouverture de la base impossible.'));
      };
    });
  }
  return dbPromise;
}

/** @template T @param {IDBRequest<T>} request @returns {Promise<T>} */
function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** @param {IDBTransaction} tx @returns {Promise<void>} */
function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction annulée.'));
  });
}

/** @param {string} store */
function emitChange(store) {
  for (const fn of listeners) {
    try {
      fn(store);
    } catch (e) {
      console.error(e);
    }
  }
}

/** Abonnement aux modifications. @param {(store: string) => void} fn */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** @param {StoreName} store @returns {Promise<any[]>} */
export async function getAll(store) {
  const db = await openDb();
  return promisify(db.transaction(store, 'readonly').objectStore(store).getAll());
}

/** @param {StoreName} store @param {IDBValidKey} key @returns {Promise<any>} */
export async function get(store, key) {
  const db = await openDb();
  return promisify(db.transaction(store, 'readonly').objectStore(store).get(key));
}

/** @param {StoreName} store @param {any[]} values */
export async function putMany(store, values) {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const v of values) os.put(v);
  await done(tx);
  emitChange(store);
}

/** @param {StoreName} store @param {any} value */
export function put(store, value) {
  return putMany(store, [value]);
}

/** @param {StoreName} store @param {IDBValidKey} key */
export async function remove(store, key) {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await done(tx);
  emitChange(store);
}

/** @returns {Promise<AppData>} */
export async function exportAll() {
  const db = await openDb();
  const tx = db.transaction(STORE_NAMES, 'readonly');
  const data = emptyData();
  const results = await Promise.all(STORE_NAMES.map((s) => promisify(tx.objectStore(s).getAll())));
  STORE_NAMES.forEach((s, i) => {
    /** @type {any[]} */ (data[s]) = results[i];
  });
  return data;
}

/** Remplace toutes les données en une seule transaction (tout ou rien). @param {AppData} data */
export async function replaceAll(data) {
  const db = await openDb();
  const tx = db.transaction(STORE_NAMES, 'readwrite');
  for (const s of STORE_NAMES) {
    const os = tx.objectStore(s);
    os.clear();
    for (const rec of data[s] ?? []) os.put(rec);
  }
  await done(tx);
  emitChange('*');
}

/** @template T @param {string} key @param {T} fallback @returns {Promise<T>} */
export async function getMeta(key, fallback) {
  const rec = await get('meta', key);
  return rec ? rec.value : fallback;
}

/** @param {string} key @param {unknown} value */
export function setMeta(key, value) {
  return put('meta', { key, value });
}

/** Identifiant unique. */
export function uid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
