/**
 * Couche d'écriture unique de la base locale.
 *
 * Toute modification des données de progression passe par ici : elle est écrite dans IndexedDB et,
 * quand la synchronisation en ligne est active, la clé modifiée est notée dans la table `outbox`
 * dans la MÊME transaction (tout ou rien). Le moteur de synchronisation (src/cloud/sync.ts) relit
 * ensuite la valeur courante de chaque clé notée : présente, elle est envoyée ; absente, elle est
 * supprimée en ligne.
 *
 * Règle vérifiée par tests/architecture.test.ts : en dehors de src/db/ et de src/cloud/sync.ts,
 * aucun fichier n'écrit directement dans `db`.
 */
import type { AppData, Attempt, ErrorEntry, ExamSession, LessonRead, MetaEntry, Review } from '../types';
import { STORE_KEYS, STORE_NAMES, type StoreName } from './backup';
import { db } from './db';

export interface StoreRecord {
  attempts: Attempt;
  errors: ErrorEntry;
  examSessions: ExamSession;
  lessonReads: LessonRead;
  reviews: Review;
  meta: MetaEntry;
}

/** Réglages partagés entre appareils. Les autres (dernière page, dernier export) restent locaux. */
export const SYNCED_META_KEYS: ReadonlySet<string> = new Set(['ecritsDate', 'dailyMinutes', 'daysPerWeek', 'bufferDays']);

export function isSynced(store: StoreName, key: string): boolean {
  return store !== 'meta' || SYNCED_META_KEYS.has(key);
}

export function keyOf<S extends StoreName>(store: S, record: StoreRecord[S]): string {
  return String((record as unknown as Record<string, unknown>)[STORE_KEYS[store]]);
}

/* ---------- suivi des changements ---------- */

let tracking = false;
const listeners = new Set<() => void>();

/** Active le suivi (mode connecté). En mode local, rien n'est noté. */
export function setTracking(on: boolean): void {
  tracking = on;
}

export function isTracking(): boolean {
  return tracking;
}

/** Prévient le moteur de synchronisation qu'il y a quelque chose à envoyer. */
export function onLocalChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify(): void {
  for (const fn of listeners) fn();
}

export interface Writer {
  put<S extends StoreName>(store: S, record: StoreRecord[S]): Promise<void>;
  bulkPut<S extends StoreName>(store: S, records: StoreRecord[S][]): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
}

/** Exécute `fn` dans une transaction sur `stores` (+ la boîte d'envoi). */
export async function writeTx<T>(stores: StoreName[], fn: (w: Writer) => Promise<T>): Promise<T> {
  const touched: { store: StoreName; key: string }[] = [];
  const mark = (store: StoreName, key: string) => {
    if (tracking && isSynced(store, key)) touched.push({ store, key });
  };
  const w: Writer = {
    async put(store, record) {
      await db.table(store).put(record);
      mark(store, keyOf(store, record));
    },
    async bulkPut(store, records) {
      await db.table(store).bulkPut(records);
      for (const r of records) mark(store, keyOf(store, r));
    },
    async delete(store, key) {
      await db.table(store).delete(key);
      mark(store, key);
    },
  };
  const result = await db.transaction('rw', [...stores.map((s) => db.table(s)), db.outbox], async () => {
    const r = await fn(w);
    if (touched.length) await db.outbox.bulkAdd(touched.map((t) => ({ ...t })));
    return r;
  });
  if (touched.length) notify();
  return result;
}

export function putRecord<S extends StoreName>(store: S, record: StoreRecord[S]): Promise<void> {
  return writeTx([store], (w) => w.put(store, record));
}

export function deleteRecord(store: StoreName, key: string): Promise<void> {
  return writeTx([store], (w) => w.delete(store, key));
}

export function setMeta(key: string, value: unknown): Promise<void> {
  return putRecord('meta', { key, value });
}

/**
 * Remplace toutes les données (import d'une sauvegarde, effacement) en une transaction.
 * En mode connecté, les clés disparues sont supprimées en ligne et les nouvelles envoyées.
 */
export async function replaceAll(data: AppData): Promise<void> {
  await writeTx(STORE_NAMES, async (w) => {
    for (const s of STORE_NAMES) {
      const before = (await db.table(s).toCollection().primaryKeys()) as string[];
      const next = (data[s] ?? []) as StoreRecord[typeof s][];
      const kept = new Set(next.map((r) => keyOf(s, r)));
      for (const key of before) if (!kept.has(key)) await w.delete(s, key);
      await w.bulkPut(s, next);
    }
  });
}

/** Efface la copie locale, boîte d'envoi et état de synchronisation compris (déconnexion). Rien n'est envoyé. */
export async function wipeLocal(): Promise<void> {
  const tables = [...STORE_NAMES.map((s) => db.table(s)), db.outbox, db.syncState];
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.clear();
  });
}

/** Note toutes les données locales comme « à envoyer » (première connexion avec des données existantes). */
export async function enqueueEverything(): Promise<number> {
  let n = 0;
  await db.transaction('rw', [...STORE_NAMES.map((s) => db.table(s)), db.outbox], async () => {
    for (const s of STORE_NAMES) {
      const keys = ((await db.table(s).toCollection().primaryKeys()) as string[]).filter((k) => isSynced(s, k));
      if (keys.length) await db.outbox.bulkAdd(keys.map((key) => ({ store: s, key })));
      n += keys.length;
    }
  });
  if (n) notify();
  return n;
}
