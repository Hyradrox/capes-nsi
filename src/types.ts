/** Modèle de données (section 6 du cahier des charges, avec les extensions de docs/DECISIONS.md). */

// ---------- Contenu (fichiers du dossier content/, lecture seule) ----------

export type Priority = 'très haute' | 'haute' | 'moyenne' | 'basse';

export interface Topic {
  id: string;
  title: string;
  short: string;
  description: string;
  order: number;
  priority: Priority;
  programme: string[];
  parentId?: string;
}

export interface Choice {
  id: string;
  text: string;
  correct?: boolean;
}

export interface CodeTest {
  name: string;
  code: string;
}

export type QuestionKind = 'single' | 'multiple' | 'code' | 'sql';

export interface Question {
  id: string;
  topicId: string;
  kind: QuestionKind;
  title?: string;
  prompt: string;
  choices?: Choice[];
  /** Exercices Python : tests exécutés après le code de l'élève. */
  tests?: CodeTest[];
  starter?: string;
  solution?: string;
  /** Exercices SQL : base utilisée (fichier content/sql/<database>.sql) et ordre des lignes significatif ou non. */
  database?: string;
  ordered?: boolean;
  explanation: string;
  tags: string[];
  difficulty: 1 | 2 | 3;
  validated: boolean;
}

export interface QuestionBatch {
  topicId: string;
  questions: (Omit<Question, 'topicId'> & { topicId?: string })[];
}

export interface Resource {
  type: string;
  lang: 'fr' | 'en';
  title: string;
  url: string;
  note?: string;
}

export interface Lesson {
  id: string;
  topicId: string;
  title: string;
  order: number;
  validated: boolean;
  minutes: number;
  body: string;
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  points: number;
  corrige: string;
}

export interface ExamPart {
  id: string;
  title: string;
  intro?: string;
  questions: ExamQuestion[];
}

export interface ExamPhase {
  label: string;
  min: number;
}

export type ExamKind = 'ecrit1' | 'ecrit2' | 'oral1' | 'oral2';

export interface Exam {
  id: string;
  title: string;
  kind: ExamKind;
  durationMin: number;
  phases: ExamPhase[];
  intro: string;
  documents?: string;
  parts: ExamPart[];
  validated: boolean;
}

// ---------- Progression (IndexedDB, écrite par l'utilisateur) ----------

export interface Attempt {
  id: string;
  questionId: string;
  topicId: string;
  at: string;
  correct: boolean;
  answer: unknown;
  timeSec: number;
  kind?: 'qcm' | 'code' | 'sql';
  examSessionId?: string;
}

export type ErrorCause = 'concept' | 'syntaxe' | 'complexité' | 'preuve' | 'inattention' | 'temps';

export interface ErrorEntry {
  id: string;
  questionId?: string;
  topicId: string;
  at: string;
  cause: ErrorCause;
  note?: string;
  resolved: boolean;
  updatedAt?: string;
}

export type AnswerStatus = 'fait' | 'partiel' | 'non-fait';

export interface ExamSession {
  id: string;
  examId: string;
  startedAt: string;
  endedAt?: string;
  answered: Record<string, AnswerStatus>;
  scores: Record<string, number>;
  selfScore?: number;
  phaseIndex: number;
  phaseElapsedSec: number;
  totalSec: number;
  runningSince?: string;
  updatedAt?: string;
}

export interface LessonRead {
  lessonId: string;
  topicId: string;
  readAt: string;
  timeSec: number;
  updatedAt?: string;
}

export interface Review {
  questionId: string;
  box: 1 | 2 | 3 | 4 | 5;
  dueAt: string;
  updatedAt?: string;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

export interface AppData {
  attempts: Attempt[];
  errors: ErrorEntry[];
  examSessions: ExamSession[];
  lessonReads: LessonRead[];
  reviews: Review[];
  meta: MetaEntry[];
}

export type Progress = Omit<AppData, 'meta'>;
