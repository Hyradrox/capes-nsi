/* Web Worker d'exécution Python (Pyodide).
 * Isolé de la page : aucun accès au DOM ni aux données de progression.
 * Une boucle infinie est arrêtée par la page (terminate) au bout du délai fixé.
 */
/* global importScripts, loadPyodide */

let ready = null;
let runExercise = null;

async function init(indexURL, harness) {
  importScripts(`${indexURL}pyodide.js`);
  const pyodide = await loadPyodide({ indexURL });
  pyodide.runPython(harness);
  runExercise = pyodide.globals.get('run_exercise');
  return pyodide;
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'run') return;
  try {
    if (!ready) ready = init(msg.indexURL, msg.harness);
    await ready;
  } catch (err) {
    ready = null;
    self.postMessage({
      type: 'fatal',
      id: msg.id,
      message: `Python n'a pas pu être chargé (connexion nécessaire la première fois). ${String(err && err.message ? err.message : err)}`,
    });
    return;
  }
  self.postMessage({ type: 'started', id: msg.id });
  try {
    const json = runExercise(msg.code, JSON.stringify(msg.tests));
    self.postMessage({ type: 'result', id: msg.id, result: JSON.parse(json) });
  } catch (err) {
    self.postMessage({ type: 'fatal', id: msg.id, message: String(err && err.message ? err.message : err) });
  }
};
