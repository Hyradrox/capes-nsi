/**
 * Moteur de synchronisation entre la copie locale (IndexedDB) et la base en ligne.
 *
 * - Envoi : la boîte d'envoi (`outbox`) liste les clés modifiées localement. Pour chacune on relit
 *   la valeur courante : présente, elle est envoyée ; absente, la ligne est marquée supprimée.
 * - Réception : pour chaque table, on télécharge les lignes modifiées depuis le dernier curseur
 *   (horodatage serveur + clé), page par page. Une clé qui attend d'être envoyée n'est pas écrasée :
 *   la modification locale, plus récente, gagne.
 *
 * Indépendant de Supabase : l'interface `Remote` est implémentée par src/cloud/remote.ts et, dans
 * les tests, par une base en mémoire.
 */
import { STORE_NAMES, type StoreName } from '../db/backup';
import { db } from '../db/db';
import { enqueueEverything, isSynced, setTracking, wipeLocal } from '../db/write';
import type { PulledRow } from './mapping';

export interface Cursor {
  time: string;
  key: string;
}

export interface PushRow {
  key: string;
  record: Record<string, unknown> | null;
}

/** network : hors ligne ; auth : session expirée ou refusée ; rejected : données refusées ; server : base indisponible. */
export type RemoteErrorKind = 'network' | 'auth' | 'rejected' | 'server';

export class RemoteError extends Error {
  readonly kind: RemoteErrorKind;
  constructor(kind: RemoteErrorKind, message: string) {
    super(message);
    this.name = 'RemoteError';
    this.kind = kind;
  }
}

export interface Remote {
  /** Lignes modifiées strictement après `after` (ordre : horodatage serveur, puis clé). */
  pull(store: StoreName, after: Cursor | null, limit: number): Promise<PulledRow[]>;
  push(store: StoreName, rows: PushRow[]): Promise<void>;
}

export const PAGE_SIZE = 500;
/** On relit toujours les 2 dernières minutes : une écriture validée en retard n'est pas perdue. */
export const PULL_MARGIN_MS = 2 * 60_000;

async function getState<T>(key: string): Promise<T | undefined> {
  return (await db.syncState.get(key))?.value as T | undefined;
}

async function setState(key: string, value: unknown): Promise<void> {
  await db.syncState.put({ key, value });
}

export function shiftTime(time: string, deltaMs: number): string {
  // PostgreSQL renvoie des microsecondes : on garde les millisecondes pour Date.parse.
  const ms = Date.parse(time.replace(/(\.\d{3})\d+/, '$1'));
  return Number.isNaN(ms) ? time : new Date(ms + deltaMs).toISOString();
}

/** Utilisateur dont les données sont sur cet appareil (dernière connexion réussie). */
export async function localUser(): Promise<{ userId: string; email: string } | null> {
  const userId = await getState<string>('userId');
  return userId ? { userId, email: (await getState<string>('email')) ?? '' } : null;
}

/**
 * Prépare la copie locale pour `userId` :
 * - autre compte que la dernière fois : copie locale effacée (les données de l'autre compte restent en ligne) ;
 * - première connexion sur cet appareil : les données déjà présentes sont envoyées (aucune perte).
 */
export async function beginSession(userId: string, email: string): Promise<{ migrated: number; wiped: boolean }> {
  const previous = await getState<string>('userId');
  let wiped = false;
  let migrated = 0;
  if (previous && previous !== userId) {
    await wipeLocal();
    wiped = true;
  }
  setTracking(true);
  if (previous !== userId) {
    if (!wiped) migrated = await enqueueEverything();
    await setState('userId', userId);
  }
  await setState('email', email);
  return { migrated, wiped };
}

/** Applique des lignes reçues, sauf celles dont une modification locale attend d'être envoyée. */
export async function applyRemote(store: StoreName, rows: PulledRow[]): Promise<number> {
  let applied = 0;
  await db.transaction('rw', [db.table(store), db.outbox], async () => {
    const pending = new Set(
      (await db.outbox.toArray()).filter((e) => e.store === store).map((e) => e.key),
    );
    for (const r of rows) {
      if (pending.has(r.key) || !isSynced(store, r.key)) continue;
      if (r.record === null) await db.table(store).delete(r.key);
      else await db.table(store).put(r.record);
      applied += 1;
    }
  });
  return applied;
}

export async function pullStore(remote: Remote, store: StoreName): Promise<number> {
  const saved = await getState<Cursor>(`cursor:${store}`);
  let after: Cursor | null = saved ? { time: shiftTime(saved.time, -PULL_MARGIN_MS), key: '' } : null;
  let last: Cursor | null = null;
  let applied = 0;
  for (;;) {
    const rows = await remote.pull(store, after, PAGE_SIZE);
    if (!rows.length) break;
    applied += await applyRemote(store, rows);
    const end = rows[rows.length - 1];
    after = { time: end.serverTime, key: end.key };
    last = after;
    if (rows.length < PAGE_SIZE) break;
  }
  if (last) await setState(`cursor:${store}`, last);
  return applied;
}

export async function pullAll(remote: Remote): Promise<number> {
  let n = 0;
  for (const s of STORE_NAMES) n += await pullStore(remote, s);
  return n;
}

export async function pushPending(remote: Remote): Promise<{ pushed: number; rejected: number }> {
  let pushed = 0;
  let rejected = 0;
  for (let round = 0; round < 100; round += 1) {
    const entries = await db.outbox.limit(PAGE_SIZE).toArray();
    if (!entries.length) break;
    const byStore = new Map<StoreName, Set<string>>();
    for (const e of entries) {
      if (!byStore.has(e.store)) byStore.set(e.store, new Set());
      byStore.get(e.store)?.add(e.key);
    }
    for (const [store, keySet] of byStore) {
      const keys = [...keySet];
      const values = (await db.table(store).bulkGet(keys)) as (Record<string, unknown> | undefined)[];
      const rows: PushRow[] = keys.map((key, i) => ({ key, record: values[i] ?? null }));
      try {
        await remote.push(store, rows);
        pushed += rows.length;
      } catch (e) {
        if (!(e instanceof RemoteError) || e.kind !== 'rejected') throw e;
        // Une ligne refusée (donnée invalide) ne doit pas bloquer les autres : on les envoie une par une.
        for (const row of rows) {
          try {
            await remote.push(store, [row]);
            pushed += 1;
          } catch (e2) {
            if (!(e2 instanceof RemoteError) || e2.kind !== 'rejected') throw e2;
            rejected += 1;
            console.warn(`Synchronisation : ${store}/${row.key} refusé par la base (${e2.message}).`);
          }
        }
      }
    }
    await db.outbox.bulkDelete(entries.map((e) => e.seq as number));
  }
  return { pushed, rejected };
}

/** Réception puis envoi. */
export async function syncOnce(remote: Remote): Promise<{ pulled: number; pushed: number; rejected: number }> {
  const pulled = await pullAll(remote);
  const { pushed, rejected } = await pushPending(remote);
  return { pulled, pushed, rejected };
}

export function pendingCount(): Promise<number> {
  return db.outbox.count();
}
