// @ts-check
/**
 * Indicateurs calculés (jamais stockés) : maîtrise, complétion d'examen,
 * erreurs fréquentes, temps passé, courbes, répétition espacée.
 * Fonctions pures : tout est passé en paramètre. Testées dans tests/stats.test.js.
 */

/** @typedef {import('../types.js').Topic} Topic */
/** @typedef {import('../types.js').Question} Question */
/** @typedef {import('../types.js').Attempt} Attempt */
/** @typedef {import('../types.js').ErrorEntry} ErrorEntry */
/** @typedef {import('../types.js').Exam} Exam */
/** @typedef {import('../types.js').ExamSession} ExamSession */
/** @typedef {import('../types.js').LessonRead} LessonRead */
/** @typedef {import('../types.js').Review} Review */

export const DAY_MS = 86_400_000;

/** @param {number} part @param {number} total */
export function percent(part, total) {
  return total > 0 ? Math.round((100 * part) / total) : 0;
}

/** @param {unknown} v */
function safeSec(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

/* ------------------------------------------------------------------ */
/* Maîtrise                                                            */
/* ------------------------------------------------------------------ */

/**
 * Dernière tentative de chaque question (les tentatives d'examen blanc sont ignorées).
 * @param {Attempt[]} attempts
 * @returns {Map<string, Attempt>}
 */
export function lastAttempts(attempts) {
  /** @type {Map<string, Attempt>} */
  const last = new Map();
  for (const a of attempts) {
    if (a.examSessionId) continue;
    const prev = last.get(a.questionId);
    if (!prev || a.at >= prev.at) last.set(a.questionId, a);
  }
  return last;
}

/**
 * @typedef {{topicId: string, total: number, attempted: number, mastered: number, pct: number}} Mastery
 */

/**
 * Maîtrise d'un thème = part des questions du thème réussies lors de leur dernière tentative.
 * Une question jamais tentée compte comme non maîtrisée.
 * @param {Topic[]} topics @param {Question[]} questions @param {Attempt[]} attempts
 * @returns {Map<string, Mastery>}
 */
export function masteryByTopic(topics, questions, attempts) {
  const last = lastAttempts(attempts);
  /** @type {Map<string, Mastery>} */
  const res = new Map();
  /** @param {string} id */
  const ensure = (id) => {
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

/** @param {Map<string, Mastery>} mastery */
export function globalMastery(mastery) {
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

/* ------------------------------------------------------------------ */
/* Examens blancs                                                      */
/* ------------------------------------------------------------------ */

/** @param {Exam} exam */
export function examQuestions(exam) {
  return exam.parts.flatMap((p) => p.questions);
}

/**
 * Complétion = questions marquées « fait » ou « partiel » / nombre total de questions.
 * @param {Exam} exam @param {ExamSession} session
 */
export function examCompletion(exam, session) {
  const qs = examQuestions(exam);
  let done = 0;
  for (const q of qs) {
    const s = session.answered[q.id];
    if (s === 'fait' || s === 'partiel') done += 1;
  }
  return { done, total: qs.length, pct: percent(done, qs.length) };
}

/**
 * Note estimée à partir de l'auto-évaluation (points saisis par question, bornés au barème).
 * @param {Exam} exam @param {ExamSession} session
 */
export function examScore(exam, session) {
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

/**
 * Création d'une session : le chronomètre démarre tout de suite.
 * @param {Exam} exam @param {string} id @param {string} nowIso
 * @returns {ExamSession}
 */
export function newSession(exam, id, nowIso) {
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

/** Secondes écoulées dans la phase courante. @param {ExamSession} s @param {number} nowMs */
export function phaseElapsedSec(s, nowMs) {
  const running = s.runningSince ? Math.max(0, (nowMs - Date.parse(s.runningSince)) / 1000) : 0;
  return safeSec(s.phaseElapsedSec) + running;
}

/** Temps total de la session (phases terminées + phase en cours). @param {ExamSession} s @param {number} nowMs */
export function sessionTotalSec(s, nowMs) {
  return safeSec(s.totalSec) + phaseElapsedSec(s, nowMs);
}

/** @param {ExamSession} s @param {number} nowMs @returns {ExamSession} */
export function pauseSession(s, nowMs) {
  if (!s.runningSince) return s;
  const { runningSince: _ignored, ...rest } = s;
  return { ...rest, phaseElapsedSec: phaseElapsedSec(s, nowMs), updatedAt: new Date(nowMs).toISOString() };
}

/** @param {ExamSession} s @param {number} nowMs @returns {ExamSession} */
export function resumeSession(s, nowMs) {
  if (s.runningSince || s.endedAt) return s;
  const iso = new Date(nowMs).toISOString();
  return { ...s, runningSince: iso, updatedAt: iso };
}

/** Passe à la phase suivante (ex. préparation -> exposé). @param {ExamSession} s @param {Exam} exam @param {number} nowMs */
export function nextPhase(s, exam, nowMs) {
  if (s.phaseIndex >= exam.phases.length - 1) return s;
  const iso = new Date(nowMs).toISOString();
  return {
    ...s,
    totalSec: sessionTotalSec(s, nowMs),
    phaseIndex: s.phaseIndex + 1,
    phaseElapsedSec: 0,
    runningSince: iso,
    updatedAt: iso,
  };
}

/** @param {ExamSession} s @param {number} nowMs @returns {ExamSession} */
export function finishSession(s, nowMs) {
  const iso = new Date(nowMs).toISOString();
  const { runningSince: _ignored, ...rest } = s;
  return { ...rest, totalSec: sessionTotalSec(s, nowMs), phaseElapsedSec: 0, endedAt: iso, updatedAt: iso };
}

/* ------------------------------------------------------------------ */
/* Journal des erreurs                                                 */
/* ------------------------------------------------------------------ */

/**
 * Erreurs fréquentes = erreurs non résolues, groupées par notion puis par cause,
 * triées par nombre décroissant (puis par date de la plus récente).
 * @param {ErrorEntry[]} errors
 */
export function frequentErrors(errors) {
  /** @type {Map<string, {topicId: string, count: number, lastAt: string, causes: Map<string, number>}>} */
  const groups = new Map();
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
      causes: [...g.causes]
        .map(([cause, count]) => ({ cause, count }))
        .sort((a, b) => b.count - a.count || a.cause.localeCompare(b.cause)),
    }))
    .sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt));
}

/**
 * @param {ErrorEntry[]} errors
 * @param {{topicId?: string, cause?: string, status?: 'open'|'resolved'|'all'}} [filter]
 */
export function filterErrors(errors, filter = {}) {
  const { topicId, cause, status = 'open' } = filter;
  return errors.filter(
    (e) =>
      (!topicId || e.topicId === topicId) &&
      (!cause || e.cause === cause) &&
      (status === 'all' || (status === 'open' ? !e.resolved : e.resolved)),
  );
}

/**
 * Tri par fréquence : une erreur est d'autant plus haut que sa combinaison
 * (notion, cause) revient souvent ; à égalité, la plus récente d'abord.
 * @param {ErrorEntry[]} errors
 */
export function sortErrorsByFrequency(errors) {
  /** @param {ErrorEntry} e */
  const key = (e) => `${e.topicId}|${e.cause}`;
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const e of errors) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  return [...errors].sort(
    (a, b) => (counts.get(key(b)) ?? 0) - (counts.get(key(a)) ?? 0) || b.at.localeCompare(a.at),
  );
}

/* ------------------------------------------------------------------ */
/* Temps passé et courbes                                              */
/* ------------------------------------------------------------------ */

/**
 * @param {{attempts: Attempt[], examSessions: ExamSession[], lessonReads: LessonRead[]}} data
 * @param {number} nowMs
 */
export function timeSpent({ attempts, examSessions, lessonReads }, nowMs) {
  let qcm = 0;
  let code = 0;
  let lessons = 0;
  let exams = 0;
  for (const a of attempts) {
    if (a.examSessionId) continue;
    if (a.kind === 'code') code += safeSec(a.timeSec);
    else qcm += safeSec(a.timeSec);
  }
  for (const r of lessonReads) lessons += safeSec(r.timeSec);
  for (const s of examSessions) exams += sessionTotalSec(s, nowMs);
  return { qcm, code, lessons, exams, total: qcm + code + lessons + exams };
}

/** Clé de jour local AAAA-MM-JJ. @param {number|Date} d */
export function dayKey(d) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Les n derniers jours (du plus ancien au plus récent), en heure locale. @param {number} n @param {number} nowMs */
export function lastDays(n, nowMs) {
  const now = new Date(nowMs);
  /** @type {{key: string, endMs: number}[]} */
  const days = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    days.push({ key: dayKey(start), endMs: end.getTime() });
  }
  return days;
}

/**
 * Activité par jour : nombre de réponses et de réponses justes.
 * @param {Attempt[]} attempts @param {number} n @param {number} nowMs
 */
export function dailyActivity(attempts, n, nowMs) {
  const days = lastDays(n, nowMs);
  /** @type {Map<string, {day: string, count: number, correct: number}>} */
  const map = new Map(days.map((d) => [d.key, { day: d.key, count: 0, correct: 0 }]));
  for (const a of attempts) {
    if (a.examSessionId) continue;
    const row = map.get(dayKey(Date.parse(a.at)));
    if (!row) continue;
    row.count += 1;
    if (a.correct) row.correct += 1;
  }
  return [...map.values()];
}

/**
 * Évolution de la maîtrise globale (en %) à la fin de chacun des n derniers jours.
 * @param {Question[]} questions @param {Attempt[]} attempts @param {number} n @param {number} nowMs
 */
export function masteryTimeline(questions, attempts, n, nowMs) {
  const known = new Set(questions.map((q) => q.id));
  const sorted = attempts
    .filter((a) => !a.examSessionId && known.has(a.questionId))
    .sort((a, b) => a.at.localeCompare(b.at));
  /** @type {Map<string, boolean>} */
  const state = new Map();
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

/** Nombre de jours (calendaires, heure locale) entre aujourd'hui et une date AAAA-MM-JJ. */
/** @param {string} dateStr @param {number} nowMs */
export function daysUntil(dateStr, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date(nowMs);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

/* ------------------------------------------------------------------ */
/* Répétition espacée (Leitner simplifiée)                             */
/* ------------------------------------------------------------------ */

/** Intervalle (jours) avant la prochaine révision, selon la boîte atteinte. */
export const LEITNER_INTERVAL_DAYS = { 1: 1, 2: 2, 3: 4, 4: 8, 5: 16 };

/**
 * Une question ratée entre en boîte 1 et doit être revue aujourd'hui.
 * Une question en révision réussie monte d'une boîte ; réussie en boîte 5, elle sort du système.
 * Une question jamais ratée n'entre pas dans le système.
 * @param {Review|undefined} current @param {string} questionId @param {boolean} correct @param {number} nowMs
 * @returns {{action: 'put', review: Review} | {action: 'delete'} | {action: 'none'}}
 */
export function updateReview(current, questionId, correct, nowMs) {
  const nowIso = new Date(nowMs).toISOString();
  if (!correct) return { action: 'put', review: { questionId, box: 1, dueAt: nowIso, updatedAt: nowIso } };
  if (!current) return { action: 'none' };
  if (current.box >= 5) return { action: 'delete' };
  const box = /** @type {2|3|4|5} */ (current.box + 1);
  const dueAt = new Date(nowMs + LEITNER_INTERVAL_DAYS[box] * DAY_MS).toISOString();
  return { action: 'put', review: { questionId, box, dueAt, updatedAt: nowIso } };
}

/** Révisions dues, boîtes basses d'abord. @param {Review[]} reviews @param {number} nowMs */
export function dueReviews(reviews, nowMs) {
  return reviews
    .filter((r) => Date.parse(r.dueAt) <= nowMs)
    .sort((a, b) => a.box - b.box || a.dueAt.localeCompare(b.dueAt));
}
