import { SQL_TIMEOUT_MS } from '../config';
import type { QueryOutcome } from './engine';

export type SqlRunOutcome = { status: 'ok'; results: QueryOutcome[] } | { status: 'timeout' } | { status: 'fatal'; message: string };

let worker: Worker | null = null;
let nextId = 0;

function reset() {
  worker?.terminate();
  worker = null;
}

/** Exécute chaque requête sur une base neuve créée par `schema`, dans un Worker, avec un délai maximal. */
export function runSql(schema: string, queries: string[], timeoutMs = SQL_TIMEOUT_MS): Promise<SqlRunOutcome> {
  if (!worker) worker = new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  const id = ++nextId;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      reset();
      resolve({ status: 'timeout' });
    }, timeoutMs + 10_000);
    w.onmessage = (ev: MessageEvent<{ id: number; results?: QueryOutcome[]; fatal?: string }>) => {
      if (ev.data.id !== id) return;
      clearTimeout(timer);
      if (ev.data.results) resolve({ status: 'ok', results: ev.data.results });
      else {
        reset();
        resolve({ status: 'fatal', message: ev.data.fatal ?? 'Erreur SQL.' });
      }
    };
    w.onerror = (e) => {
      clearTimeout(timer);
      reset();
      resolve({ status: 'fatal', message: e.message || 'Erreur du Worker SQL.' });
    };
    w.postMessage({ id, schema, queries });
  });
}
