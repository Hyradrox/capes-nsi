// @ts-check
/**
 * Chargement du contenu pédagogique (dossier content/, en lecture seule).
 * content/index.json est généré par tools/prepare.py à partir des fichiers.
 */

/** @typedef {import('./types.js').Topic} Topic */
/** @typedef {import('./types.js').Question} Question */
/** @typedef {import('./types.js').LessonMeta} LessonMeta */
/** @typedef {import('./types.js').ExamMeta} ExamMeta */
/** @typedef {import('./types.js').Exam} Exam */

const ROOT = new URL('../', import.meta.url);

/**
 * @typedef {{topics: Topic[], lessons: LessonMeta[], questions: Question[], exams: ExamMeta[],
 *   topicById: Map<string, Topic>, lessonById: Map<string, LessonMeta>,
 *   questionById: Map<string, Question>, examById: Map<string, ExamMeta>}} Content
 */

/** @type {Promise<Content> | null} */
let contentPromise = null;

/** @param {string} path */
async function fetchJson(path) {
  const res = await fetch(new URL(path, ROOT));
  if (!res.ok) throw new Error(`Impossible de charger ${path} (code ${res.status}).`);
  return res.json();
}

/** @returns {Promise<Content>} */
export function loadContent() {
  if (!contentPromise) {
    contentPromise = (async () => {
      const [topicsFile, index] = await Promise.all([fetchJson('content/topics.json'), fetchJson('content/index.json')]);
      /** @type {{topicId: string, questions: any[]}[]} */
      const batches = await Promise.all(index.questionFiles.map((/** @type {string} */ f) => fetchJson(`content/${f}`)));
      /** @type {Question[]} */
      const questions = batches.flatMap((b) =>
        b.questions.map((q) => ({ topicId: b.topicId, tags: [], difficulty: 1, validated: false, ...q })),
      );
      /** @type {Topic[]} */
      const topics = [...topicsFile.topics].sort((a, b) => a.order - b.order);
      /** @type {LessonMeta[]} */
      const lessons = [...index.lessons].sort((a, b) => a.order - b.order);
      /** @type {ExamMeta[]} */
      const exams = index.exams;
      return {
        topics,
        lessons,
        questions,
        exams,
        topicById: new Map(topics.map((t) => [t.id, t])),
        lessonById: new Map(lessons.map((l) => [l.id, l])),
        questionById: new Map(questions.map((q) => [q.id, q])),
        examById: new Map(exams.map((e) => [e.id, e])),
      };
    })().catch((e) => {
      contentPromise = null;
      throw e;
    });
  }
  return contentPromise;
}

/** Retire l'en-tête YAML (front matter) d'une leçon. @param {string} md */
export function stripFrontMatter(md) {
  return md.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, '');
}

/** @param {LessonMeta} lesson */
export async function loadLessonBody(lesson) {
  const res = await fetch(new URL(`content/${lesson.file}`, ROOT));
  if (!res.ok) throw new Error(`Impossible de charger la leçon (code ${res.status}).`);
  return stripFrontMatter(await res.text());
}

/** @param {ExamMeta} meta @returns {Promise<Exam>} */
export function loadExam(meta) {
  return fetchJson(`content/${meta.file}`);
}

/** Source Python commune du banc de test (exécuté par Pyodide). */
export async function loadHarness() {
  const res = await fetch(new URL('src/python/harness.py', ROOT));
  if (!res.ok) throw new Error('Banc de test Python introuvable.');
  return res.text();
}
