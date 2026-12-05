/**
 * Pilote du Worker Python (public/pyodide-worker.js) : chargement paresseux de Pyodide (servi avec
 * le site, dossier pyodide/), délai maximal par exécution, redémarrage après une boucle infinie.
 */
import harness from './harness.py?raw';
import { PYTHON_TIMEOUT_MS } from '../config';
import type { CodeTest } from '../types';

export interface TestResult {
  name: string;
  ok: boolean;
  message?: string;
}

export interface RunResult {
  passed: boolean;
  error: string | null;
  errorType: string | null;
  results: TestResult[];
  stdout: string;
}

export type RunOutcome = { status: 'ok'; result: RunResult } | { status: 'timeout' } | { status: 'fatal'; message: string };

let worker: Worker | null = null;
let nextId = 0;

function reset() {
  worker?.terminate();
  worker = null;
}

export function runPython(
  code: string,
  tests: CodeTest[],
  opts: { onStatus?: (s: 'loading' | 'running') => void; timeoutMs?: number } = {},
): Promise<RunOutcome> {
  const { onStatus, timeoutMs = PYTHON_TIMEOUT_MS } = opts;
  if (!worker) worker = new Worker(new URL('pyodide-worker.js', document.baseURI));
  const w = worker;
  const id = ++nextId;
  onStatus?.('loading');
  return new Promise((resolve) => {
    let timer = setTimeout(() => {
      reset();
      resolve({ status: 'fatal', message: 'Le chargement de Python a pris trop de temps. Vérifiez la connexion et réessayez.' });
    }, 180_000);
    w.onmessage = (ev: MessageEvent) => {
      const m = ev.data as { id: number; type: string; result?: RunResult; message?: string };
      if (!m || m.id !== id) return;
      if (m.type === 'started') {
        clearTimeout(timer);
        onStatus?.('running');
        timer = setTimeout(() => {
          reset();
          resolve({ status: 'timeout' });
        }, timeoutMs);
      } else if (m.type === 'result' && m.result) {
        clearTimeout(timer);
        resolve({ status: 'ok', result: m.result });
      } else if (m.type === 'fatal') {
        clearTimeout(timer);
        reset();
        resolve({ status: 'fatal', message: m.message ?? 'Erreur de Python.' });
      }
    };
    w.onerror = (e) => {
      clearTimeout(timer);
      reset();
      resolve({ status: 'fatal', message: e.message || 'Erreur du Worker Python.' });
    };
    w.postMessage({ type: 'run', id, code, tests, indexURL: new URL('pyodide/', document.baseURI).href, harness });
  });
}

/** Télécharge Python à l'avance (pour pouvoir faire les exercices hors ligne ensuite). */
export async function preloadPython(): Promise<boolean> {
  const r = await runPython('pass', [], { timeoutMs: 30_000 });
  return r.status === 'ok';
}
