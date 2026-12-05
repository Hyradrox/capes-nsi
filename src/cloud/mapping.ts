/**
 * Correspondance entre les tables locales (Dexie, champs en camelCase) et les tables PostgreSQL
 * de Supabase (colonnes en snake_case). Fonctions pures, testées dans tests/cloud.test.ts,
 * qui vérifie aussi que supabase/schema.sql déclare exactement ces colonnes.
 */
import type { StoreName } from '../db/backup';

export type ColType = 'text' | 'boolean' | 'smallint' | 'double precision' | 'timestamptz' | 'jsonb';

export interface Col {
  field: string;
  column: string;
  type: ColType;
}

export interface CloudTable {
  table: string;
  key: Col;
  cols: Col[];
}

const c = (field: string, column: string, type: ColType): Col => ({ field, column, type });

export const CLOUD_TABLES: Record<StoreName, CloudTable> = {
  attempts: {
    table: 'attempts',
    key: c('id', 'id', 'text'),
    cols: [
      c('questionId', 'question_id', 'text'),
      c('topicId', 'topic_id', 'text'),
      c('at', 'at', 'timestamptz'),
      c('correct', 'correct', 'boolean'),
      c('answer', 'answer', 'jsonb'),
      c('timeSec', 'time_sec', 'double precision'),
      c('kind', 'kind', 'text'),
      c('examSessionId', 'exam_session_id', 'text'),
    ],
  },
  errors: {
    table: 'errors',
    key: c('id', 'id', 'text'),
    cols: [
      c('questionId', 'question_id', 'text'),
      c('topicId', 'topic_id', 'text'),
      c('at', 'at', 'timestamptz'),
      c('cause', 'cause', 'text'),
      c('note', 'note', 'text'),
      c('resolved', 'resolved', 'boolean'),
      c('updatedAt', 'client_updated_at', 'timestamptz'),
    ],
  },
  examSessions: {
    table: 'exam_sessions',
    key: c('id', 'id', 'text'),
    cols: [
      c('examId', 'exam_id', 'text'),
      c('startedAt', 'started_at', 'timestamptz'),
      c('endedAt', 'ended_at', 'timestamptz'),
      c('answered', 'answered', 'jsonb'),
      c('scores', 'scores', 'jsonb'),
      c('selfScore', 'self_score', 'double precision'),
      c('phaseIndex', 'phase_index', 'smallint'),
      c('phaseElapsedSec', 'phase_elapsed_sec', 'double precision'),
      c('totalSec', 'total_sec', 'double precision'),
      c('runningSince', 'running_since', 'timestamptz'),
      c('updatedAt', 'client_updated_at', 'timestamptz'),
    ],
  },
  lessonReads: {
    table: 'lesson_reads',
    key: c('lessonId', 'lesson_id', 'text'),
    cols: [
      c('topicId', 'topic_id', 'text'),
      c('readAt', 'read_at', 'timestamptz'),
      c('timeSec', 'time_sec', 'double precision'),
      c('updatedAt', 'client_updated_at', 'timestamptz'),
    ],
  },
  reviews: {
    table: 'reviews',
    key: c('questionId', 'question_id', 'text'),
    cols: [
      c('box', 'box', 'smallint'),
      c('dueAt', 'due_at', 'timestamptz'),
      c('updatedAt', 'client_updated_at', 'timestamptz'),
    ],
  },
  meta: {
    table: 'settings',
    key: c('key', 'key', 'text'),
    cols: [c('value', 'value', 'jsonb')],
  },
};

/** Colonnes communes à toutes les tables, gérées par la base. */
export const COMMON_COLUMNS = ['user_id', 'deleted', 'updated_at'] as const;

export type CloudRow = Record<string, unknown>;

/** Enregistrement local → ligne SQL. `record` absent : ligne « supprimée » (les autres appareils l'effaceront). */
export function toRow(store: StoreName, key: string, record: Record<string, unknown> | null, userId: string): CloudRow {
  const t = CLOUD_TABLES[store];
  const row: CloudRow = { user_id: userId, [t.key.column]: key, deleted: record === null };
  for (const col of t.cols) {
    const v = record?.[col.field];
    row[col.column] = v === undefined ? null : v;
  }
  return row;
}

/** Les horodatages reviennent de PostgreSQL au format « 2026-12-05T10:00:00.123+00:00 » : on les remet au format ISO de JavaScript. */
function normalizeTime(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? v : new Date(ms).toISOString();
}

export interface PulledRow {
  key: string;
  /** null : supprimé en ligne. */
  record: Record<string, unknown> | null;
  /** Horodatage serveur de la dernière modification (curseur de lecture). */
  serverTime: string;
}

/** Ligne SQL → enregistrement local. Les colonnes vides redeviennent des champs absents. */
export function fromRow(store: StoreName, row: CloudRow): PulledRow {
  const t = CLOUD_TABLES[store];
  const key = String(row[t.key.column]);
  const serverTime = String(row.updated_at);
  if (row.deleted === true) return { key, record: null, serverTime };
  const record: Record<string, unknown> = { [t.key.field]: key };
  for (const col of t.cols) {
    const v = row[col.column];
    if (v === null || v === undefined) continue;
    record[col.field] = col.type === 'timestamptz' ? normalizeTime(v) : v;
  }
  return { key, record, serverTime };
}
