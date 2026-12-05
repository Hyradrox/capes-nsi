// @ts-check
/**
 * Pilote du Worker Python côté page : chargement paresseux de Pyodide,
 * délai maximal par exécution, redémarrage du Worker après une boucle infinie.
 */
import { PYODIDE_URL, PYTHON_TIMEOUT_MS } from '../config.js';
import { loadHarness } from '../content.js';

/**
 * @typedef {{name: string, ok: boolean, message?: string}} TestResult
 * @typedef {{passed: boolean, error: string|null, errorType: string|null, results: TestResult[], stdout: string}} RunResult
 * @typedef {{status: 'ok', result: RunResult} | {status: 'timeout'} | {status: 'fatal', message: string}} RunOutcome
 */

/** @type {Worker | null} */
let worker = null;
let nextId = 0;
/** @type {Promise<string> | null} */
let harnessPromise = null;

function reset() {
  worker?.terminate();
  worker = null;
}

/** Le Worker est-il déjà prêt (Python chargé) ? */
export function isPythonWarm() {
  return worker !== null;
}

/**
 * @param {string} code
 * @param {{name: string, code: string}[]} tests
 * @param {{onStatus?: (s: 'loading'|'running') => void, timeoutMs?: number}} [opts]
 * @returns {Promise<RunOutcome>}
 */
export async function runPython(code, tests, opts = {}) {
  const { onStatus, timeoutMs = PYTHON_TIMEOUT_MS } = opts;
  if (!harnessPromise) harnessPromise = loadHarness().catch((e) => {
    harnessPromise = null;
    throw e;
  });
  const harness = await harnessPromise;
  if (!worker) worker = new Worker(new URL('./worker.js', import.meta.url));
  const w = worker;
  const id = ++nextId;
  onStatus?.('loading');
  return new Promise((resolve) => {
    /** @type {ReturnType<typeof setTimeout>} */
    let timer = setTimeout(() => {
      reset();
      resolve({ status: 'fatal', message: 'Le chargement de Python a pris trop de temps. Vérifiez la connexion et réessayez.' });
    }, 180_000);
    w.onmessage = (ev) => {
      const m = ev.data;
      if (!m || m.id !== id) return;
      if (m.type === 'started') {
        clearTimeout(timer);
        onStatus?.('running');
        timer = setTimeout(() => {
          reset();
          resolve({ status: 'timeout' });
        }, timeoutMs);
      } else if (m.type === 'result') {
        clearTimeout(timer);
        resolve({ status: 'ok', result: m.result });
      } else if (m.type === 'fatal') {
        clearTimeout(timer);
        reset();
        resolve({ status: 'fatal', message: m.message });
      }
    };
    w.onerror = (e) => {
      clearTimeout(timer);
      reset();
      resolve({ status: 'fatal', message: e.message || 'Erreur du Worker Python.' });
    };
    w.postMessage({ type: 'run', id, code, tests, indexURL: PYODIDE_URL, harness });
  });
}
