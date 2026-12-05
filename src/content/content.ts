import { createContext, useContext } from 'react';
import type { Exam, Lesson, Question, Resource, Topic } from '../types';

export interface Content {
  topics: Topic[];
  lessons: Lesson[];
  questions: Question[];
  exams: Exam[];
  /** Scripts SQL (création et remplissage) des bases d'exercices, par nom. */
  sqlDatabases: Record<string, string>;
  /** Vidéos, animations, cours et exercices externes, par thème. */
  resources: Record<string, Resource[]>;
  topicById: Map<string, Topic>;
  lessonById: Map<string, Lesson>;
  questionById: Map<string, Question>;
  examById: Map<string, Exam>;
}

let promise: Promise<Content> | null = null;

/** Charge le contenu (fichier séparé, mis en cache pour le hors ligne). */
export function loadContent(): Promise<Content> {
  promise ??= import('./data').then((m) => m.buildContent());
  return promise;
}

export interface ContentState {
  content: Content | null;
  error: unknown;
}

export const ContentContext = createContext<ContentState>({ content: null, error: null });

/** État du chargement du contenu (pour la mise en page, qui s'affiche avant le contenu). */
export function useContentState(): ContentState {
  return useContext(ContentContext);
}

/** Contenu chargé : à utiliser dans les écrans (affichés seulement une fois le contenu prêt). */
export function useContent(): Content {
  const { content } = useContext(ContentContext);
  if (!content) throw new Error('Contenu non chargé.');
  return content;
}

export function isPractice(q: Question): boolean {
  return q.kind === 'code' || q.kind === 'sql';
}
