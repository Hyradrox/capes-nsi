/**
 * Base IndexedDB (Dexie) : la copie locale des données, qui permet de travailler hors ligne.
 * `useLiveQuery` (dexie-react-hooks) met les écrans à jour dès qu'une donnée change.
 * Les écritures passent par src/db/write.ts, qui note chaque changement à synchroniser.
 */
import Dexie, { type Table } from 'dexie';
import type { AppData, Attempt, ErrorEntry, ExamSession, LessonRead, MetaEntry, Review } from '../types';
import { emptyData, STORE_NAMES, type StoreName } from './backup';

/** Changement local pas encore envoyé à la base en ligne (on relit la valeur au moment de l'envoi). */
export interface OutboxEntry {
  seq?: number;
  store: StoreName;
  key: string;
}

/** État de la synchronisation propre à cet appareil (utilisateur, curseurs de lecture). */
export interface SyncStateEntry {
  key: string;
  value: unknown;
}

export class AppDB extends Dexie {
  attempts!: Table<Attempt, string>;
  errors!: Table<ErrorEntry, string>;
  examSessions!: Table<ExamSession, string>;
  lessonReads!: Table<LessonRead, string>;
  reviews!: Table<Review, string>;
  meta!: Table<MetaEntry, string>;
  outbox!: Table<OutboxEntry, number>;
  syncState!: Table<SyncStateEntry, string>;

  constructor(name = 'capes-nsi') {
    super(name);
    this.version(1).stores({
      attempts: 'id, questionId, topicId, at',
      errors: 'id, topicId, questionId, at',
      examSessions: 'id, examId, startedAt',
      lessonReads: 'lessonId',
      reviews: 'questionId, dueAt',
      meta: 'key',
    });
    this.version(2).stores({
      outbox: '++seq',
      syncState: 'key',
    });
  }
}

export const db = new AppDB();

export async function exportAll(): Promise<AppData> {
  return db.transaction('r', STORE_NAMES.map((s) => db.table(s)), async () => {
    const data = emptyData();
    for (const s of STORE_NAMES) (data[s] as unknown[]) = await db.table(s).toArray();
    return data;
  });
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const rec = await db.meta.get(key);
  return rec ? (rec.value as T) : fallback;
}

export function uid(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
