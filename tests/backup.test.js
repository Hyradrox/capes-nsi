// @ts-check
import { describe, it, eq, assert } from './harness.js';
import { buildBackup, validateBackup, mergeData, emptyData, BACKUP_SCHEMA, BACKUP_VERSION } from '../src/db/backup.js';

const sample = () => ({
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

describe('Sauvegarde : export et import', () => {
  it('un export est relu à l’identique', () => {
    const data = /** @type {any} */ (sample());
    const file = JSON.parse(JSON.stringify(buildBackup(data, '2026-12-05T10:00:00.000Z')));
    eq(file.schema, BACKUP_SCHEMA);
    eq(file.version, BACKUP_VERSION);
    const r = validateBackup(file);
    assert(r.ok, r.ok ? '' : r.errors.join(' | '));
    if (r.ok) eq(r.data, data);
  });

  it('refuse ce qui n’est pas un objet', () => {
    eq(validateBackup([]).ok, false);
    eq(validateBackup('texte').ok, false);
    eq(validateBackup(null).ok, false);
  });

  it('refuse un autre schéma ou une autre version', () => {
    eq(validateBackup({ schema: 'autre', version: 1, data: {} }).ok, false);
    eq(validateBackup({ schema: BACKUP_SCHEMA, version: 99, data: {} }).ok, false);
  });

  it('refuse le fichier entier au moindre enregistrement invalide', () => {
    const data = /** @type {any} */ (sample());
    data.errors[0].cause = 'fatigue';
    const r = validateBackup(buildBackup(data, '2026-12-05T10:00:00.000Z'));
    assert(!r.ok, 'cause inconnue acceptée');
    if (!r.ok) assert(r.errors[0].includes('cause'), r.errors[0]);
  });

  it('refuse les identifiants en double et les types incorrects', () => {
    const data = /** @type {any} */ (sample());
    data.attempts.push({ ...data.attempts[0] });
    eq(validateBackup(buildBackup(data, '2026-12-05T10:00:00.000Z')).ok, false);
    const d2 = /** @type {any} */ (sample());
    d2.attempts[0].timeSec = -3;
    eq(validateBackup(buildBackup(d2, '2026-12-05T10:00:00.000Z')).ok, false);
    const d3 = /** @type {any} */ (sample());
    d3.examSessions[0].answered.q = 'presque';
    eq(validateBackup(buildBackup(d3, '2026-12-05T10:00:00.000Z')).ok, false);
    eq(validateBackup({ schema: BACKUP_SCHEMA, version: BACKUP_VERSION, data: { attempts: 'pas une liste' } }).ok, false);
  });

  it('ignore les champs inconnus', () => {
    const data = /** @type {any} */ (sample());
    data.attempts[0].pirate = '<script>';
    const r = validateBackup(buildBackup(data, '2026-12-05T10:00:00.000Z'));
    assert(r.ok);
    if (r.ok) assert(!('pirate' in r.data.attempts[0]), 'champ inconnu conservé');
  });

  it('une table absente est considérée comme vide', () => {
    const r = validateBackup({ schema: BACKUP_SCHEMA, version: BACKUP_VERSION, data: {} });
    assert(r.ok);
    if (r.ok) eq(r.data.attempts, []);
  });
});

describe('Sauvegarde : fusion PC ↔ téléphone', () => {
  it('union des enregistrements, le plus récent gagne, réglages locaux conservés', () => {
    const local = /** @type {any} */ (sample());
    const incoming = /** @type {any} */ (sample());
    incoming.attempts.push({ ...incoming.attempts[0], id: 'a2' });
    incoming.errors[0] = { ...incoming.errors[0], resolved: true, updatedAt: '2026-12-02T10:00:00.000Z' };
    incoming.meta[0] = { key: 'ecritsDate', value: '2030-01-01' };
    const merged = mergeData(local, incoming);
    eq(merged.attempts.map((a) => a.id), ['a1', 'a2']);
    eq(merged.errors[0].resolved, true);
    eq(merged.meta[0].value, '2027-03-16');
  });

  it('une version plus ancienne n’écrase pas une version récente', () => {
    const local = /** @type {any} */ (sample());
    local.errors[0] = { ...local.errors[0], resolved: true, updatedAt: '2026-12-03T10:00:00.000Z' };
    const incoming = /** @type {any} */ (sample());
    eq(mergeData(local, incoming).errors[0].resolved, true);
  });
});
