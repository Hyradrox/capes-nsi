/** Opérations métier sur la progression. Chaque réponse est écrite dès qu'elle est validée. */
import { db, exportAll, uid } from './db';
import { putRecord, deleteRecord, writeTx } from './write';
import { updateReview } from '../stats/stats';
import type { Attempt, ErrorCause, ErrorEntry, ExamSession, LessonRead, Progress, Question } from '../types';

export async function loadProgress(): Promise<Progress> {
  const { meta: _meta, ...rest } = await exportAll();
  return rest;
}

/** Enregistre une tentative et met à jour la file de révision (Leitner). */
export async function recordAttempt(p: { question: Question; correct: boolean; answer: unknown; timeSec: number }): Promise<Attempt> {
  const now = Date.now();
  const attempt: Attempt = {
    id: uid(),
    questionId: p.question.id,
    topicId: p.question.topicId,
    at: new Date(now).toISOString(),
    correct: p.correct,
    answer: p.answer,
    timeSec: Math.max(0, Math.min(Math.round(p.timeSec), 4 * 3600)),
    kind: p.question.kind === 'code' ? 'code' : p.question.kind === 'sql' ? 'sql' : 'qcm',
  };
  await writeTx(['attempts', 'reviews'], async (w) => {
    await w.put('attempts', attempt);
    const next = updateReview(await db.reviews.get(p.question.id), p.question.id, p.correct, now);
    if (next.action === 'put') await w.put('reviews', next.review);
    else if (next.action === 'delete') await w.delete('reviews', p.question.id);
  });
  return attempt;
}

export async function logError(p: { topicId: string; questionId?: string; cause: ErrorCause; note?: string }): Promise<ErrorEntry> {
  const now = new Date().toISOString();
  const entry: ErrorEntry = { id: uid(), topicId: p.topicId, cause: p.cause, at: now, resolved: false, updatedAt: now };
  if (p.questionId) entry.questionId = p.questionId;
  if (p.note) entry.note = p.note.slice(0, 5000);
  await putRecord('errors', entry);
  return entry;
}

export async function updateError(entry: ErrorEntry, changes: Partial<ErrorEntry>): Promise<ErrorEntry> {
  const next: ErrorEntry = { ...entry, ...changes, updatedAt: new Date().toISOString() };
  if (!next.note) delete next.note;
  else next.note = next.note.slice(0, 5000);
  await putRecord('errors', next);
  return next;
}

export function deleteError(id: string): Promise<void> {
  return deleteRecord('errors', id);
}

export async function saveExamSession(session: ExamSession): Promise<void> {
  await putRecord('examSessions', { ...session, updatedAt: new Date().toISOString() });
}

export async function markLessonRead(lesson: { id: string; topicId: string }, timeSec: number): Promise<LessonRead> {
  const now = new Date().toISOString();
  const rec: LessonRead = {
    lessonId: lesson.id,
    topicId: lesson.topicId,
    readAt: now,
    timeSec: Math.max(0, Math.min(Math.round(timeSec), 2 * 3600)),
    updatedAt: now,
  };
  await putRecord('lessonReads', rec);
  return rec;
}
