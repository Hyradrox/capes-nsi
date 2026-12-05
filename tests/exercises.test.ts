/**
 * Chaque exercice est exécuté pour de vrai :
 * - Python avec Pyodide (même banc de test que le navigateur) : la correction passe, le code de départ échoue ;
 * - SQL avec sql.js (même moteur que le navigateur) : la correction donne un résultat, le code de départ un autre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPyodide } from 'pyodide';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import harness from '../src/python/harness.py?raw';
import { buildContent } from '../src/content/data';
import { compareTables, execute, extractSchema } from '../src/sql/engine';

const content = buildContent();
const pythonExercises = content.questions.filter((q) => q.kind === 'code');
const sqlExercises = content.questions.filter((q) => q.kind === 'sql');

type RunExercise = (code: string, testsJson: string) => string;
let runExercise: RunExercise;
let SQL: SqlJsStatic;

beforeAll(async () => {
  const py = await loadPyodide();
  py.runPython(harness);
  runExercise = py.globals.get('run_exercise') as RunExercise;
  SQL = await initSqlJs();
});

const run = (code: string, tests: unknown) => JSON.parse(runExercise(code, JSON.stringify(tests))) as { passed: boolean; error: string | null; errorType: string | null; results: { name: string; ok: boolean; message?: string }[]; stdout: string };

describe('banc de test Python', () => {
  it('capture print(), refuse input(), signale les erreurs de syntaxe', () => {
    const r = run('print("bonjour")\nx = input()', []);
    expect(r.stdout).toContain('bonjour');
    expect(r.errorType).toBe('RuntimeError');
    expect(run('def f(:\n    pass', [{ name: 't', code: 'assert True' }]).errorType).toBe('SyntaxError');
  });

  it('un test qui échoue donne son message', () => {
    const r = run('x = 1', [{ name: 'valeur', code: 'assert x == 2, "x devrait valoir 2"' }]);
    expect(r.passed).toBe(false);
    expect(r.results[0]).toEqual({ name: 'valeur', ok: false, message: 'x devrait valoir 2' });
  });
});

describe.each(pythonExercises.map((q) => [q.id, q] as const))('exercice Python %s', (_id, q) => {
  it('la correction passe tous les tests', () => {
    const r = run(q.solution ?? '', q.tests ?? []);
    expect(r.error, r.error ?? '').toBeNull();
    expect(r.results.filter((t) => !t.ok), JSON.stringify(r.results)).toEqual([]);
    expect(r.passed).toBe(true);
  });

  it('le code de départ ne passe pas', () => {
    expect(run(q.starter ?? '', q.tests ?? []).passed).toBe(false);
  });
});

describe('moteur SQL', () => {
  const schema = content.sqlDatabases.mediatheque;

  it('la base d’exercices se crée sans erreur et respecte les clés étrangères', () => {
    const r = execute(SQL, schema, 'SELECT COUNT(*) FROM Livre;');
    expect(r).toEqual({ ok: true, table: { columns: ['COUNT(*)'], rows: [[9]] } });
    const fk = execute(SQL, schema, "INSERT INTO Emprunt VALUES (99, 'inconnu', 1, '2026-12-01', NULL);");
    expect(fk.ok).toBe(false);
  });

  it('extrait le schéma et signale les erreurs de syntaxe', () => {
    expect(extractSchema(schema)).toContain('CREATE TABLE Emprunt');
    expect(extractSchema(schema)).not.toContain('INSERT');
    const bad = execute(SQL, schema, 'SELEC titre FROM Livre');
    expect(bad.ok).toBe(false);
  });

  it('comparaison : ordre, colonnes, flottants', () => {
    const t = (rows: (string | number | null)[][], cols = ['a']) => ({ columns: cols, rows });
    expect(compareTables(t([[1], [2]]), t([[2], [1]]), false).equal).toBe(true);
    expect(compareTables(t([[1], [2]]), t([[2], [1]]), true)).toEqual({ equal: false, reason: 'Les bonnes lignes, mais pas dans l’ordre demandé (pensez à ORDER BY).' });
    expect(compareTables(t([[1, 2]], ['a', 'b']), t([[1]]), false).equal).toBe(false);
    expect(compareTables(t([[0.1 + 0.2]]), t([[0.3]]), false).equal).toBe(true);
    expect(compareTables(null, t([[1]]), false).equal).toBe(false);
  });
});

describe.each(sqlExercises.map((q) => [q.id, q] as const))('exercice SQL %s', (_id, q) => {
  const schema = content.sqlDatabases[q.database ?? ''];

  it('la correction s’exécute et renvoie des lignes', () => {
    const r = execute(SQL, schema, q.solution ?? '');
    expect(r.ok, r.ok ? '' : r.error).toBe(true);
    if (r.ok) expect(r.table?.rows.length).toBeGreaterThan(0);
  });

  it('le code de départ s’exécute mais ne donne pas le résultat attendu', () => {
    const expected = execute(SQL, schema, q.solution ?? '');
    const starter = execute(SQL, schema, q.starter ?? '');
    expect(starter.ok).toBe(true);
    if (starter.ok && expected.ok) expect(compareTables(starter.table, expected.table, q.ordered === true).equal).toBe(false);
  });
});

describe('résultats attendus des exercices SQL', () => {
  const schema = content.sqlDatabases.mediatheque;
  const rows = (id: string) => {
    const r = execute(SQL, schema, content.questionById.get(id)?.solution ?? '');
    return r.ok ? r.table?.rows : r.error;
  };

  it('sélection et tri', () => {
    expect(rows('bdd-sql01')).toEqual([
      ['L’Amant'.replace('’', "'"), 1984],
      ['Le Deuxième Sexe', 1949],
      ['La Peste', 1947],
      ["L'Étranger", 1942],
    ]);
  });

  it('regroupement : Durand et Martin (3), Bernard (2)', () => {
    expect(rows('bdd-sql03')).toEqual([
      ['Durand', 'Inès', 3],
      ['Martin', 'Alice', 3],
      ['Bernard', 'Hugo', 2],
    ]);
  });

  it('jointure externe : un adhérent sans emprunt en cours compte 0', () => {
    expect(rows('bdd-sql05')).toEqual(
      expect.arrayContaining([
        ['Martin', 'Alice', 1],
        ['Bernard', 'Hugo', 0],
        ['Durand', 'Inès', 2],
      ]),
    );
  });
});
