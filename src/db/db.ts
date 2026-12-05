/**
 * Base IndexedDB (Dexie). Toutes les données restent dans le navigateur de l'utilisateur.
 * `useLiveQuery` (dexie-react-hooks) met les écrans à jour dès qu'une donnée change.
 */
import Dexie, { type Table } from 'dexie';
import type { AppData, Attempt, ErrorEntry, ExamSession, LessonRead, MetaEntry, Review } from '../types';
import { emptyData, STORE_NAMES } from './backup';

export class AppDB extends Dexie {
  attempts!: Table<Attempt, string>;
  errors!: Table<ErrorEntry, string>;
  examSessions!: Table<ExamSession, string>;
  lessonReads!: Table<LessonRead, string>;
  reviews!: Table<Review, string>;
  meta!: Table<MetaEntry, string>;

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

/** Remplace toutes les données en une seule transaction (tout ou rien). */
export async function replaceAll(data: AppData): Promise<void> {
  await db.transaction('rw', STORE_NAMES.map((s) => db.table(s)), async () => {
    for (const s of STORE_NAMES) {
      await db.table(s).clear();
      await db.table(s).bulkPut((data[s] ?? []) as unknown[]);
    }
  });
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const rec = await db.meta.get(key);
  return rec ? (rec.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export function uid(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
