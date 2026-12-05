import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { buildBackup, emptyData, validateBackup } from '../src/db/backup';
import { db, exportAll, getMeta } from '../src/db/db';
import { replaceAll, setMeta } from '../src/db/write';
import { loadProgress, logError, markLessonRead, recordAttempt, updateError } from '../src/db/repo';
import type { Question } from '../src/types';

const question = { id: 'q-test', topicId: 't-test', kind: 'single' } as Question;

describe('stockage IndexedDB (Dexie)', () => {
  it('une réponse fausse est enregistrée et programmée en révision', async () => {
    const a = await recordAttempt({ question, correct: false, answer: ['b'], timeSec: 12.4 });
    expect(a.timeSec).toBe(12);
    expect(a.kind).toBe('qcm');
    expect(await db.attempts.count()).toBe(1);
    expect((await db.reviews.get('q-test'))?.box).toBe(1);
  });

  it('une réponse juste fait progresser la révision', async () => {
    await recordAttempt({ question, correct: true, answer: ['a'], timeSec: 5 });
    expect((await db.reviews.get('q-test'))?.box).toBe(2);
  });

  it('journal des erreurs : ajout puis qualification', async () => {
    const e = await logError({ topicId: 't-test', questionId: 'q-test', cause: 'concept' });
    await updateError(e, { cause: 'syntaxe', note: 'oubli des deux-points', resolved: true });
    const stored = await db.errors.get(e.id);
    expect(stored).toMatchObject({ cause: 'syntaxe', note: 'oubli des deux-points', resolved: true });
  });

  it('leçon lue, temps plafonné à 2 h', async () => {
    expect((await markLessonRead({ id: 'l-test', topicId: 't-test' }, 99_999)).timeSec).toBe(7200);
    expect((await loadProgress()).lessonReads).toHaveLength(1);
  });

  it('réglages', async () => {
    await setMeta('ecritsDate', '2027-03-16');
    expect(await getMeta('ecritsDate', '')).toBe('2027-03-16');
    expect(await getMeta('absent', 'défaut')).toBe('défaut');
  });

  it('export puis import : données identiques (tout ou rien)', async () => {
    const before = await exportAll();
    const check = validateBackup(JSON.parse(JSON.stringify(buildBackup(before, new Date().toISOString()))));
    expect(check.ok).toBe(true);
    await replaceAll(emptyData());
    expect(await db.attempts.count()).toBe(0);
    if (check.ok) await replaceAll(check.data);
    const sortKeys = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])])) : v;
    expect(sortKeys(await exportAll())).toEqual(sortKeys(before));
  });
});
