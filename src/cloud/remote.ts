/** Implémentation de `Remote` (src/cloud/sync.ts) avec Supabase : API REST de PostgreSQL (PostgREST). */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { StoreName } from '../db/backup';
import { CLOUD_TABLES, fromRow, toRow, type CloudRow } from './mapping';
import { RemoteError, type Cursor, type PushRow, type Remote } from './sync';

interface PgError {
  message: string;
  code?: string;
}

/** Valeur entre guillemets pour un filtre `or=(...)` de PostgREST. */
export function pgQuote(v: string): string {
  return `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Filtre « strictement après le curseur » : (updated_at, clé) > (time, key). */
export function afterFilter(keyColumn: string, after: Cursor): string {
  const t = pgQuote(after.time);
  return `updated_at.gt.${t},and(updated_at.eq.${t},${keyColumn}.gt.${pgQuote(after.key)})`;
}

export function classify(error: PgError, status: number): RemoteError {
  const code = error.code ?? '';
  if (status === 0 || /fetch|network|load failed/i.test(error.message)) return new RemoteError('network', error.message);
  if (status === 401 || status === 403 || code === '42501' || code.startsWith('PGRST3')) return new RemoteError('auth', error.message);
  if (status === 400 || status === 409 || status === 413 || status === 422 || code.startsWith('22') || code.startsWith('23')) {
    return new RemoteError('rejected', error.message);
  }
  return new RemoteError('server', error.message);
}

export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  return {
    async pull(store: StoreName, after: Cursor | null, limit: number) {
      const t = CLOUD_TABLES[store];
      let q = client
        .from(t.table)
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: true })
        .order(t.key.column, { ascending: true })
        .limit(limit);
      if (after) q = q.or(afterFilter(t.key.column, after));
      const { data, error, status } = await q;
      if (error) throw classify(error, status);
      return ((data ?? []) as CloudRow[]).map((row) => fromRow(store, row));
    },

    async push(store: StoreName, rows: PushRow[]) {
      if (!rows.length) return;
      const t = CLOUD_TABLES[store];
      const payload = rows.map((r) => toRow(store, r.key, r.record, userId));
      const { error, status } = await client.from(t.table).upsert(payload, { onConflict: `user_id,${t.key.column}` });
      if (error) throw classify(error, status);
    },
  };
}
