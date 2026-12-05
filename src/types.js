// @ts-check
/**
 * Types partagés (JSDoc). Ce fichier ne contient aucun code exécuté :
 * il documente le modèle de données du cahier des charges (section 6).
 *
 * --- Contenu (fichiers du dossier content/, lecture seule) ---
 * @typedef {{id: string, title: string, short?: string, order: number,
 *   priority: 'très haute'|'haute'|'moyenne'|'basse', parentId?: string,
 *   description?: string, programme?: string[]}} Topic
 * @typedef {{id: string, text: string, correct?: boolean}} Choice
 * @typedef {{name: string, code: string}} CodeTest
 * @typedef {{id: string, topicId: string, kind: 'single'|'multiple'|'code',
 *   title?: string, prompt: string, choices?: Choice[], tests?: CodeTest[],
 *   starter?: string, solution?: string, explanation: string, tags: string[],
 *   difficulty: 1|2|3, validated: boolean}} Question
 * @typedef {{id: string, topicId: string, title: string, file: string,
 *   order: number, validated: boolean, minutes: number}} LessonMeta
 * @typedef {{id: string, prompt: string, points: number, corrige: string}} ExamQuestion
 * @typedef {{id: string, title: string, intro?: string, questions: ExamQuestion[]}} ExamPart
 * @typedef {{label: string, min: number}} ExamPhase
 * @typedef {{id: string, title: string, kind: 'ecrit1'|'ecrit2'|'oral1'|'oral2',
 *   durationMin: number, phases: ExamPhase[], intro: string, documents?: string,
 *   parts: ExamPart[], validated: boolean}} Exam
 * @typedef {{id: string, title: string, kind: Exam['kind'], file: string,
 *   durationMin: number, questionCount: number, validated: boolean}} ExamMeta
 *
 * --- Progression (IndexedDB, écrite par l'utilisateur) ---
 * @typedef {{id: string, questionId: string, topicId: string, at: string,
 *   correct: boolean, answer: unknown, timeSec: number, kind?: 'qcm'|'code',
 *   examSessionId?: string}} Attempt
 * @typedef {'concept'|'syntaxe'|'complexité'|'preuve'|'inattention'|'temps'} ErrorCause
 * @typedef {{id: string, questionId?: string, topicId: string, at: string,
 *   cause: ErrorCause, note?: string, resolved: boolean, updatedAt?: string}} ErrorEntry
 * @typedef {'fait'|'partiel'|'non-fait'} AnswerStatus
 * @typedef {{id: string, examId: string, startedAt: string, endedAt?: string,
 *   answered: Record<string, AnswerStatus>, scores: Record<string, number>,
 *   selfScore?: number, phaseIndex: number, phaseElapsedSec: number,
 *   totalSec: number, runningSince?: string, updatedAt?: string}} ExamSession
 * @typedef {{lessonId: string, topicId: string, readAt: string, timeSec: number,
 *   updatedAt?: string}} LessonRead
 * @typedef {{questionId: string, box: 1|2|3|4|5, dueAt: string, updatedAt?: string}} Review
 * @typedef {{key: string, value: unknown}} MetaEntry
 * @typedef {{attempts: Attempt[], errors: ErrorEntry[], examSessions: ExamSession[],
 *   lessonReads: LessonRead[], reviews: Review[], meta: MetaEntry[]}} AppData
 */
export {};
