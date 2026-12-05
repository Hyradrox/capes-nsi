/**
 * Indicateurs calculés (jamais stockés) : maîtrise, complétion d'examen, erreurs fréquentes,
 * temps passé, courbes, répétition espacée. Fonctions pures, testées dans tests/stats.test.ts.
 */
import type { Attempt, ErrorEntry, Exam, ExamSession, LessonRead, Question, Review, Topic } from '../types';

export const DAY_MS = 86_400_000;

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((100 * part) / total) : 0;
}

function safeSec(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

/* ------------------------------ Maîtrise ------------------------------ */

/** Dernière tentative de chaque question (les tentatives d'examen blanc sont ignorées). */
export function lastAttempts(attempts: Attempt[]): Map<string, Attempt> {
  const last = new Map<string, Attempt>();
  for (const a of attempts) {
    if (a.examSessionId) continue;
    const prev = last.get(a.questionId);
    if (!prev || a.at >= prev.at) last.set(a.questionId, a);
  }
  return last;
}

export interface Mastery {
  topicId: string;
  total: number;
  attempted: number;
  mastered: number;
  pct: number;
}

/**
 * Maîtrise d'un thème = part des questions du thème réussies lors de leur dernière tentative.
 * Une question jamais tentée compte comme non maîtrisée.
 */
export function masteryByTopic(topics: Topic[], questions: Question[], attempts: Attempt[]): Map<string, Mastery> {
  const last = lastAttempts(attempts);
  const res = new Map<string, Mastery>();
  const ensure = (id: string): Mastery => {
    let r = res.get(id);
    if (!r) {
      r = { topicId: id, total: 0, attempted: 0, mastered: 0, pct: 0 };
      res.set(id, r);
    }
    return r;
  };
  for (const t of topics) ensure(t.id);
  for (const q of questions) {
    const r = ensure(q.topicId);
    r.total += 1;
    const a = last.get(q.id);
    if (a) {
      r.attempted += 1;
      if (a.correct) r.mastered += 1;
    }
  }
  for (const r of res.values()) r.pct = percent(r.mastered, r.total);
  return res;
}

export function globalMastery(mastery: Map<string, Mastery>) {
  let total = 0;
  let mastered = 0;
  let attempted = 0;
  for (const r of mastery.values()) {
    total += r.total;
    mastered += r.mastered;
    attempted += r.attempted;
  }
  return { total, mastered, attempted, pct: percent(mastered, total) };
}

/* --------------------------- Examens blancs --------------------------- */

export function examQuestions(exam: Exam) {
  return exam.parts.flatMap((p) => p.questions);
}

/** Complétion = questions marquées « fait » ou « partiel » / nombre total de questions. */
export function examCompletion(exam: Exam, session: Pick<ExamSession, 'answered'>) {
  const qs = examQuestions(exam);
  let done = 0;
  for (const q of qs) {
    const s = session.answered[q.id];
    if (s === 'fait' || s === 'partiel') done += 1;
  }
  return { done, total: qs.length, pct: percent(done, qs.length) };
}

/** Note estimée : points auto-évalués, bornés au barème de chaque question, ramenés sur 20. */
export function examScore(exam: Exam, session: Pick<ExamSession, 'scores'>) {
  const qs = examQuestions(exam);
  let max = 0;
  let points = 0;
  let graded = 0;
  for (const q of qs) {
    max += q.points;
    const s = session.scores[q.id];
    if (typeof s === 'number' && Number.isFinite(s)) {
      points += Math.min(Math.max(s, 0), q.points);
      graded += 1;
    }
  }
  const sur20 = max > 0 ? Math.round((200 * points) / max) / 10 : 0;
  return { points: Math.round(points * 100) / 100, max, graded, total: qs.length, sur20 };
}

export function newSession(exam: Exam, id: string, nowIso: string): ExamSession {
  return {
    id,
    examId: exam.id,
    startedAt: nowIso,
    answered: {},
    scores: {},
    phaseIndex: 0,
    phaseElapsedSec: 0,
    totalSec: 0,
    runningSince: nowIso,
    updatedAt: nowIso,
  };
}

/** Secondes écoulées dans la phase courante. */
export function phaseElapsedSec(s: ExamSession, nowMs: number): number {
  const running = s.runningSince ? Math.max(0, (nowMs - Date.parse(s.runningSince)) / 1000) : 0;
  return safeSec(s.phaseElapsedSec) + running;
}

/** Temps total de la session (phases terminées + phase en cours). */
export function sessionTotalSec(s: ExamSession, nowMs: number): number {
  return safeSec(s.totalSec) + phaseElapsedSec(s, nowMs);
}

export function pauseSession(s: ExamSession, nowMs: number): ExamSession {
  if (!s.runningSince) return s;
  const { runningSince: _ignored, ...rest } = s;
  return { ...rest, phaseElapsedSec: phaseElapsedSec(s, nowMs), updatedAt: new Date(nowMs).toISOString() };
}

export function resumeSession(s: ExamSession, nowMs: number): ExamSession {
  if (s.runningSince || s.endedAt) return s;
  const iso = new Date(nowMs).toISOString();
  return { ...s, runningSince: iso, updatedAt: iso };
}

/** Passe à la phase suivante (ex. préparation -> exposé). */
export function nextPhase(s: ExamSession, exam: Exam, nowMs: number): ExamSession {
  if (s.phaseIndex >= exam.phases.length - 1) return s;
  const iso = new Date(nowMs).toISOString();
  return { ...s, totalSec: sessionTotalSec(s, nowMs), phaseIndex: s.phaseIndex + 1, phaseElapsedSec: 0, runningSince: iso, updatedAt: iso };
}

export function finishSession(s: ExamSession, nowMs: number): ExamSession {
  const iso = new Date(nowMs).toISOString();
  const { runningSince: _ignored, ...rest } = s;
  return { ...rest, totalSec: sessionTotalSec(s, nowMs), phaseElapsedSec: 0, endedAt: iso, updatedAt: iso };
}

/* ------------------------- Journal des erreurs ------------------------- */

export interface ErrorGroup {
  topicId: string;
  count: number;
  lastAt: string;
  causes: { cause: string; count: number }[];
}

/** Erreurs non résolues, groupées par notion puis par cause, triées par nombre décroissant. */
export function frequentErrors(errors: ErrorEntry[]): ErrorGroup[] {
  const groups = new Map<string, { topicId: string; count: number; lastAt: string; causes: Map<string, number> }>();
  for (const e of errors) {
    if (e.resolved) continue;
    let g = groups.get(e.topicId);
    if (!g) {
      g = { topicId: e.topicId, count: 0, lastAt: '', causes: new Map() };
      groups.set(e.topicId, g);
    }
    g.count += 1;
    g.causes.set(e.cause, (g.causes.get(e.cause) ?? 0) + 1);
    if (e.at > g.lastAt) g.lastAt = e.at;
  }
  return [...groups.values()]
    .map((g) => ({
      topicId: g.topicId,
      count: g.count,
      lastAt: g.lastAt,
      causes: [...g.causes].map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count || a.cause.localeCompare(b.cause)),
    }))
    .sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt));
}

export type ErrorStatusFilter = 'open' | 'resolved' | 'all';

export function filterErrors(errors: ErrorEntry[], filter: { topicId?: string; cause?: string; status?: ErrorStatusFilter } = {}) {
  const { topicId, cause, status = 'open' } = filter;
  return errors.filter(
    (e) =>
      (!topicId || e.topicId === topicId) &&
      (!cause || e.cause === cause) &&
      (status === 'all' || (status === 'open' ? !e.resolved : e.resolved)),
  );
}

/** Tri par fréquence de la combinaison (notion, cause) ; à égalité, la plus récente d'abord. */
export function sortErrorsByFrequency(errors: ErrorEntry[]): ErrorEntry[] {
  const key = (e: ErrorEntry) => `${e.topicId}|${e.cause}`;
  const counts = new Map<string, number>();
  for (const e of errors) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  return [...errors].sort((a, b) => (counts.get(key(b)) ?? 0) - (counts.get(key(a)) ?? 0) || b.at.localeCompare(a.at));
}

/* ------------------------- Temps passé et courbes ------------------------- */

export function timeSpent(data: { attempts: Attempt[]; examSessions: ExamSession[]; lessonReads: LessonRead[] }, nowMs: number) {
  let qcm = 0;
  let code = 0;
  let lessons = 0;
  let exams = 0;
  for (const a of data.attempts) {
    if (a.examSessionId) continue;
    if (a.kind === 'code' || a.kind === 'sql') code += safeSec(a.timeSec);
    else qcm += safeSec(a.timeSec);
  }
  for (const r of data.lessonReads) lessons += safeSec(r.timeSec);
  for (const s of data.examSessions) exams += sessionTotalSec(s, nowMs);
  return { qcm, code, lessons, exams, total: qcm + code + lessons + exams };
}

/** Clé de jour local AAAA-MM-JJ. */
export function dayKey(d: number | Date): string {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Les n derniers jours (du plus ancien au plus récent), en heure locale. */
export function lastDays(n: number, nowMs: number) {
  const now = new Date(nowMs);
  const days: { key: string; endMs: number }[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    days.push({ key: dayKey(start), endMs: end.getTime() });
  }
  return days;
}

export function dailyActivity(attempts: Attempt[], n: number, nowMs: number) {
  const map = new Map(lastDays(n, nowMs).map((d) => [d.key, { day: d.key, count: 0, correct: 0 }]));
  for (const a of attempts) {
    if (a.examSessionId) continue;
    const row = map.get(dayKey(Date.parse(a.at)));
    if (!row) continue;
    row.count += 1;
    if (a.correct) row.correct += 1;
  }
  return [...map.values()];
}

/** Maîtrise globale (en %) à la fin de chacun des n derniers jours. */
export function masteryTimeline(questions: Question[], attempts: Attempt[], n: number, nowMs: number) {
  const known = new Set(questions.map((q) => q.id));
  const sorted = attempts.filter((a) => !a.examSessionId && known.has(a.questionId)).sort((a, b) => a.at.localeCompare(b.at));
  const state = new Map<string, boolean>();
  let mastered = 0;
  let i = 0;
  return lastDays(n, nowMs).map((d) => {
    while (i < sorted.length && Date.parse(sorted[i].at) < d.endMs) {
      const a = sorted[i];
      const before = state.get(a.questionId) === true;
      if (before && !a.correct) mastered -= 1;
      if (!before && a.correct) mastered += 1;
      state.set(a.questionId, a.correct);
      i += 1;
    }
    return { day: d.key, pct: percent(mastered, known.size) };
  });
}

/** Nombre de jours calendaires (heure locale) entre aujourd'hui et une date AAAA-MM-JJ. */
export function daysUntil(dateStr: string, nowMs: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date(nowMs);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

/* --------------------- Répétition espacée (Leitner) --------------------- */

export const LEITNER_INTERVAL_DAYS: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };

export type ReviewUpdate = { action: 'put'; review: Review } | { action: 'delete' } | { action: 'none' };

/**
 * Une question ratée entre en boîte 1, à revoir le jour même. Réussie en révision, elle monte
 * d'une boîte ; réussie en boîte 5, elle sort du système. Une question jamais ratée n'y entre pas.
 */
export function updateReview(current: Review | undefined, questionId: string, correct: boolean, nowMs: number): ReviewUpdate {
  const nowIso = new Date(nowMs).toISOString();
  if (!correct) return { action: 'put', review: { questionId, box: 1, dueAt: nowIso, updatedAt: nowIso } };
  if (!current) return { action: 'none' };
  if (current.box >= 5) return { action: 'delete' };
  const box = (current.box + 1) as 2 | 3 | 4 | 5;
  const dueAt = new Date(nowMs + LEITNER_INTERVAL_DAYS[box] * DAY_MS).toISOString();
  return { action: 'put', review: { questionId, box, dueAt, updatedAt: nowIso } };
}

/** Révisions échues, boîtes basses d'abord. */
export function dueReviews(reviews: Review[], nowMs: number): Review[] {
  return reviews.filter((r) => Date.parse(r.dueAt) <= nowMs).sort((a, b) => a.box - b.box || a.dueAt.localeCompare(b.dueAt));
}
