// @ts-check
import { describe, it, eq, assert, sortKeys } from './harness.js';
import { useDatabase, put, get, getAll, remove, exportAll, replaceAll, getMeta, setMeta } from '../src/db/db.js';
import { recordAttempt, logError, updateError, markLessonRead, loadProgress } from '../src/db/repo.js';
import { buildBackup, validateBackup, emptyData } from '../src/db/backup.js';

/** Base jetable propre à cette exécution. */
export const TEST_DB = `capes-nsi-test-${Date.now()}`;

/** @type {any} */
const question = { id: 'q-test', topicId: 't-test', kind: 'single' };

describe('Stockage IndexedDB', () => {
  it('ouvre une base de test vide', async () => {
    await useDatabase(TEST_DB);
    const data = await exportAll();
    eq(data, emptyData());
  });

  it('écrit, lit, supprime', async () => {
    await put('meta', { key: 'k', value: 42 });
    eq(await getMeta('k', 0), 42);
    eq(await getMeta('absent', 'défaut'), 'défaut');
    await remove('meta', 'k');
    eq(await get('meta', 'k'), undefined);
  });

  it('une réponse fausse est enregistrée et programmée en révision', async () => {
    const a = await recordAttempt({ question, correct: false, answer: ['b'], timeSec: 12.4 });
    eq(a.timeSec, 12);
    eq(a.kind, 'qcm');
    const stored = await getAll('attempts');
    eq(stored.length, 1);
    const review = await get('reviews', 'q-test');
    eq(review.box, 1);
  });

  it('une réponse juste fait progresser la révision', async () => {
    await recordAttempt({ question, correct: true, answer: ['a'], timeSec: 5 });
    eq((await get('reviews', 'q-test')).box, 2);
  });

  it('journal des erreurs : ajout puis qualification', async () => {
    const e = await logError({ topicId: 't-test', questionId: 'q-test', cause: 'concept' });
    const e2 = await updateError(e, { cause: 'syntaxe', note: 'oubli des deux-points', resolved: true });
    const stored = await get('errors', e.id);
    eq(stored.cause, 'syntaxe');
    eq(stored.note, 'oubli des deux-points');
    eq(stored.resolved, true);
    assert(e2.updatedAt && e2.updatedAt >= e.at, 'date de modification');
  });

  it('leçon marquée lue, temps plafonné', async () => {
    const r = await markLessonRead({ id: 'l-test', topicId: 't-test' }, 99999);
    eq(r.timeSec, 7200);
    eq((await loadProgress()).lessonReads.length, 1);
  });

  it('export puis import : données identiques', async () => {
    await setMeta('ecritsDate', '2027-03-16');
    const before = await exportAll();
    const file = JSON.parse(JSON.stringify(buildBackup(before, new Date().toISOString())));
    const check = validateBackup(file);
    assert(check.ok, check.ok ? '' : check.errors.join(' | '));
    await replaceAll(emptyData());
    eq((await exportAll()).attempts.length, 0);
    if (check.ok) await replaceAll(check.data);
    const after = await exportAll();
    eq(sortKeys(after), sortKeys(before));
  });
});
