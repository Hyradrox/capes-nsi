// @ts-check
/** Mini-cadre de test exécuté dans le navigateur (aucune dépendance). */

/** @type {{suite: string, name: string, fn: () => unknown}[]} */
const tests = [];
let suite = '';

/** @param {string} name @param {() => void} fn */
export function describe(name, fn) {
  suite = name;
  fn();
  suite = '';
}

/** @param {string} name @param {() => unknown} fn */
export function it(name, fn) {
  tests.push({ suite, name, fn });
}

/** @param {unknown} cond @param {string} [message] */
export function assert(cond, message = 'assertion fausse') {
  if (!cond) throw new Error(message);
}

/** Égalité profonde par sérialisation JSON. @param {unknown} actual @param {unknown} expected @param {string} [message] */
export function eq(actual, expected, message) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${message ? `${message} : ` : ''}attendu ${e}, obtenu ${a}`);
}

/** Copie avec les clés d'objets triées (pour comparer sans dépendre de l'ordre des champs). @param {any} v @returns {any} */
export function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}

/** @param {() => unknown} fn @param {string} [message] */
export async function throws(fn, message = 'une exception était attendue') {
  try {
    await fn();
  } catch {
    return;
  }
  throw new Error(message);
}

/** Exécute tous les tests et écrit le rapport dans la page. */
export async function run() {
  const lines = [];
  let ok = 0;
  let ko = 0;
  const summary = document.getElementById('summary');
  const report = document.getElementById('report');
  for (const t of tests) {
    if (report) report.textContent = `${lines.join('\n')}\n… ${t.suite} › ${t.name}`;
    try {
      await t.fn();
      ok += 1;
      lines.push(`✓ ${t.suite} › ${t.name}`);
    } catch (e) {
      ko += 1;
      lines.push(`✗ ${t.suite} › ${t.name} : ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (report) report.textContent = lines.join('\n');
  if (summary) {
    summary.textContent = `${ok} réussi(s), ${ko} échoué(s) sur ${tests.length}`;
    summary.dataset.status = ko === 0 ? 'pass' : 'fail';
  }
  document.title = `${ko === 0 ? 'PASS' : 'FAIL'} ${ok}/${tests.length}`;
  // Exécution automatisée (tools/run_tests.py) : le rapport est renvoyé au serveur local.
  if (new URLSearchParams(location.search).has('rapport')) {
    const text = `${ko === 0 ? 'PASS' : 'FAIL'} ${ok}/${tests.length}\n${lines.join('\n')}\n`;
    await fetch('/__rapport-tests', { method: 'POST', body: text }).catch(() => {});
  }
}
