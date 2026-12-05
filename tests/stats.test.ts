import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  dailyActivity,
  daysUntil,
  dueReviews,
  examCompletion,
  examScore,
  filterErrors,
  finishSession,
  frequentErrors,
  globalMastery,
  lastAttempts,
  lastDays,
  masteryByTopic,
  masteryTimeline,
  newSession,
  nextPhase,
  pauseSession,
  percent,
  phaseElapsedSec,
  resumeSession,
  sessionTotalSec,
  sortErrorsByFrequency,
  timeSpent,
  updateReview,
} from '../src/stats/stats';
import type { Attempt, ErrorEntry, Exam, Question, Topic } from '../src/types';

const att = (p: Partial<Attempt>): Attempt => ({ id: Math.random().toString(36), questionId: 'q1', topicId: 't1', at: '2026-12-01T10:00:00.000Z', correct: true, answer: null, timeSec: 10, ...p });
const err = (p: Partial<ErrorEntry>): ErrorEntry => ({ id: Math.random().toString(36), topicId: 't1', at: '2026-12-01T10:00:00.000Z', cause: 'concept', resolved: false, ...p });

const topics = [
  { id: 't1', title: 'T1', order: 1, priority: 'haute' },
  { id: 't2', title: 'T2', order: 2, priority: 'basse' },
] as Topic[];
const questions = [
  { id: 'q1', topicId: 't1', kind: 'single' },
  { id: 'q2', topicId: 't1', kind: 'single' },
  { id: 'q3', topicId: 't1', kind: 'code' },
  { id: 'q4', topicId: 't2', kind: 'multiple' },
] as Question[];
const exam = {
  id: 'e1',
  phases: [
    { label: 'Préparation', min: 10 },
    { label: 'Exposé', min: 5 },
  ],
  parts: [
    { id: 'p1', title: 'P1', questions: [{ id: 'a', points: 4 }, { id: 'b', points: 6 }] },
    { id: 'p2', title: 'P2', questions: [{ id: 'c', points: 10 }] },
  ],
} as unknown as Exam;

describe('maîtrise', () => {
  it('pourcentage arrondi, 0 si total nul', () => {
    expect([percent(1, 3), percent(2, 3), percent(5, 0)]).toEqual([33, 67, 0]);
  });

  it('dernière tentative par question, examens ignorés', () => {
    const last = lastAttempts([
      att({ at: '2026-12-01T10:00:00.000Z', correct: true }),
      att({ at: '2026-12-02T10:00:00.000Z', correct: false }),
      att({ at: '2026-12-03T10:00:00.000Z', correct: true, examSessionId: 's1' }),
    ]);
    expect(last.get('q1')?.correct).toBe(false);
  });

  it('questions réussies à la dernière tentative / toutes les questions du thème', () => {
    const m = masteryByTopic(topics, questions, [
      att({ questionId: 'q1', correct: true }),
      att({ questionId: 'q2', correct: true, at: '2026-12-01T09:00:00.000Z' }),
      att({ questionId: 'q2', correct: false, at: '2026-12-01T11:00:00.000Z' }),
    ]);
    expect(m.get('t1')).toEqual({ topicId: 't1', total: 3, attempted: 2, mastered: 1, pct: 33 });
    expect(m.get('t2')).toEqual({ topicId: 't2', total: 1, attempted: 0, mastered: 0, pct: 0 });
  });

  it('une question ratée puis réussie redevient maîtrisée', () => {
    const m = masteryByTopic(topics, questions, [
      att({ questionId: 'q4', topicId: 't2', correct: false, at: '2026-12-01T09:00:00.000Z' }),
      att({ questionId: 'q4', topicId: 't2', correct: true, at: '2026-12-01T10:00:00.000Z' }),
    ]);
    expect(m.get('t2')?.pct).toBe(100);
  });

  it('maîtrise globale', () => {
    const m = masteryByTopic(topics, questions, [att({ questionId: 'q1' }), att({ questionId: 'q4', topicId: 't2' })]);
    expect(globalMastery(m)).toEqual({ total: 4, mastered: 2, attempted: 2, pct: 50 });
  });
});

describe('examens blancs', () => {
  it('complétion = « fait » + « partiel » / questions', () => {
    expect(examCompletion(exam, { answered: { a: 'fait', b: 'partiel', c: 'non-fait' } })).toEqual({ done: 2, total: 3, pct: 67 });
    expect(examCompletion(exam, { answered: {} }).pct).toBe(0);
  });

  it('note estimée bornée au barème, ramenée sur 20', () => {
    expect(examScore(exam, { scores: { a: 4, b: 9, c: -2 } })).toEqual({ points: 10, max: 20, graded: 3, total: 3, sur20: 10 });
  });

  it('chronomètre : pause, reprise, phase suivante, fin', () => {
    const t0 = Date.parse('2026-12-01T08:00:00.000Z');
    let s = newSession(exam, 's1', new Date(t0).toISOString());
    expect(Math.round(phaseElapsedSec(s, t0 + 60_000))).toBe(60);
    s = pauseSession(s, t0 + 60_000);
    expect(s.runningSince).toBeUndefined();
    expect(Math.round(phaseElapsedSec(s, t0 + 600_000))).toBe(60);
    s = resumeSession(s, t0 + 600_000);
    expect(Math.round(phaseElapsedSec(s, t0 + 630_000))).toBe(90);
    s = nextPhase(s, exam, t0 + 630_000);
    expect(s.phaseIndex).toBe(1);
    expect(Math.round(s.totalSec)).toBe(90);
    expect(Math.round(sessionTotalSec(s, t0 + 650_000))).toBe(110);
    s = finishSession(s, t0 + 650_000);
    expect(s.endedAt).toBeTruthy();
    expect(Math.round(sessionTotalSec(s, t0 + 999_999))).toBe(110);
  });

  it('pas de phase au-delà de la dernière', () => {
    const t0 = Date.now();
    const s = nextPhase(newSession(exam, 's2', new Date(t0).toISOString()), exam, t0 + 1000);
    expect(nextPhase(s, exam, t0 + 2000).phaseIndex).toBe(1);
  });
});

describe('journal des erreurs', () => {
  const errors = [
    err({ topicId: 'a', cause: 'concept', at: '2026-12-01T10:00:00.000Z' }),
    err({ topicId: 'a', cause: 'concept', at: '2026-12-02T10:00:00.000Z' }),
    err({ topicId: 'a', cause: 'syntaxe', at: '2026-12-03T10:00:00.000Z' }),
    err({ topicId: 'b', cause: 'temps', at: '2026-12-04T10:00:00.000Z' }),
    err({ topicId: 'b', cause: 'temps', at: '2026-12-05T10:00:00.000Z', resolved: true }),
  ];

  it('groupes par notion puis cause, non résolues, triés par nombre', () => {
    const g = frequentErrors(errors);
    expect(g.map((x) => [x.topicId, x.count])).toEqual([
      ['a', 3],
      ['b', 1],
    ]);
    expect(g[0].causes).toEqual([
      { cause: 'concept', count: 2 },
      { cause: 'syntaxe', count: 1 },
    ]);
  });

  it('filtres et tri par fréquence', () => {
    expect(filterErrors(errors)).toHaveLength(4);
    expect(filterErrors(errors, { status: 'resolved' })).toHaveLength(1);
    expect(filterErrors(errors, { status: 'all', topicId: 'b' })).toHaveLength(2);
    expect(sortErrorsByFrequency(filterErrors(errors)).map((e) => `${e.topicId}/${e.cause}`)).toEqual(['a/concept', 'a/concept', 'b/temps', 'a/syntaxe']);
  });
});

describe('temps et courbes', () => {
  it('temps passé par activité', () => {
    const t = timeSpent(
      {
        attempts: [att({ timeSec: 30 }), att({ timeSec: 100, kind: 'code' }), att({ timeSec: 40, kind: 'sql' }), att({ timeSec: 50, examSessionId: 'x' })],
        lessonReads: [{ lessonId: 'l', topicId: 't1', readAt: '2026-12-01T10:00:00.000Z', timeSec: 300 }],
        examSessions: [{ totalSec: 600, phaseElapsedSec: 0 } as never],
      },
      Date.now(),
    );
    expect(t).toEqual({ qcm: 30, code: 140, lessons: 300, exams: 600, total: 1070 });
  });

  it('jours, activité quotidienne et courbe de maîtrise', () => {
    const now = new Date(2026, 11, 5, 15, 0).getTime();
    expect(lastDays(3, now).map((d) => d.key)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect(
      dailyActivity([att({ at: new Date(2026, 11, 5, 9).toISOString() }), att({ at: new Date(2026, 11, 5, 10).toISOString(), correct: false })], 2, now),
    ).toEqual([
      { day: '2026-12-04', count: 0, correct: 0 },
      { day: '2026-12-05', count: 2, correct: 1 },
    ]);
    const tl = masteryTimeline(
      questions,
      [
        att({ questionId: 'q1', at: new Date(2026, 11, 4, 9).toISOString(), correct: true }),
        att({ questionId: 'q2', at: new Date(2026, 11, 5, 9).toISOString(), correct: true }),
        att({ questionId: 'q1', at: new Date(2026, 11, 5, 10).toISOString(), correct: false }),
      ],
      3,
      now,
    );
    expect(tl.map((p) => p.pct)).toEqual([0, 25, 25]);
  });

  it('jours restants avant une date', () => {
    const now = new Date(2026, 11, 5, 23, 30).getTime();
    expect(daysUntil('2026-12-06', now)).toBe(1);
    expect(daysUntil('2026-12-05', now)).toBe(0);
    expect(daysUntil('2027-03-16', now)).toBe(101);
    expect(daysUntil('pas une date', now)).toBeNull();
  });
});

describe('répétition espacée (Leitner)', () => {
  const now = Date.parse('2026-12-01T10:00:00.000Z');

  it('une erreur place la question en boîte 1, à revoir tout de suite', () => {
    expect(updateReview(undefined, 'q1', false, now)).toEqual({
      action: 'put',
      review: { questionId: 'q1', box: 1, dueAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString() },
    });
  });

  it('une réussite sans erreur passée ne crée rien ; en boîte 5, la question sort', () => {
    expect(updateReview(undefined, 'q1', true, now).action).toBe('none');
    expect(updateReview({ questionId: 'q1', box: 5, dueAt: '' }, 'q1', true, now).action).toBe('delete');
  });

  it('une réussite fait monter d’une boîte avec un intervalle croissant', () => {
    const r = updateReview({ questionId: 'q1', box: 2, dueAt: '' }, 'q1', true, now);
    expect(r.action).toBe('put');
    if (r.action === 'put') {
      expect(r.review.box).toBe(3);
      expect(Date.parse(r.review.dueAt) - now).toBe(4 * DAY_MS);
    }
  });

  it('file du jour : révisions échues, boîtes basses d’abord', () => {
    const due = dueReviews(
      [
        { questionId: 'a', box: 3, dueAt: '2026-11-30T00:00:00.000Z' },
        { questionId: 'b', box: 1, dueAt: '2026-12-01T09:00:00.000Z' },
        { questionId: 'c', box: 1, dueAt: '2026-12-02T09:00:00.000Z' },
      ],
      now,
    );
    expect(due.map((r) => r.questionId)).toEqual(['b', 'a']);
  });
});
