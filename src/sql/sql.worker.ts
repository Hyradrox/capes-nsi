/// <reference lib="webworker" />
/* Worker SQL : isole l'exécution des requêtes (une requête récursive infinie ne bloque pas la page). */
import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { execute } from './engine';

const sqlPromise = initSqlJs({ locateFile: () => wasmUrl });

self.onmessage = async (ev: MessageEvent<{ id: number; schema: string; queries: string[] }>) => {
  const { id, schema, queries } = ev.data;
  try {
    const SQL = await sqlPromise;
    self.postMessage({ id, results: queries.map((q) => execute(SQL, schema, q)) });
  } catch (e) {
    self.postMessage({ id, fatal: e instanceof Error ? e.message : String(e) });
  }
};
