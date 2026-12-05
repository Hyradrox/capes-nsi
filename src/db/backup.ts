/**
 * Export, validation et import des données de progression (fichier JSON).
 * Fonctions pures, testées dans tests/backup.test.ts.
 */
import { APP_VERSION, ERROR_CAUSES } from '../config';
import type { AppData } from '../types';

export const BACKUP_SCHEMA = 'capes-nsi-sauvegarde';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

/** Nom de chaque table et nom de sa clé. */
export const STORE_KEYS = {
  attempts: 'id',
  errors: 'id',
  examSessions: 'id',
  lessonReads: 'lessonId',
  reviews: 'questionId',
  meta: 'key',
} as const;

export type StoreName = keyof typeof STORE_KEYS;
export const STORE_NAMES = Object.keys(STORE_KEYS) as StoreName[];

const STATUSES = ['fait', 'partiel', 'non-fait'];

export function emptyData(): AppData {
  return { attempts: [], errors: [], examSessions: [], lessonReads: [], reviews: [], meta: [] };
}

export function buildBackup(data: AppData, nowIso: string) {
  const copy: Record<string, unknown[]> = {};
  for (const s of STORE_NAMES) copy[s] = [...(data[s] ?? [])];
  return { schema: BACKUP_SCHEMA, version: BACKUP_VERSION, app: APP_VERSION, exportedAt: nowIso, data: copy };
}

/* --- vérifications de type --- */
type Check = (v: unknown) => boolean;
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const isId: Check = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200;
const isDate: Check = (v) => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
const isNum: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isBool: Check = (v) => typeof v === 'boolean';
const any: Check = () => true;
const opt =
  (f: Check): Check =>
  (v) =>
    v === undefined || f(v);

/** Schéma de chaque table : champ -> vérification. Les champs inconnus sont ignorés à l'import. */
const SCHEMAS: Record<StoreName, Record<string, Check>> = {
  attempts: {
    id: isId,
    questionId: isId,
    topicId: isId,
    at: isDate,
    correct: isBool,
    answer: any,
    timeSec: isNum,
    kind: opt((v) => v === 'qcm' || v === 'code' || v === 'sql'),
    examSessionId: opt(isId),
  },
  errors: {
    id: isId,
    questionId: opt(isId),
    topicId: isId,
    at: isDate,
    cause: (v) => (ERROR_CAUSES as readonly unknown[]).includes(v),
    note: opt((v) => typeof v === 'string' && v.length <= 5000),
    resolved: isBool,
    updatedAt: opt(isDate),
  },
  examSessions: {
    id: isId,
    examId: isId,
    startedAt: isDate,
    endedAt: opt(isDate),
    answered: (v) => isObj(v) && Object.values(v).every((s) => STATUSES.includes(s as string)),
    scores: (v) => isObj(v) && Object.values(v).every(isNum),
    selfScore: opt(isNum),
    phaseIndex: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 20,
    phaseElapsedSec: isNum,
    totalSec: isNum,
    runningSince: opt(isDate),
    updatedAt: opt(isDate),
  },
  lessonReads: { lessonId: isId, topicId: isId, readAt: isDate, timeSec: isNum, updatedAt: opt(isDate) },
  reviews: {
    questionId: isId,
    box: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5,
    dueAt: isDate,
    updatedAt: opt(isDate),
  },
  meta: { key: isId, value: any },
};

export type ValidationResult = { ok: true; data: AppData } | { ok: false; errors: string[]; total: number };

/** Vérifie un objet issu d'un fichier : refuse tout le fichier au moindre enregistrement invalide. */
export function validateBackup(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ['Le fichier ne contient pas un objet JSON.'], total: 1 };
  if (raw.schema !== BACKUP_SCHEMA) {
    errors.push(`Ce fichier n'est pas une sauvegarde de cette application (schema attendu : « ${BACKUP_SCHEMA} »).`);
  } else if (raw.version !== BACKUP_VERSION) {
    errors.push(`Version de sauvegarde non prise en charge : ${String(raw.version)}.`);
  } else if (!isObj(raw.data)) {
    errors.push('Le champ « data » est absent ou invalide.');
  }
  if (errors.length) return { ok: false, errors, total: errors.length };

  const input = raw.data as Record<string, unknown>;
  const data = emptyData();
  for (const store of STORE_NAMES) {
    const list = input[store];
    if (list === undefined) continue;
    if (!Array.isArray(list)) {
      errors.push(`« ${store} » doit être une liste.`);
      continue;
    }
    const schema = SCHEMAS[store];
    const keyName = STORE_KEYS[store];
    const seen = new Set<unknown>();
    list.forEach((rec: unknown, i: number) => {
      if (!isObj(rec)) {
        errors.push(`${store}[${i}] n'est pas un objet.`);
        return;
      }
      const bad = Object.entries(schema)
        .filter(([field, check]) => !check(rec[field]))
        .map(([field]) => field);
      if (bad.length) {
        errors.push(`${store}[${i}] : champ(s) invalide(s) : ${bad.join(', ')}.`);
        return;
      }
      const key = rec[keyName];
      if (seen.has(key)) {
        errors.push(`${store}[${i}] : identifiant en double (${String(key)}).`);
        return;
      }
      seen.add(key);
      const clean: Record<string, unknown> = {};
      for (const field of Object.keys(schema)) if (rec[field] !== undefined) clean[field] = rec[field];
      (data[store] as unknown[]).push(clean);
    });
  }
  if (errors.length) return { ok: false, errors: errors.slice(0, 20), total: errors.length };
  return { ok: true, data };
}

/** Date de dernière modification d'un enregistrement (pour la fusion). */
function stamp(r: Record<string, unknown>): string {
  return String(r.updatedAt ?? r.endedAt ?? r.readAt ?? r.at ?? r.startedAt ?? '');
}

/**
 * Fusion PC ↔ téléphone : union par identifiant ; en cas de conflit, l'enregistrement
 * modifié le plus récemment gagne. Les réglages (meta) locaux sont conservés.
 */
export function mergeData(local: AppData, incoming: AppData): AppData {
  const out = emptyData();
  for (const store of STORE_NAMES) {
    const key = STORE_KEYS[store];
    const map = new Map<unknown, Record<string, unknown>>();
    for (const rec of (local[store] ?? []) as unknown as Record<string, unknown>[]) map.set(rec[key], rec);
    for (const rec of (incoming[store] ?? []) as unknown as Record<string, unknown>[]) {
      const cur = map.get(rec[key]);
      if (!cur) map.set(rec[key], rec);
      else if (store !== 'meta' && stamp(rec) > stamp(cur)) map.set(rec[key], rec);
    }
    (out[store] as unknown[]) = [...map.values()];
  }
  return out;
}

export function describeData(data: AppData) {
  return {
    réponses: data.attempts.length,
    erreurs: data.errors.length,
    examens: data.examSessions.length,
    leçons: data.lessonReads.length,
    révisions: data.reviews.length,
  };
}
