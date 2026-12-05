// @ts-check
/**
 * Opérations métier sur la progression : enregistrer une réponse, une erreur,
 * une lecture de leçon. Chaque réponse est écrite dès qu'elle est validée.
 */
import { exportAll, get, put, remove, uid } from './db.js';
import { updateReview } from '../stats/stats.js';

/** @typedef {import('../types.js').Question} Question */
/** @typedef {import('../types.js').ErrorEntry} ErrorEntry */
/** @typedef {import('../types.js').ErrorCause} ErrorCause */

/** Toute la progression (sans les réglages). */
export async function loadProgress() {
  const { meta: _meta, ...rest } = await exportAll();
  return rest;
}

/**
 * Enregistre une tentative et met à jour la file de révision.
 * @param {{question: Question, correct: boolean, answer: unknown, timeSec: number}} p
 */
export async function recordAttempt({ question, correct, answer, timeSec }) {
  const now = Date.now();
  const attempt = {
    id: uid(),
    questionId: question.id,
    topicId: question.topicId,
    at: new Date(now).toISOString(),
    correct,
    answer,
    timeSec: Math.max(0, Math.min(Math.round(timeSec), 4 * 3600)),
    kind: question.kind === 'code' ? 'code' : 'qcm',
  };
  await put('attempts', attempt);
  const current = await get('reviews', question.id);
  const next = updateReview(current, question.id, correct, now);
  if (next.action === 'put') await put('reviews', next.review);
  else if (next.action === 'delete') await remove('reviews', question.id);
  return attempt;
}

/**
 * @param {{topicId: string, questionId?: string, cause: ErrorCause, note?: string}} p
 * @returns {Promise<ErrorEntry>}
 */
export async function logError({ topicId, questionId, cause, note }) {
  const now = new Date().toISOString();
  /** @type {ErrorEntry} */
  const entry = { id: uid(), topicId, cause, at: now, resolved: false, updatedAt: now };
  if (questionId) entry.questionId = questionId;
  if (note) entry.note = note.slice(0, 5000);
  await put('errors', entry);
  return entry;
}

/** @param {ErrorEntry} entry @param {Partial<ErrorEntry>} changes */
export async function updateError(entry, changes) {
  const next = { ...entry, ...changes, updatedAt: new Date().toISOString() };
  if (next.note === '') delete next.note;
  await put('errors', next);
  return next;
}

/** @param {{id: string, topicId: string}} lesson @param {number} timeSec */
export async function markLessonRead(lesson, timeSec) {
  const now = new Date().toISOString();
  const rec = {
    lessonId: lesson.id,
    topicId: lesson.topicId,
    readAt: now,
    timeSec: Math.max(0, Math.min(Math.round(timeSec), 2 * 3600)),
    updatedAt: now,
  };
  await put('lessonReads', rec);
  return rec;
}
