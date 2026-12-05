/**
 * Exécution et comparaison de requêtes SQL (sql.js, SQLite compilé en WebAssembly).
 * Fonctions pures : utilisées par le Worker du navigateur et par les tests.
 */
import type { SqlJsStatic } from 'sql.js';

export type Cell = string | number | null;

export interface QueryTable {
  columns: string[];
  rows: Cell[][];
}

export type QueryOutcome = { ok: true; table: QueryTable | null } | { ok: false; error: string };

function cell(v: unknown): Cell {
  if (v === null || typeof v === 'number' || typeof v === 'string') return v;
  if (v instanceof Uint8Array) return `[${v.length} octets]`;
  return String(v);
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Crée une base neuve avec `schema`, exécute `query`, renvoie le résultat de la dernière instruction. */
export function execute(SQL: SqlJsStatic, schema: string, query: string): QueryOutcome {
  const db = new SQL.Database();
  try {
    db.run('PRAGMA foreign_keys = ON;');
    db.run(schema);
  } catch (e) {
    db.close();
    return { ok: false, error: `Base de données invalide : ${message(e)}` };
  }
  try {
    const res = db.exec(query);
    const last = res[res.length - 1];
    return { ok: true, table: last ? { columns: last.columns, rows: last.values.map((r) => r.map(cell)) } : null };
  } catch (e) {
    return { ok: false, error: message(e) };
  } finally {
    db.close();
  }
}

function norm(v: Cell): Cell {
  return typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v;
}

const rowKey = (r: Cell[]) => JSON.stringify(r.map(norm));

export interface Comparison {
  equal: boolean;
  reason?: string;
}

/** Compare le résultat obtenu au résultat attendu (les noms de colonnes ne comptent pas). */
export function compareTables(actual: QueryTable | null, expected: QueryTable | null, ordered: boolean): Comparison {
  if (!expected) return { equal: actual === null };
  if (!actual) return { equal: false, reason: 'La requête ne renvoie aucun tableau de résultats.' };
  if (actual.columns.length !== expected.columns.length) {
    return { equal: false, reason: `Nombre de colonnes : ${actual.columns.length} au lieu de ${expected.columns.length}.` };
  }
  if (actual.rows.length !== expected.rows.length) {
    return { equal: false, reason: `Nombre de lignes : ${actual.rows.length} au lieu de ${expected.rows.length}.` };
  }
  const a = actual.rows.map(rowKey);
  const e = expected.rows.map(rowKey);
  if (ordered && a.every((k, i) => k === e[i])) return { equal: true };
  const sa = [...a].sort();
  const se = [...e].sort();
  const sameSet = sa.every((k, i) => k === se[i]);
  if (!ordered && sameSet) return { equal: true };
  if (ordered && sameSet) return { equal: false, reason: 'Les bonnes lignes, mais pas dans l’ordre demandé (pensez à ORDER BY).' };
  return { equal: false, reason: 'Les valeurs obtenues ne sont pas celles attendues.' };
}

/** Instructions CREATE TABLE d'un script (pour afficher le schéma à l'élève). */
export function extractSchema(script: string): string {
  return (script.match(/CREATE TABLE[\s\S]*?\);/gi) ?? []).join('\n\n');
}
