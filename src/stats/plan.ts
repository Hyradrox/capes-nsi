/**
 * Planning : combien de travail reste, combien de minutes par jour il faut pour finir avant les
 * écrits, quand on finit au rythme choisi, et quoi faire aujourd'hui.
 * Fonctions pures, testées dans tests/plan.test.ts. Les durées sont des estimations moyennes,
 * recalculées à chaque leçon lue, question maîtrisée, exercice réussi ou examen terminé.
 */
import type { Exam, Lesson, Priority, Progress, Question, Topic } from '../types';
import { DAY_MS, dayKey, lastAttempts, lastDays } from './stats';

/** Hypothèses de durée, affichées telles quelles à l'utilisateur. */
export const ESTIMATE = {
  /** Étudier une leçon (lire, refaire les exemples, animations, Python) : 4 fois le temps de lecture. */
  lessonFactor: 4,
  /** Une question de QCM à maîtriser : réponse, explication, parfois une deuxième tentative. */
  qcmMin: 3,
  /** Un exercice Python ou SQL, selon sa difficulté. */
  exerciseMin: { 1: 15, 2: 30, 3: 45 } as Record<1 | 2 | 3, number>,
  /** Un examen blanc : sa durée, plus la moitié pour la correction. */
  examCorrectionFactor: 0.5,
  /** Révisions espacées et relecture : 20 % de plus sur le reste. */
  revisionShare: 0.2,
  /** Une question à revoir (répétition espacée). */
  reviewMin: 2,
} as const;

export interface PlanSettings {
  /** Temps accordé par jour de révision, en minutes. */
  dailyMinutes: number;
  /** Jours de révision par semaine (1 à 7). */
  daysPerWeek: number;
  /** Finir le programme ce nombre de jours avant les écrits (pour revoir et souffler). */
  bufferDays: number;
}

export const DEFAULT_PLAN: PlanSettings = { dailyMinutes: 60, daysPerWeek: 6, bufferDays: 7 };
export const PLAN_LIMITS = { minDaily: 5, maxDaily: 12 * 60 } as const;

export type TaskKind = 'lesson' | 'qcm' | 'exercise' | 'exam';

export interface Task {
  kind: TaskKind;
  id: string;
  title: string;
  minutes: number;
  /** Adresse de l'écran où faire la tâche (routage de l'application). */
  to: string;
  topicId?: string;
  /** QCM : nombre de questions à maîtriser. */
  count?: number;
}

export interface Workload {
  /** Tâches restantes, dans l'ordre conseillé (thèmes prioritaires d'abord, examens blancs à la fin). */
  tasks: Task[];
  remaining: Record<TaskKind, { count: number; minutes: number }>;
  /** Part « révisions espacées et relecture » du reste. */
  revisionMinutes: number;
  /** Reste à faire, révisions comprises. */
  remainingMinutes: number;
  /** Tout le programme de l'application, révisions comprises. */
  totalMinutes: number;
  /** Avancement estimé, en % du temps total. */
  donePct: number;
}

const PRIORITY_RANK: Record<Priority, number> = { 'très haute': 0, haute: 1, moyenne: 2, basse: 3 };
const EXAM_RANK: Record<Exam['kind'], number> = { ecrit1: 0, ecrit2: 1, oral1: 2, oral2: 3 };
const isQcm = (q: Question) => q.kind === 'single' || q.kind === 'multiple';

export function lessonMinutes(l: Pick<Lesson, 'minutes'>): number {
  return Math.round(l.minutes * ESTIMATE.lessonFactor);
}

export function exerciseMinutes(q: Pick<Question, 'difficulty'>): number {
  return ESTIMATE.exerciseMin[q.difficulty] ?? ESTIMATE.exerciseMin[2];
}

export function examMinutes(e: Pick<Exam, 'durationMin'>): number {
  return Math.round(e.durationMin * (1 + ESTIMATE.examCorrectionFactor));
}

export function estimateWorkload(
  content: { topics: Topic[]; lessons: Lesson[]; questions: Question[]; exams: Exam[] },
  progress: Pick<Progress, 'attempts' | 'lessonReads' | 'examSessions'>,
): Workload {
  const last = lastAttempts(progress.attempts.filter((a) => !a.examSessionId));
  const read = new Set(progress.lessonReads.map((r) => r.lessonId));
  const finishedExams = new Set(progress.examSessions.filter((s) => s.endedAt).map((s) => s.examId));
  const mastered = (q: Question) => last.get(q.id)?.correct === true;

  const tasks: Task[] = [];
  const remaining: Workload['remaining'] = {
    lesson: { count: 0, minutes: 0 },
    qcm: { count: 0, minutes: 0 },
    exercise: { count: 0, minutes: 0 },
    exam: { count: 0, minutes: 0 },
  };
  let rawTotal = 0;
  const add = (t: Task, count = 1) => {
    tasks.push(t);
    remaining[t.kind].count += count;
    remaining[t.kind].minutes += t.minutes;
  };

  const topics = [...content.topics].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.order - b.order);
  for (const topic of topics) {
    const lessons = content.lessons.filter((l) => l.topicId === topic.id).sort((a, b) => a.order - b.order);
    for (const l of lessons) {
      const minutes = lessonMinutes(l);
      rawTotal += minutes;
      if (!read.has(l.id)) add({ kind: 'lesson', id: l.id, title: l.title, minutes, to: `/lecon/${l.id}`, topicId: topic.id });
    }
    const qcm = content.questions.filter((q) => q.topicId === topic.id && isQcm(q));
    rawTotal += qcm.length * ESTIMATE.qcmMin;
    const todo = qcm.filter((q) => !mastered(q));
    if (todo.length) {
      const someTried = todo.some((q) => last.has(q.id));
      add(
        {
          kind: 'qcm',
          id: `qcm-${topic.id}`,
          title: `QCM : ${topic.title}`,
          minutes: todo.length * ESTIMATE.qcmMin,
          to: someTried ? `/qcm/${topic.id}?filtre=non-maitrisees` : `/qcm/${topic.id}`,
          topicId: topic.id,
          count: todo.length,
        },
        todo.length,
      );
    }
    const exercises = content.questions.filter((q) => q.topicId === topic.id && !isQcm(q)).sort((a, b) => a.difficulty - b.difficulty);
    for (const q of exercises) {
      const minutes = exerciseMinutes(q);
      rawTotal += minutes;
      if (!mastered(q)) add({ kind: 'exercise', id: q.id, title: q.title ?? q.id, minutes, to: `/exercice/${q.id}`, topicId: topic.id });
    }
  }
  for (const e of [...content.exams].sort((a, b) => EXAM_RANK[a.kind] - EXAM_RANK[b.kind])) {
    const minutes = examMinutes(e);
    rawTotal += minutes;
    if (!finishedExams.has(e.id)) add({ kind: 'exam', id: e.id, title: e.title, minutes, to: `/examen/${e.id}` });
  }

  const rawRemaining = remaining.lesson.minutes + remaining.qcm.minutes + remaining.exercise.minutes + remaining.exam.minutes;
  const revisionMinutes = Math.round(rawRemaining * ESTIMATE.revisionShare);
  const remainingMinutes = rawRemaining + revisionMinutes;
  const totalMinutes = Math.round(rawTotal * (1 + ESTIMATE.revisionShare));
  const donePct = totalMinutes ? Math.round(((totalMinutes - remainingMinutes) / totalMinutes) * 100) : 100;
  return { tasks, remaining, revisionMinutes, remainingMinutes, totalMinutes, donePct };
}

/** Jours de révision dans `calendarDays` jours, à raison de `daysPerWeek` jours par semaine. */
export function studyDaysIn(calendarDays: number, daysPerWeek: number): number {
  return Math.max(0, Math.floor((Math.max(0, calendarDays) * daysPerWeek) / 7));
}

export interface Forecast {
  /** Jours de calendrier jusqu'aux écrits (null : date invalide). */
  daysToExam: number | null;
  /** Jours de révision disponibles avant la date visée (écrits moins la marge). */
  studyDaysAvailable: number;
  /** Minimum par jour de révision pour tout finir à la date visée (null : plus de jour disponible). */
  requiredDaily: number | null;
  /** Date de fin au rythme choisi (minuit local), en ms. */
  finishMs: number;
  /** Date visée : écrits moins la marge, en ms (null : date des écrits invalide). */
  targetMs: number | null;
  /** Jours d'avance (positif) ou de retard (négatif) sur la date visée. */
  marginDays: number | null;
  ok: boolean;
  /** Temps par jour au-delà du nécessaire (pour les annales et les manuels). */
  spareDaily: number;
}

function midnight(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function addDays(ms: number, days: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export function forecast(remainingMinutes: number, examDate: string, s: PlanSettings, nowMs: number): Forecast {
  const today = midnight(nowMs);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(examDate);
  const examMs = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : null;
  const daysToExam = examMs === null ? null : Math.round((examMs - today) / DAY_MS);
  const targetMs = examMs === null ? null : addDays(examMs, -s.bufferDays);
  const daysToTarget = targetMs === null ? 0 : Math.round((targetMs - today) / DAY_MS);
  const studyDaysAvailable = studyDaysIn(daysToTarget, s.daysPerWeek);
  const requiredDaily = remainingMinutes <= 0 ? 0 : studyDaysAvailable > 0 ? Math.ceil(remainingMinutes / studyDaysAvailable) : null;

  const studyDaysNeeded = Math.ceil(remainingMinutes / Math.max(1, s.dailyMinutes));
  const calendarNeeded = Math.ceil((studyDaysNeeded * 7) / s.daysPerWeek);
  const finishMs = addDays(today, calendarNeeded);
  const marginDays = targetMs === null ? null : Math.round((targetMs - finishMs) / DAY_MS);
  const ok = marginDays !== null && marginDays >= 0;
  const spareDaily = requiredDaily === null ? 0 : Math.max(0, s.dailyMinutes - requiredDaily);
  return { daysToExam, studyDaysAvailable, requiredDaily, finishMs, targetMs, marginDays, ok, spareDaily };
}

/** Minutes déjà travaillées le jour `day` (AAAA-MM-JJ, heure locale), d'après les données enregistrées. */
export function minutesOn(progress: Pick<Progress, 'attempts' | 'lessonReads' | 'examSessions'>, day: string): number {
  let sec = 0;
  for (const a of progress.attempts) if (!a.examSessionId && dayKey(Date.parse(a.at)) === day) sec += Math.max(0, a.timeSec || 0);
  for (const r of progress.lessonReads) if (dayKey(Date.parse(r.readAt)) === day) sec += Math.max(0, r.timeSec || 0);
  for (const s of progress.examSessions) if (dayKey(Date.parse(s.startedAt)) === day) sec += Math.max(0, s.totalSec || 0);
  return Math.round(sec / 60);
}

/** Moyenne des minutes travaillées sur les `n` derniers jours (aujourd'hui compris). */
export function averageDaily(progress: Pick<Progress, 'attempts' | 'lessonReads' | 'examSessions'>, n: number, nowMs: number): number {
  const total = lastDays(n, nowMs).reduce((s, d) => s + minutesOn(progress, d.key), 0);
  return Math.round(total / n);
}

export interface TodayItem {
  task: Task;
  minutes: number;
  /** Tâche commencée aujourd'hui, à finir un autre jour. */
  partial: boolean;
}

/**
 * Programme du jour : d'abord les questions à revoir, puis les tâches dans l'ordre conseillé,
 * jusqu'à remplir le temps qui reste aujourd'hui. Une tâche trop longue est commencée.
 */
export function todayPlan(tasks: Task[], dueReviews: number, dailyMinutes: number, spentToday: number, maxItems = 4): { items: TodayItem[]; available: number } {
  const available = Math.max(0, dailyMinutes - spentToday);
  const items: TodayItem[] = [];
  let left = available;
  if (dueReviews > 0 && left > 0) {
    const minutes = Math.min(left, dueReviews * ESTIMATE.reviewMin);
    items.push({ task: { kind: 'qcm', id: 'revoir', title: `Questions à revoir (${dueReviews})`, minutes: dueReviews * ESTIMATE.reviewMin, to: '/entrainement?mode=revoir', count: dueReviews }, minutes, partial: minutes < dueReviews * ESTIMATE.reviewMin });
    left -= minutes;
  }
  for (const task of tasks) {
    if (left <= 0 || items.length >= maxItems) break;
    const minutes = Math.min(left, task.minutes);
    items.push({ task, minutes, partial: minutes < task.minutes });
    left -= minutes;
    if (minutes < task.minutes) break;
  }
  return { items, available };
}

/** « 45 min », « 1 h », « 1 h 30 ». */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

export function readPlanSettings(meta: { dailyMinutes?: unknown; daysPerWeek?: unknown; bufferDays?: unknown }): PlanSettings {
  const num = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : fallback;
  return {
    dailyMinutes: num(meta.dailyMinutes, PLAN_LIMITS.minDaily, PLAN_LIMITS.maxDaily, DEFAULT_PLAN.dailyMinutes),
    daysPerWeek: num(meta.daysPerWeek, 1, 7, DEFAULT_PLAN.daysPerWeek),
    bufferDays: num(meta.bufferDays, 0, 60, DEFAULT_PLAN.bufferDays),
  };
}
