import { describe, expect, it } from 'vitest';
import { BACKUP_SCHEMA, BACKUP_VERSION, buildBackup, emptyData, mergeData, validateBackup } from '../src/db/backup';
import type { AppData } from '../src/types';

const sample = (): AppData => ({
  ...emptyData(),
  attempts: [{ id: 'a1', questionId: 'q1', topicId: 't1', at: '2026-12-01T10:00:00.000Z', correct: true, answer: ['a'], timeSec: 12, kind: 'qcm' }],
  errors: [{ id: 'e1', questionId: 'q1', topicId: 't1', at: '2026-12-01T10:00:00.000Z', cause: 'concept', resolved: false, updatedAt: '2026-12-01T10:00:00.000Z' }],
  examSessions: [
    { id: 's1', examId: 'x', startedAt: '2026-12-01T08:00:00.000Z', answered: { q: 'fait' }, scores: { q: 1.5 }, phaseIndex: 0, phaseElapsedSec: 10, totalSec: 0, updatedAt: '2026-12-01T08:00:10.000Z' },
  ],
  lessonReads: [{ lessonId: 'l1', topicId: 't1', readAt: '2026-12-01T10:00:00.000Z', timeSec: 300 }],
  reviews: [{ questionId: 'q1', box: 1, dueAt: '2026-12-01T10:00:00.000Z' }],
  meta: [{ key: 'ecritsDate', value: '2027-03-16' }],
});

const file = (data: AppData) => JSON.parse(JSON.stringify(buildBackup(data, '2026-12-05T10:00:00.000Z')));

describe('export et import', () => {
  it('un export est relu à l’identique', () => {
    const f = file(sample());
    expect(f.schema).toBe(BACKUP_SCHEMA);
    expect(f.version).toBe(BACKUP_VERSION);
    const r = validateBackup(f);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toEqual(sample());
  });

  it('refuse ce qui n’est pas une sauvegarde de l’application', () => {
    for (const bad of [[], 'texte', null, { schema: 'autre', version: 1, data: {} }, { schema: BACKUP_SCHEMA, version: 99, data: {} }]) {
      expect(validateBackup(bad).ok).toBe(false);
    }
  });

  it('refuse le fichier entier au moindre enregistrement invalide', () => {
    const d = sample();
    (d.errors[0] as { cause: string }).cause = 'fatigue';
    const r = validateBackup(file(d));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toContain('cause');
  });

  it('refuse doublons, valeurs négatives, statuts inconnus, tables mal formées', () => {
    const d1 = sample();
    d1.attempts.push({ ...d1.attempts[0] });
    const d2 = sample();
    d2.attempts[0].timeSec = -3;
    const d3 = sample();
    (d3.examSessions[0].answered as Record<string, string>).q = 'presque';
    for (const d of [d1, d2, d3]) expect(validateBackup(file(d)).ok).toBe(false);
    expect(validateBackup({ schema: BACKUP_SCHEMA, version: BACKUP_VERSION, data: { attempts: 'pas une liste' } }).ok).toBe(false);
  });

  it('ignore les champs inconnus ; une table absente vaut une table vide', () => {
    const d = sample();
    (d.attempts[0] as unknown as Record<string, unknown>).pirate = '<script>';
    const r = validateBackup(file(d));
    expect(r.ok && 'pirate' in r.data.attempts[0]).toBe(false);
    const empty = validateBackup({ schema: BACKUP_SCHEMA, version: BACKUP_VERSION, data: {} });
    expect(empty.ok && empty.data.attempts).toEqual([]);
  });
});

describe('fusion PC ↔ téléphone', () => {
  it('union, le plus récent gagne, réglages locaux conservés', () => {
    const incoming = sample();
    incoming.attempts.push({ ...incoming.attempts[0], id: 'a2' });
    incoming.errors[0] = { ...incoming.errors[0], resolved: true, updatedAt: '2026-12-02T10:00:00.000Z' };
    incoming.meta[0] = { key: 'ecritsDate', value: '2030-01-01' };
    const merged = mergeData(sample(), incoming);
    expect(merged.attempts.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(merged.errors[0].resolved).toBe(true);
    expect(merged.meta[0].value).toBe('2027-03-16');
  });

  it('une version plus ancienne n’écrase pas une version récente', () => {
    const local = sample();
    local.errors[0] = { ...local.errors[0], resolved: true, updatedAt: '2026-12-03T10:00:00.000Z' };
    expect(mergeData(local, sample()).errors[0].resolved).toBe(true);
  });
});
