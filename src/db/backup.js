// @ts-check
/**
 * Export, validation et import des données de progression (fichier JSON).
 * Fonctions pures, testées dans tests/backup.test.js.
 */
import { APP_VERSION, ERROR_CAUSES } from '../config.js';

/** @typedef {import('../types.js').AppData} AppData */

export const BACKUP_SCHEMA = 'capes-nsi-sauvegarde';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

/** Nom de chaque table et nom de sa clé. */
export const STORE_KEYS = /** @type {const} */ ({
  attempts: 'id',
  errors: 'id',
  examSessions: 'id',
  lessonReads: 'lessonId',
  reviews: 'questionId',
  meta: 'key',
});

/** @typedef {keyof typeof STORE_KEYS} StoreName */
/** @type {StoreName[]} */
export const STORE_NAMES = /** @type {StoreName[]} */ (Object.keys(STORE_KEYS));

const STATUSES = ['fait', 'partiel', 'non-fait'];

/** @returns {AppData} */
export function emptyData() {
  return { attempts: [], errors: [], examSessions: [], lessonReads: [], reviews: [], meta: [] };
}

/** @param {AppData} data @param {string} nowIso */
export function buildBackup(data, nowIso) {
  /** @type {Record<string, unknown[]>} */
  const copy = {};
  for (const s of STORE_NAMES) copy[s] = [...(data[s] ?? [])];
  return { schema: BACKUP_SCHEMA, version: BACKUP_VERSION, app: APP_VERSION, exportedAt: nowIso, data: copy };
}

/* --- petites vérifications de type --- */
/** @param {unknown} v */
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** @param {unknown} v */
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 200;
/** @param {unknown} v */
const isDate = (v) => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));
/** @param {unknown} v */
const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
/** @param {unknown} v */
const isBool = (v) => typeof v === 'boolean';
/** @param {(v: unknown) => boolean} f */
const opt = (f) => /** @param {unknown} v */ (v) => v === undefined || f(v);

/**
 * Schéma de chaque table : champ -> vérification. Les champs inconnus sont ignorés à l'import.
 * @type {Record<StoreName, Record<string, (v: any) => boolean>>}
 */
const SCHEMAS = {
  attempts: {
    id: isId,
    questionId: isId,
    topicId: isId,
    at: isDate,
    correct: isBool,
    answer: () => true,
    timeSec: isNum,
    kind: opt((v) => v === 'qcm' || v === 'code'),
    examSessionId: opt(isId),
  },
  errors: {
    id: isId,
    questionId: opt(isId),
    topicId: isId,
    at: isDate,
    cause: (v) => ERROR_CAUSES.includes(v),
    note: opt((v) => typeof v === 'string' && v.length <= 5000),
    resolved: isBool,
    updatedAt: opt(isDate),
  },
  examSessions: {
    id: isId,
    examId: isId,
    startedAt: isDate,
    endedAt: opt(isDate),
    answered: (v) => isObj(v) && Object.values(v).every((s) => STATUSES.includes(s)),
    scores: (v) => isObj(v) && Object.values(v).every(isNum),
    selfScore: opt(isNum),
    phaseIndex: (v) => Number.isInteger(v) && v >= 0 && v < 20,
    phaseElapsedSec: isNum,
    totalSec: isNum,
    runningSince: opt(isDate),
    updatedAt: opt(isDate),
  },
  lessonReads: {
    lessonId: isId,
    topicId: isId,
    readAt: isDate,
    timeSec: isNum,
    updatedAt: opt(isDate),
  },
  reviews: {
    questionId: isId,
    box: (v) => Number.isInteger(v) && v >= 1 && v <= 5,
    dueAt: isDate,
    updatedAt: opt(isDate),
  },
  meta: {
    key: isId,
    value: () => true,
  },
};

/**
 * Vérifie un objet issu d'un fichier de sauvegarde. Refuse tout le fichier
 * au moindre enregistrement invalide (aucun import partiel).
 * @param {unknown} raw
 * @returns {{ok: true, data: AppData} | {ok: false, errors: string[], total: number}}
 */
export function validateBackup(raw) {
  /** @type {string[]} */
  const errors = [];
  if (!isObj(raw)) return { ok: false, errors: ['Le fichier ne contient pas un objet JSON.'], total: 1 };
  const r = /** @type {Record<string, unknown>} */ (raw);
  if (r.schema !== BACKUP_SCHEMA) {
    errors.push(`Ce fichier n'est pas une sauvegarde de cette application (schema attendu : « ${BACKUP_SCHEMA} »).`);
  } else if (r.version !== BACKUP_VERSION) {
    errors.push(`Version de sauvegarde non prise en charge : ${String(r.version)}.`);
  } else if (!isObj(r.data)) {
    errors.push('Le champ « data » est absent ou invalide.');
  }
  if (errors.length) return { ok: false, errors, total: errors.length };

  const input = /** @type {Record<string, unknown>} */ (r.data);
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
    const seen = new Set();
    list.forEach((rec, i) => {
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
      /** @type {Record<string, unknown>} */
      const clean = {};
      for (const field of Object.keys(schema)) if (rec[field] !== undefined) clean[field] = rec[field];
      /** @type {any[]} */ (data[store]).push(clean);
    });
  }
  if (errors.length) return { ok: false, errors: errors.slice(0, 20), total: errors.length };
  return { ok: true, data };
}

/** Date de dernière modification d'un enregistrement (pour la fusion). @param {any} r */
function stamp(r) {
  return String(r.updatedAt ?? r.endedAt ?? r.readAt ?? r.at ?? r.startedAt ?? '');
}

/**
 * Fusion (PC <-> téléphone) : union par identifiant ; en cas de conflit,
 * l'enregistrement modifié le plus récemment gagne. Les réglages (meta) locaux sont conservés.
 * @param {AppData} local @param {AppData} incoming
 * @returns {AppData}
 */
export function mergeData(local, incoming) {
  const out = emptyData();
  for (const store of STORE_NAMES) {
    const key = STORE_KEYS[store];
    /** @type {Map<unknown, any>} */
    const map = new Map();
    for (const rec of local[store] ?? []) map.set(/** @type {any} */ (rec)[key], rec);
    for (const rec of incoming[store] ?? []) {
      const k = /** @type {any} */ (rec)[key];
      const cur = map.get(k);
      if (!cur) map.set(k, rec);
      else if (store !== 'meta' && stamp(rec) > stamp(cur)) map.set(k, rec);
    }
    /** @type {any[]} */ (out[store]) = [...map.values()];
  }
  return out;
}

/** Résumé lisible d'un jeu de données. @param {AppData} data */
export function describeData(data) {
  return {
    réponses: data.attempts.length,
    erreurs: data.errors.length,
    examens: data.examSessions.length,
    leçons: data.lessonReads.length,
    révisions: data.reviews.length,
  };
}
