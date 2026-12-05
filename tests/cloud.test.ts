/**
 * Base en ligne : supabase/schema.sql exécuté dans un vrai PostgreSQL (PGlite), avec les rôles
 * et la fonction auth.uid() de Supabase reproduits. On vérifie les colonnes, la sécurité au niveau
 * des lignes (RLS), les contraintes, et l'aller-retour des données de l'application.
 */
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STORE_NAMES, type StoreName } from '../src/db/backup';
import { CLOUD_TABLES, COMMON_COLUMNS, fromRow, toRow } from '../src/cloud/mapping';
import { afterFilter, classify, pgQuote } from '../src/cloud/remote';

const A = '0a0a0a0a-0000-4000-8000-00000000000a';
const B = '0b0b0b0b-0000-4000-8000-00000000000b';
let pg: PGlite;

beforeAll(async () => {
  pg = new PGlite();
  // Ce que Supabase fournit déjà : rôles, schéma auth, table des comptes, auth.uid(), droits par défaut.
  await pg.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  await pg.exec(sql);
  await pg.exec(sql); // le script peut être relancé
}, 60_000);

afterAll(async () => {
  await pg?.close();
});

/** Exécute `fn` comme le ferait l'API de Supabase pour cet utilisateur (null : visiteur non connecté). */
function as<T>(sub: string | null, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return pg.transaction(async (tx) => {
    await tx.exec(`set local role ${sub ? 'authenticated' : 'anon'}`);
    if (sub) await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub]);
    return fn(tx);
  });
}

function insert(tx: Transaction, store: StoreName, row: Record<string, unknown>) {
  const t = CLOUD_TABLES[store];
  return tx.query(
    `insert into public.${t.table} select * from json_populate_record(null::public.${t.table}, $1::json)
     on conflict (user_id, ${t.key.column}) do update set deleted = excluded.deleted`,
    [JSON.stringify(row)],
  );
}

const SAMPLES: Record<StoreName, Record<string, unknown>> = {
  attempts: { id: 'a1', questionId: 'algo-ex01', topicId: 'algo', at: '2026-12-01T08:00:00.123Z', correct: false, answer: { code: 'def f():\n    return 1', tests: [true, false] }, timeSec: 12.5, kind: 'code' },
  errors: { id: 'e1', questionId: 'q1', topicId: 'sd', at: '2026-12-01T08:00:00.000Z', cause: 'complexité', note: 'boucle imbriquée', resolved: false, updatedAt: '2026-12-02T09:30:00.000Z' },
  examSessions: {
    id: 's1',
    examId: 'ecrit1-blanc-1',
    startedAt: '2026-12-01T08:00:00.000Z',
    answered: { q1: 'fait', q2: 'partiel' },
    scores: { q1: 2, q2: 0.5 },
    selfScore: 11.25,
    phaseIndex: 1,
    phaseElapsedSec: 600.5,
    totalSec: 4200,
    runningSince: '2026-12-01T09:10:00.000Z',
    updatedAt: '2026-12-01T09:10:00.000Z',
  },
  lessonReads: { lessonId: 'algo-1', topicId: 'algo', readAt: '2026-12-01T08:00:00.000Z', timeSec: 900, updatedAt: '2026-12-01T08:00:00.000Z' },
  reviews: { questionId: 'q1', box: 3, dueAt: '2026-12-09T08:00:00.000Z', updatedAt: '2026-12-01T08:00:00.000Z' },
  meta: { key: 'ecritsDate', value: '2027-03-16' },
};

describe('schéma de la base en ligne', () => {
  it('chaque table a exactement les colonnes prévues par src/cloud/mapping.ts, avec le bon type', async () => {
    for (const s of STORE_NAMES) {
      const t = CLOUD_TABLES[s];
      const { rows } = await pg.query<{ column_name: string; data_type: string }>(
        `select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1`,
        [t.table],
      );
      const actual = Object.fromEntries(rows.map((r) => [r.column_name, r.data_type]));
      const expected: Record<string, string> = { user_id: 'uuid', deleted: 'boolean', updated_at: 'timestamp with time zone' };
      for (const col of [t.key, ...t.cols]) expected[col.column] = col.type === 'timestamptz' ? 'timestamp with time zone' : col.type;
      expect(actual, t.table).toEqual(expected);
      expect(Object.keys(expected)).toEqual(expect.arrayContaining([...COMMON_COLUMNS]));
    }
  });

  it('la sécurité au niveau des lignes est active sur toutes les tables', async () => {
    const { rows } = await pg.query<{ tablename: string; rowsecurity: boolean }>(`select tablename, rowsecurity from pg_tables where schemaname = 'public'`);
    expect(rows).toHaveLength(STORE_NAMES.length);
    expect(rows.every((r) => r.rowsecurity)).toBe(true);
  });
});

describe('aller-retour application ↔ base', () => {
  it('chaque type de donnée revient identique', async () => {
    for (const s of STORE_NAMES) {
      const record = SAMPLES[s];
      const key = String(record[CLOUD_TABLES[s].key.field]);
      await as(A, (tx) => insert(tx, s, toRow(s, key, record, A)));
      const { rows } = await as(A, (tx) => tx.query<{ r: Record<string, unknown> }>(`select row_to_json(t) as r from public.${CLOUD_TABLES[s].table} t`));
      expect(rows).toHaveLength(1);
      const back = fromRow(s, rows[0].r);
      expect(back.key).toBe(key);
      expect(back.record, s).toEqual(record);
      expect(Date.parse(back.serverTime)).not.toBeNaN();
    }
  });

  it('une suppression est une ligne marquée supprimée', async () => {
    await as(A, (tx) => insert(tx, 'errors', toRow('errors', 'e1', null, A)));
    const { rows } = await as(A, (tx) => tx.query<{ r: Record<string, unknown> }>(`select row_to_json(t) as r from public.errors t where id = 'e1'`));
    expect(fromRow('errors', rows[0].r).record).toBeNull();
  });
});

describe('sécurité (RLS)', () => {
  it('un autre utilisateur ne voit pas, ne modifie pas et ne supprime pas mes lignes', async () => {
    const seen = await as(B, (tx) => tx.query(`select * from public.attempts`));
    expect(seen.rows).toHaveLength(0);
    const upd = await as(B, (tx) => tx.query(`update public.attempts set correct = true`));
    expect(upd.affectedRows ?? 0).toBe(0);
    const del = await as(B, (tx) => tx.query(`delete from public.attempts`));
    expect(del.affectedRows ?? 0).toBe(0);
    const mine = await as(A, (tx) => tx.query<{ correct: boolean }>(`select correct from public.attempts`));
    expect(mine.rows).toEqual([{ correct: false }]);
  });

  it('impossible d’écrire une ligne au nom d’un autre utilisateur', async () => {
    await expect(as(B, (tx) => insert(tx, 'reviews', toRow('reviews', 'q9', { questionId: 'q9', box: 1, dueAt: '2026-12-02T00:00:00.000Z' }, A)))).rejects.toThrow(/row-level security/);
  });

  it('un visiteur non connecté n’a accès à rien', async () => {
    for (const s of STORE_NAMES) {
      await expect(as(null, (tx) => tx.query(`select * from public.${CLOUD_TABLES[s].table}`))).rejects.toThrow(/permission denied/);
    }
  });

  it('updated_at est fixé par le serveur, pas par le client', async () => {
    const row = { ...toRow('lessonReads', 'algo-1', SAMPLES.lessonReads, A), updated_at: '2000-01-01T00:00:00Z' };
    await as(A, (tx) => insert(tx, 'lessonReads', row));
    const { rows } = await as(A, (tx) => tx.query<{ y: number }>(`select extract(year from updated_at)::int as y from public.lesson_reads`));
    expect(rows[0].y).toBeGreaterThan(2020);
  });
});

describe('contraintes', () => {
  it('refuse les valeurs hors domaine', async () => {
    await expect(as(A, (tx) => insert(tx, 'reviews', toRow('reviews', 'q7', { questionId: 'q7', box: 7, dueAt: '2026-12-02T00:00:00.000Z' }, A)))).rejects.toThrow(/check constraint/);
    await expect(as(A, (tx) => insert(tx, 'errors', toRow('errors', 'e7', { id: 'e7', topicId: 'sd', at: '2026-12-02T00:00:00.000Z', cause: 'autre', resolved: false }, A)))).rejects.toThrow(/check constraint/);
    await expect(as(A, (tx) => insert(tx, 'errors', toRow('errors', 'e8', { id: 'e8', topicId: 'sd', at: '2026-12-02T00:00:00.000Z', cause: 'concept', note: 'x'.repeat(5001), resolved: false }, A)))).rejects.toThrow(/check constraint/);
  });
});

describe('API REST (PostgREST)', () => {
  it('filtre « après le curseur » : valeurs entre guillemets, caractères spéciaux échappés', () => {
    expect(pgQuote('a"b\\c')).toBe('"a\\"b\\\\c"');
    expect(afterFilter('id', { time: '2026-12-05T10:00:00.123456+00:00', key: 'abc' })).toBe(
      'updated_at.gt."2026-12-05T10:00:00.123456+00:00",and(updated_at.eq."2026-12-05T10:00:00.123456+00:00",id.gt."abc")',
    );
  });

  it('classe les erreurs : réseau, session, données refusées, serveur', () => {
    expect(classify({ message: 'TypeError: Failed to fetch' }, 0).kind).toBe('network');
    expect(classify({ message: 'JWT expired', code: 'PGRST301' }, 401).kind).toBe('auth');
    expect(classify({ message: 'new row violates row-level security policy', code: '42501' }, 403).kind).toBe('auth');
    expect(classify({ message: 'violates check constraint', code: '23514' }, 400).kind).toBe('rejected');
    expect(classify({ message: 'Service Unavailable' }, 503).kind).toBe('server');
  });
});

describe('architecture', () => {
  it('aucune écriture directe dans la base locale en dehors de src/db/ et du moteur de synchronisation', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name)) files.push(p.replace(/\\/g, '/'));
      }
    };
    walk('src');
    const allowed = (f: string) => f.startsWith('src/db/') || f === 'src/cloud/sync.ts';
    const offenders = files
      .filter((f) => !allowed(f))
      .filter((f) => /\bdb\.(\w+\.(put|add|delete|update|bulkPut|bulkAdd|bulkDelete|clear|modify)\(|table\()/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('aucune clé secrète Supabase dans le code ni dans les fichiers de configuration', () => {
    const files = ['.env.example', '.env.e2e', '.env.e2e-auth', '.github/workflows/deploy.yml', 'src/cloud/client.ts'];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/sb_secret_[A-Za-z0-9]|service_role["']?\s*[:=]/);
  });
});
