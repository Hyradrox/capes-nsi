// @ts-check
import { describe, it, eq, assert } from './harness.js';
import {
  percent,
  lastAttempts,
  masteryByTopic,
  globalMastery,
  examCompletion,
  examScore,
  newSession,
  pauseSession,
  resumeSession,
  nextPhase,
  finishSession,
  phaseElapsedSec,
  sessionTotalSec,
  frequentErrors,
  filterErrors,
  sortErrorsByFrequency,
  timeSpent,
  dailyActivity,
  lastDays,
  masteryTimeline,
  daysUntil,
  updateReview,
  dueReviews,
  DAY_MS,
} from '../src/stats/stats.js';

/** @param {Partial<import('../src/types.js').Attempt>} p @returns {import('../src/types.js').Attempt} */
const att = (p) => ({ id: Math.random().toString(36), questionId: 'q1', topicId: 't1', at: '2026-12-01T10:00:00.000Z', correct: true, answer: null, timeSec: 10, ...p });
/** @param {Partial<import('../src/types.js').ErrorEntry>} p @returns {import('../src/types.js').ErrorEntry} */
const err = (p) => ({ id: Math.random().toString(36), topicId: 't1', at: '2026-12-01T10:00:00.000Z', cause: 'concept', resolved: false, ...p });

const topics = [
  { id: 't1', title: 'T1', order: 1, priority: /** @type {const} */ ('haute') },
  { id: 't2', title: 'T2', order: 2, priority: /** @type {const} */ ('basse') },
];
/** @type {any[]} */
const questions = [
  { id: 'q1', topicId: 't1', kind: 'single' },
  { id: 'q2', topicId: 't1', kind: 'single' },
  { id: 'q3', topicId: 't1', kind: 'code' },
  { id: 'q4', topicId: 't2', kind: 'multiple' },
];

/** @type {any} */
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
};

describe('Statistiques : maîtrise', () => {
  it('pourcentage arrondi, 0 si total nul', () => {
    eq(percent(1, 3), 33);
    eq(percent(2, 3), 67);
    eq(percent(5, 0), 0);
  });

  it('dernière tentative par question, examens ignorés', () => {
    const last = lastAttempts([
      att({ questionId: 'q1', at: '2026-12-01T10:00:00.000Z', correct: true }),
      att({ questionId: 'q1', at: '2026-12-02T10:00:00.000Z', correct: false }),
      att({ questionId: 'q1', at: '2026-12-03T10:00:00.000Z', correct: true, examSessionId: 's1' }),
    ]);
    eq(last.get('q1')?.correct, false);
  });

  it('maîtrise = questions réussies à la dernière tentative / questions du thème', () => {
    const m = masteryByTopic(topics, questions, [
      att({ questionId: 'q1', correct: true }),
      att({ questionId: 'q2', correct: true, at: '2026-12-01T09:00:00.000Z' }),
      att({ questionId: 'q2', correct: false, at: '2026-12-01T11:00:00.000Z' }),
    ]);
    eq(m.get('t1'), { topicId: 't1', total: 3, attempted: 2, mastered: 1, pct: 33 });
    eq(m.get('t2'), { topicId: 't2', total: 1, attempted: 0, mastered: 0, pct: 0 });
  });

  it('une question ratée puis réussie redevient maîtrisée', () => {
    const m = masteryByTopic(topics, questions, [
      att({ questionId: 'q4', topicId: 't2', correct: false, at: '2026-12-01T09:00:00.000Z' }),
      att({ questionId: 'q4', topicId: 't2', correct: true, at: '2026-12-01T10:00:00.000Z' }),
    ]);
    eq(m.get('t2')?.pct, 100);
  });

  it('maîtrise globale', () => {
    const m = masteryByTopic(topics, questions, [att({ questionId: 'q1' }), att({ questionId: 'q4', topicId: 't2' })]);
    eq(globalMastery(m), { total: 4, mastered: 2, attempted: 2, pct: 50 });
  });
});

describe('Statistiques : examens blancs', () => {
  it('complétion = « fait » + « partiel » / questions', () => {
    /** @type {any} */
    const s = { answered: { a: 'fait', b: 'partiel', c: 'non-fait' }, scores: {} };
    eq(examCompletion(exam, s), { done: 2, total: 3, pct: 67 });
  });

  it('complétion nulle pour une session vierge', () => {
    eq(examCompletion(exam, /** @type {any} */ ({ answered: {}, scores: {} })).pct, 0);
  });

  it('note estimée bornée au barème et ramenée sur 20', () => {
    /** @type {any} */
    const s = { answered: {}, scores: { a: 4, b: 9, c: -2 } };
    const r = examScore(exam, s);
    eq(r.points, 10);
    eq(r.max, 20);
    eq(r.sur20, 10);
    eq(r.graded, 3);
  });

  it('chronomètre : pause, reprise, phase suivante, fin', () => {
    const t0 = Date.parse('2026-12-01T08:00:00.000Z');
    let s = newSession(exam, 's1', new Date(t0).toISOString());
    eq(Math.round(phaseElapsedSec(s, t0 + 60_000)), 60);
    s = pauseSession(s, t0 + 60_000);
    assert(!s.runningSince, 'la pause arrête le chronomètre');
    eq(Math.round(phaseElapsedSec(s, t0 + 600_000)), 60, 'le temps ne court pas pendant la pause');
    s = resumeSession(s, t0 + 600_000);
    eq(Math.round(phaseElapsedSec(s, t0 + 630_000)), 90);
    s = nextPhase(s, exam, t0 + 630_000);
    eq(s.phaseIndex, 1);
    eq(Math.round(s.totalSec), 90);
    eq(Math.round(sessionTotalSec(s, t0 + 650_000)), 110);
    s = finishSession(s, t0 + 650_000);
    assert(s.endedAt, 'session terminée');
    eq(Math.round(s.totalSec), 110);
    eq(Math.round(sessionTotalSec(s, t0 + 999_999)), 110, 'plus de temps compté après la fin');
  });

  it('pas de phase au-delà de la dernière', () => {
    const t0 = Date.now();
    let s = newSession(exam, 's2', new Date(t0).toISOString());
    s = nextPhase(s, exam, t0 + 1000);
    const again = nextPhase(s, exam, t0 + 2000);
    eq(again.phaseIndex, 1);
  });
});

describe('Statistiques : journal des erreurs', () => {
  const errors = [
    err({ topicId: 'a', cause: 'concept', at: '2026-12-01T10:00:00.000Z' }),
    err({ topicId: 'a', cause: 'concept', at: '2026-12-02T10:00:00.000Z' }),
    err({ topicId: 'a', cause: 'syntaxe', at: '2026-12-03T10:00:00.000Z' }),
    err({ topicId: 'b', cause: 'temps', at: '2026-12-04T10:00:00.000Z' }),
    err({ topicId: 'b', cause: 'temps', at: '2026-12-05T10:00:00.000Z', resolved: true }),
  ];

  it('erreurs fréquentes : non résolues, groupées par notion puis cause, triées', () => {
    const g = frequentErrors(errors);
    eq(g.map((x) => [x.topicId, x.count]), [['a', 3], ['b', 1]]);
    eq(g[0].causes, [{ cause: 'concept', count: 2 }, { cause: 'syntaxe', count: 1 }]);
  });

  it('filtres par notion, cause et statut', () => {
    eq(filterErrors(errors).length, 4);
    eq(filterErrors(errors, { status: 'resolved' }).length, 1);
    eq(filterErrors(errors, { status: 'all', topicId: 'b' }).length, 2);
    eq(filterErrors(errors, { cause: 'concept' }).length, 2);
  });

  it('tri par fréquence de (notion, cause), puis par date', () => {
    const sorted = sortErrorsByFrequency(filterErrors(errors));
    eq(sorted.map((e) => `${e.topicId}/${e.cause}`), ['a/concept', 'a/concept', 'b/temps', 'a/syntaxe']);
    assert(sorted[0].at > sorted[1].at, 'à fréquence égale, la plus récente d’abord');
  });
});

describe('Statistiques : temps et courbes', () => {
  it('temps passé par activité', () => {
    const t = timeSpent(
      {
        attempts: [att({ timeSec: 30 }), att({ timeSec: 100, kind: 'code' }), att({ timeSec: 50, examSessionId: 'x' })],
        lessonReads: [{ lessonId: 'l', topicId: 't1', readAt: '2026-12-01T10:00:00.000Z', timeSec: 300 }],
        examSessions: [/** @type {any} */ ({ totalSec: 600, phaseElapsedSec: 0 })],
      },
      Date.now(),
    );
    eq(t, { qcm: 30, code: 100, lessons: 300, exams: 600, total: 1030 });
  });

  it('les n derniers jours, du plus ancien au plus récent', () => {
    const now = new Date(2026, 11, 5, 15, 0).getTime();
    const days = lastDays(3, now);
    eq(days.map((d) => d.key), ['2026-12-03', '2026-12-04', '2026-12-05']);
  });

  it('activité quotidienne', () => {
    const now = new Date(2026, 11, 5, 15, 0).getTime();
    const a = dailyActivity(
      [att({ at: new Date(2026, 11, 5, 9).toISOString() }), att({ at: new Date(2026, 11, 5, 10).toISOString(), correct: false }), att({ at: new Date(2026, 11, 1).toISOString() })],
      2,
      now,
    );
    eq(a, [
      { day: '2026-12-04', count: 0, correct: 0 },
      { day: '2026-12-05', count: 2, correct: 1 },
    ]);
  });

  it('courbe de maîtrise globale', () => {
    const now = new Date(2026, 11, 3, 20).getTime();
    const tl = masteryTimeline(
      questions,
      [
        att({ questionId: 'q1', at: new Date(2026, 11, 2, 9).toISOString(), correct: true }),
        att({ questionId: 'q2', at: new Date(2026, 11, 3, 9).toISOString(), correct: true }),
        att({ questionId: 'q1', at: new Date(2026, 11, 3, 10).toISOString(), correct: false }),
      ],
      3,
      now,
    );
    eq(tl.map((p) => p.pct), [0, 25, 25]);
  });

  it('jours restants avant une date', () => {
    const now = new Date(2026, 11, 5, 23, 30).getTime();
    eq(daysUntil('2026-12-06', now), 1);
    eq(daysUntil('2026-12-05', now), 0);
    eq(daysUntil('2027-03-16', now), 101);
    eq(daysUntil('pas une date', now), null);
  });
});

describe('Répétition espacée (Leitner)', () => {
  const now = Date.parse('2026-12-01T10:00:00.000Z');

  it('une erreur place la question en boîte 1, à revoir tout de suite', () => {
    const r = updateReview(undefined, 'q1', false, now);
    assert(r.action === 'put');
    if (r.action === 'put') {
      eq(r.review.box, 1);
      eq(r.review.dueAt, new Date(now).toISOString());
    }
  });

  it('une réussite sans historique d’erreur ne crée rien', () => {
    eq(updateReview(undefined, 'q1', true, now).action, 'none');
  });

  it('une réussite fait monter d’une boîte avec un intervalle croissant', () => {
    const r = updateReview({ questionId: 'q1', box: 2, dueAt: '' }, 'q1', true, now);
    assert(r.action === 'put');
    if (r.action === 'put') {
      eq(r.review.box, 3);
      eq(Date.parse(r.review.dueAt) - now, 4 * DAY_MS);
    }
  });

  it('réussie en boîte 5, la question sort du système', () => {
    eq(updateReview({ questionId: 'q1', box: 5, dueAt: '' }, 'q1', true, now).action, 'delete');
  });

  it('file du jour : seulement les révisions échues, boîtes basses d’abord', () => {
    const due = dueReviews(
      [
        { questionId: 'a', box: 3, dueAt: '2026-11-30T00:00:00.000Z' },
        { questionId: 'b', box: 1, dueAt: '2026-12-01T09:00:00.000Z' },
        { questionId: 'c', box: 1, dueAt: '2026-12-02T09:00:00.000Z' },
      ],
      now,
    );
    eq(due.map((r) => r.questionId), ['b', 'a']);
  });
});
