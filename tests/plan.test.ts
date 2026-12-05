/** Planning : charge restante, minimum par jour, date de fin, programme du jour. */
import { describe, expect, it } from 'vitest';
import { buildContent } from '../src/content/data';
import {
  averageDaily,
  DEFAULT_PLAN,
  ESTIMATE,
  estimateWorkload,
  forecast,
  formatMinutes,
  minutesOn,
  readPlanSettings,
  studyDaysIn,
  todayPlan,
  type Task,
} from '../src/stats/plan';
import type { Attempt, Progress } from '../src/types';

const content = buildContent();
const empty: Pick<Progress, 'attempts' | 'lessonReads' | 'examSessions'> = { attempts: [], lessonReads: [], examSessions: [] };
// 5 décembre 2026, 10 h, heure locale ; écrits le 16 mars 2027 (101 jours plus tard).
const NOW = new Date(2026, 11, 5, 10).getTime();

describe('charge de travail', () => {
  it('au départ, tout reste à faire et le total est cohérent', () => {
    const w = estimateWorkload(content, empty);
    expect(w.donePct).toBe(0);
    expect(w.remainingMinutes).toBe(w.totalMinutes);
    expect(w.remaining.lesson.count).toBe(content.lessons.length);
    expect(w.remaining.exam.count).toBe(content.exams.length);
    const raw = w.remaining.lesson.minutes + w.remaining.qcm.minutes + w.remaining.exercise.minutes + w.remaining.exam.minutes;
    expect(w.revisionMinutes).toBe(Math.round(raw * ESTIMATE.revisionShare));
    expect(w.tasks.reduce((s, t) => s + t.minutes, 0)).toBe(raw);
  });

  it('ordre conseillé : thèmes « très haute » d’abord, examens blancs à la fin', () => {
    const w = estimateWorkload(content, empty);
    const first = content.topicById.get(w.tasks[0].topicId ?? '');
    expect(first?.priority).toBe('très haute');
    expect(w.tasks[0].id).toBe('algo-0-partir-de-zero');
    const kinds = w.tasks.map((t) => t.kind);
    expect(kinds.slice(-content.exams.length).every((k) => k === 'exam')).toBe(true);
  });

  it('une leçon lue, une question réussie, un examen terminé sortent du reste', () => {
    const before = estimateWorkload(content, empty);
    const lesson = content.lessons[0];
    const q = content.questions.find((x) => x.kind === 'single')!;
    const exam = content.exams[0];
    const attempt: Attempt = { id: 'a', questionId: q.id, topicId: q.topicId, at: new Date(NOW).toISOString(), correct: true, answer: [], timeSec: 30 };
    const after = estimateWorkload(content, {
      attempts: [attempt],
      lessonReads: [{ lessonId: lesson.id, topicId: lesson.topicId, readAt: new Date(NOW).toISOString(), timeSec: 600 }],
      examSessions: [{ id: 's', examId: exam.id, startedAt: new Date(NOW).toISOString(), endedAt: new Date(NOW).toISOString(), answered: {}, scores: {}, phaseIndex: 0, phaseElapsedSec: 0, totalSec: 0 }],
    });
    expect(after.remaining.lesson.count).toBe(before.remaining.lesson.count - 1);
    expect(after.remaining.qcm.count).toBe(before.remaining.qcm.count - 1);
    expect(after.remaining.exam.count).toBe(before.remaining.exam.count - 1);
    expect(after.remainingMinutes).toBeLessThan(before.remainingMinutes);
    expect(after.donePct).toBeGreaterThan(0);
  });

  it('une question ratée à la dernière tentative reste à faire', () => {
    const q = content.questions.find((x) => x.kind === 'single')!;
    const at = (h: number, correct: boolean): Attempt => ({ id: String(h), questionId: q.id, topicId: q.topicId, at: new Date(NOW + h * 3600_000).toISOString(), correct, answer: [], timeSec: 10 });
    const w = estimateWorkload(content, { ...empty, attempts: [at(0, true), at(1, false)] });
    expect(w.remaining.qcm.count).toBe(estimateWorkload(content, empty).remaining.qcm.count);
    expect(w.tasks.find((t) => t.id === `qcm-${q.topicId}`)?.to).toContain('filtre=non-maitrisees');
  });
});

describe('calendrier', () => {
  it('jours de révision selon le nombre de jours par semaine', () => {
    expect(studyDaysIn(14, 7)).toBe(14);
    expect(studyDaysIn(14, 6)).toBe(12);
    expect(studyDaysIn(10, 5)).toBe(7);
    expect(studyDaysIn(-3, 6)).toBe(0);
  });

  it('minimum par jour et date de fin', () => {
    // 6000 min, écrits dans 101 jours, marge 7 jours → 94 jours, 6/7 → 80 jours de révision.
    const f = forecast(6000, '2027-03-16', { dailyMinutes: 60, daysPerWeek: 6, bufferDays: 7 }, NOW);
    expect(f.daysToExam).toBe(101);
    expect(f.studyDaysAvailable).toBe(80);
    expect(f.requiredDaily).toBe(75);
    expect(f.ok).toBe(false); // 60 min < 75 min
    const g = forecast(6000, '2027-03-16', { dailyMinutes: 75, daysPerWeek: 6, bufferDays: 7 }, NOW);
    expect(g.ok).toBe(true);
    expect(g.marginDays).toBeGreaterThanOrEqual(0);
    expect(g.spareDaily).toBe(0);
    const h = forecast(6000, '2027-03-16', { dailyMinutes: 120, daysPerWeek: 6, bufferDays: 7 }, NOW);
    expect(h.spareDaily).toBe(45);
    expect(h.finishMs).toBeLessThan(g.finishMs);
  });

  it('écrits passés ou date invalide : pas de minimum calculable', () => {
    expect(forecast(100, '2026-12-01', DEFAULT_PLAN, NOW).requiredDaily).toBeNull();
    const bad = forecast(100, 'pas une date', DEFAULT_PLAN, NOW);
    expect(bad.daysToExam).toBeNull();
    expect(bad.ok).toBe(false);
  });

  it('plus rien à faire : minimum nul', () => {
    const f = forecast(0, '2027-03-16', DEFAULT_PLAN, NOW);
    expect(f.requiredDaily).toBe(0);
    expect(f.ok).toBe(true);
  });
});

describe('programme du jour', () => {
  const tasks: Task[] = [
    { kind: 'lesson', id: 'l1', title: 'L1', minutes: 30, to: '/lecon/l1' },
    { kind: 'qcm', id: 'q1', title: 'Q1', minutes: 24, to: '/qcm/x', count: 8 },
    { kind: 'exam', id: 'e1', title: 'E1', minutes: 360, to: '/examen/e1' },
  ];

  it('révisions d’abord, puis les tâches dans l’ordre jusqu’à remplir le temps', () => {
    const p = todayPlan(tasks, 3, 60, 0);
    expect(p.items.map((i) => [i.task.id, i.minutes, i.partial])).toEqual([
      ['revoir', 6, false],
      ['l1', 30, false],
      ['q1', 24, false],
    ]);
  });

  it('une tâche trop longue est commencée', () => {
    const p = todayPlan(tasks.slice(2), 0, 90, 0);
    expect(p.items).toEqual([{ task: tasks[2], minutes: 90, partial: true }]);
  });

  it('le temps déjà travaillé aujourd’hui est déduit', () => {
    const p = todayPlan(tasks, 0, 45, 40);
    expect(p.available).toBe(5);
    expect(p.items).toEqual([{ task: tasks[0], minutes: 5, partial: true }]);
    expect(todayPlan(tasks, 0, 45, 50).items).toEqual([]);
  });
});

describe('temps travaillé', () => {
  it('compte les tentatives, les leçons et les examens du jour', () => {
    const iso = new Date(NOW).toISOString();
    const p = {
      attempts: [{ id: 'a', questionId: 'q', topicId: 't', at: iso, correct: true, answer: [], timeSec: 120 }],
      lessonReads: [{ lessonId: 'l', topicId: 't', readAt: iso, timeSec: 600 }],
      examSessions: [],
    };
    const day = new Date(NOW);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    expect(minutesOn(p, key)).toBe(12);
    expect(averageDaily(p, 7, NOW)).toBe(2);
  });
});

describe('affichage et réglages', () => {
  it('durées lisibles', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(95)).toBe('1 h 35');
  });

  it('réglages invalides remplacés par les valeurs par défaut', () => {
    expect(readPlanSettings({})).toEqual(DEFAULT_PLAN);
    expect(readPlanSettings({ dailyMinutes: 0, daysPerWeek: 9, bufferDays: -1 })).toEqual(DEFAULT_PLAN);
    expect(readPlanSettings({ dailyMinutes: 90, daysPerWeek: 5, bufferDays: 14 })).toEqual({ dailyMinutes: 90, daysPerWeek: 5, bufferDays: 14 });
  });
});
