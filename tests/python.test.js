// @ts-check
/**
 * Exécution réelle de Python (Pyodide dans un Web Worker). Nécessite le réseau au premier passage :
 * ces tests ne s'exécutent qu'avec ?python=1 (python tools/run_tests.py --python).
 */
import { describe, it, eq, assert } from './harness.js';
import { runPython } from '../src/python/runner.js';
import { loadContent } from '../src/content.js';

describe('Python dans le navigateur (Pyodide)', () => {
  it('la correction d’un exercice réussit, le code de départ échoue', async () => {
    const c = await loadContent();
    const q = /** @type {any} */ (c.questionById.get('algo-ex01'));
    const good = await runPython(q.solution, q.tests);
    assert(good.status === 'ok', JSON.stringify(good));
    if (good.status === 'ok') eq(good.result.passed, true, JSON.stringify(good.result.results));
    const bad = await runPython(q.starter, q.tests);
    assert(bad.status === 'ok' && !bad.result.passed, 'le code de départ ne doit pas réussir');
  });

  it('toutes les corrections réussissent dans Pyodide', async () => {
    const c = await loadContent();
    for (const q of c.questions.filter((x) => x.kind === 'code')) {
      const r = await runPython(q.solution ?? '', q.tests ?? [], { timeoutMs: 20000 });
      assert(r.status === 'ok' && r.result.passed, `${q.id} : ${JSON.stringify(r)}`);
    }
  });

  it('erreur de syntaxe signalée', async () => {
    const r = await runPython('def f(:\n    pass', [{ name: 't', code: 'assert True' }]);
    assert(r.status === 'ok');
    if (r.status === 'ok') {
      eq(r.result.errorType, 'SyntaxError');
      eq(r.result.passed, false);
    }
  });

  it('print() est capturé et input() est refusé proprement', async () => {
    const r = await runPython('print("bonjour")\nx = input()', []);
    assert(r.status === 'ok');
    if (r.status === 'ok') {
      assert(r.result.stdout.includes('bonjour'), r.result.stdout);
      eq(r.result.errorType, 'RuntimeError');
    }
  });

  it('une boucle infinie est arrêtée, puis Python redémarre', async () => {
    const r = await runPython('while True:\n    pass', [], { timeoutMs: 2000 });
    eq(r.status, 'timeout');
    const again = await runPython('x = 1', [{ name: 't', code: 'assert x == 1' }]);
    assert(again.status === 'ok' && again.result.passed, JSON.stringify(again));
  });
});
