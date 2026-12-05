/** Synchronisation copie locale ↔ base en ligne, avec une base « en ligne » simulée en mémoire. */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { StoreName } from '../src/db/backup';
import { db } from '../src/db/db';
import { logError, markLessonRead, recordAttempt, updateError, deleteError } from '../src/db/repo';
import { putRecord, replaceAll, setMeta, setTracking, wipeLocal } from '../src/db/write';
import { emptyData } from '../src/db/backup';
import type { PulledRow } from '../src/cloud/mapping';
import { beginSession, PAGE_SIZE, pullAll, pushPending, RemoteError, shiftTime, syncOnce, type Cursor, type PushRow, type Remote } from '../src/cloud/sync';
import type { Question } from '../src/types';

/** Horodatage façon PostgreSQL (microsecondes, +00:00). */
function pgTime(n: number): string {
  return new Date(Date.UTC(2026, 11, 5, 10) + Math.floor(n / 1000)).toISOString().replace('Z', `${String(n % 1000).padStart(3, '0')}+00:00`);
}
function micros(t: string): number {
  const m = /\.(\d{3})(\d{3})?/.exec(t);
  return Date.parse(t.replace(/(\.\d{3})\d+/, '$1')) * 1000 + Number(m?.[2] ?? 0);
}

class MemoryRemote implements Remote {
  tables = new Map<StoreName, Map<string, { record: Record<string, unknown> | null; time: string }>>();
  clock = 0;
  pushes: { store: StoreName; rows: PushRow[] }[] = [];
  offline = false;
  reject: (store: StoreName, row: PushRow) => boolean = () => false;

  table(store: StoreName) {
    if (!this.tables.has(store)) this.tables.set(store, new Map());
    return this.tables.get(store)!;
  }

  /** Écriture faite par « un autre appareil ». */
  write(store: StoreName, key: string, record: Record<string, unknown> | null) {
    this.clock += 1;
    this.table(store).set(key, { record, time: pgTime(this.clock) });
  }

  async pull(store: StoreName, after: Cursor | null, limit: number): Promise<PulledRow[]> {
    if (this.offline) throw new RemoteError('network', 'Failed to fetch');
    const rows = [...this.table(store).entries()].map(([key, v]) => ({ key, record: v.record, serverTime: v.time }));
    const cmp = (a: { t: string; k: string }, b: { t: string; k: string }) => micros(a.t) - micros(b.t) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
    return rows
      .filter((r) => !after || cmp({ t: r.serverTime, k: r.key }, { t: after.time, k: after.key }) > 0)
      .sort((a, b) => cmp({ t: a.serverTime, k: a.key }, { t: b.serverTime, k: b.key }))
      .slice(0, limit)
      .map((r) => structuredClone(r));
  }

  async push(store: StoreName, rows: PushRow[]): Promise<void> {
    if (this.offline) throw new RemoteError('network', 'Failed to fetch');
    if (rows.some((r) => this.reject(store, r))) throw new RemoteError('rejected', 'new row violates check constraint');
    this.pushes.push({ store, rows: structuredClone(rows) });
    this.clock += 1; // même horodatage pour toute la transaction, comme now() dans PostgreSQL
    for (const r of rows) this.table(store).set(r.key, { record: structuredClone(r.record), time: pgTime(this.clock) });
  }
}

const question = { id: 'q1', topicId: 'algo', kind: 'single' } as Question;
const USER = '11111111-1111-1111-1111-111111111111';

beforeEach(async () => {
  setTracking(false);
  await wipeLocal();
});

describe('mode local', () => {
  it('sans connexion, rien n’est noté pour l’envoi', async () => {
    await recordAttempt({ question, correct: true, answer: ['a'], timeSec: 3 });
    expect(await db.outbox.count()).toBe(0);
  });
});

describe('première connexion', () => {
  it('les données déjà présentes sur l’appareil sont envoyées, sans perte', async () => {
    await recordAttempt({ question, correct: false, answer: ['b'], timeSec: 3 });
    await markLessonRead({ id: 'algo-1', topicId: 'algo' }, 60);
    await setMeta('ecritsDate', '2027-03-16');
    await setMeta('lastRoute', '/lecon/algo-1'); // réglage propre à l'appareil : pas envoyé
    const remote = new MemoryRemote();
    const r = await beginSession(USER, 'moi@example.org');
    expect(r).toEqual({ migrated: 4, wiped: false }); // tentative, révision, leçon lue, date des écrits
    await syncOnce(remote);
    expect(remote.table('attempts').size).toBe(1);
    expect(remote.table('reviews').get('q1')?.record).toMatchObject({ box: 1 });
    expect(remote.table('lessonReads').get('algo-1')?.record).toMatchObject({ topicId: 'algo' });
    expect([...remote.table('meta').keys()]).toEqual(['ecritsDate']);
    expect(await db.outbox.count()).toBe(0);
  });

  it('un autre compte sur le même appareil : la copie locale du précédent est effacée', async () => {
    await beginSession(USER, 'a@example.org');
    await recordAttempt({ question, correct: true, answer: ['a'], timeSec: 3 });
    const r = await beginSession('22222222-2222-2222-2222-222222222222', 'b@example.org');
    expect(r.wiped).toBe(true);
    expect(await db.attempts.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });
});

describe('aller-retour entre deux appareils', () => {
  it('reçoit les ajouts, modifications et suppressions faits ailleurs', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    remote.write('errors', 'e1', { id: 'e1', topicId: 'sd', at: '2026-12-01T08:00:00.000Z', cause: 'concept', resolved: false });
    remote.write('errors', 'e2', { id: 'e2', topicId: 'sd', at: '2026-12-01T08:05:00.000Z', cause: 'syntaxe', resolved: false });
    await syncOnce(remote);
    expect(await db.errors.count()).toBe(2);

    remote.write('errors', 'e1', { id: 'e1', topicId: 'sd', at: '2026-12-01T08:00:00.000Z', cause: 'preuve', resolved: true });
    remote.write('errors', 'e2', null);
    await syncOnce(remote);
    expect(await db.errors.get('e1')).toMatchObject({ cause: 'preuve', resolved: true });
    expect(await db.errors.get('e2')).toBeUndefined();
  });

  it('envoie les modifications locales, suppressions comprises', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    const e = await logError({ topicId: 'algo', cause: 'concept' });
    await updateError(e, { note: 'invariant oublié' });
    await syncOnce(remote);
    expect(remote.table('errors').get(e.id)?.record).toMatchObject({ note: 'invariant oublié' });

    await deleteError(e.id);
    await pushPending(remote);
    expect(remote.table('errors').get(e.id)?.record).toBeNull();
  });

  it('une modification locale en attente n’est pas écrasée par une version reçue', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    remote.offline = true;
    await setMeta('ecritsDate', '2027-04-01'); // faite hors ligne
    remote.offline = false;
    remote.write('meta', 'ecritsDate', { key: 'ecritsDate', value: '2027-03-16' }); // plus ancienne, venue d'ailleurs
    await pullAll(remote);
    expect((await db.meta.get('ecritsDate'))?.value).toBe('2027-04-01');
    await pushPending(remote);
    expect(remote.table('meta').get('ecritsDate')?.record).toEqual({ key: 'ecritsDate', value: '2027-04-01' });
  });

  it('hors ligne : rien n’est perdu, tout part au retour du réseau', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    remote.offline = true;
    await recordAttempt({ question, correct: false, answer: ['b'], timeSec: 4 }); // tentative + révision
    await expect(syncOnce(remote)).rejects.toMatchObject({ kind: 'network' });
    expect(await db.outbox.count()).toBe(2);
    remote.offline = false;
    await syncOnce(remote);
    expect(await db.outbox.count()).toBe(0);
    expect(remote.table('attempts').size).toBe(1);
  });

  it('lecture page par page sans rien sauter, même avec des horodatages identiques', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    const many: PushRow[] = Array.from({ length: PAGE_SIZE * 2 + 7 }, (_, i) => ({
      key: `a${String(i).padStart(4, '0')}`,
      record: { id: `a${String(i).padStart(4, '0')}`, questionId: 'q', topicId: 'algo', at: '2026-12-01T08:00:00.000Z', correct: true, answer: null, timeSec: 1 },
    }));
    await remote.push('attempts', many); // une seule transaction : même horodatage pour toutes les lignes
    await pullAll(remote);
    expect(await db.attempts.count()).toBe(PAGE_SIZE * 2 + 7);
    // Le curseur est enregistré : la synchronisation suivante ne relit que les dernières minutes.
    expect((await db.syncState.get('cursor:attempts'))?.value).toMatchObject({ key: many[many.length - 1].key });
  });

  it('une ligne refusée par la base ne bloque pas les autres', async () => {
    const remote = new MemoryRemote();
    remote.reject = (_s, row) => row.key === 'mauvaise';
    await beginSession(USER, 'moi@example.org');
    await putRecord('lessonReads', { lessonId: 'bonne', topicId: 'algo', readAt: '2026-12-01T08:00:00.000Z', timeSec: 10 });
    await putRecord('lessonReads', { lessonId: 'mauvaise', topicId: 'algo', readAt: '2026-12-01T08:00:00.000Z', timeSec: 10 });
    const r = await pushPending(remote);
    expect(r).toEqual({ pushed: 1, rejected: 1 });
    expect(remote.table('lessonReads').has('bonne')).toBe(true);
    expect(await db.outbox.count()).toBe(0);
  });

  it('import par remplacement : les éléments disparus sont supprimés en ligne', async () => {
    const remote = new MemoryRemote();
    await beginSession(USER, 'moi@example.org');
    await recordAttempt({ question, correct: true, answer: ['a'], timeSec: 4 });
    await syncOnce(remote);
    await replaceAll(emptyData());
    await pushPending(remote);
    expect([...remote.table('attempts').values()].every((v) => v.record === null)).toBe(true);
    expect([...remote.table('reviews').values()].every((v) => v.record === null)).toBe(true);
  });
});

describe('outils', () => {
  it('décale un horodatage PostgreSQL (microsecondes, fuseau)', () => {
    expect(shiftTime('2026-12-05T10:02:00.123456+00:00', -120_000)).toBe('2026-12-05T10:00:00.123Z');
    expect(shiftTime('2026-12-05T11:02:00+01:00', 0)).toBe('2026-12-05T10:02:00.000Z');
  });
});
