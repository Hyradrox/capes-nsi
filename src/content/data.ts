/**
 * Contenu pédagogique, regroupé par Vite à la construction (chargé une fois, dans un fichier à part).
 * Ajouter un fichier dans content/ suffit : aucun index à maintenir.
 */
import topicsFile from '../../content/topics.json';
import resourcesFile from '../../content/resources.json';
import type { Exam, Lesson, Question, QuestionBatch, Resource, Topic } from '../types';
import { countWords, parseFrontMatter } from './frontmatter';
import type { Content } from './content';

export const lessonFiles = import.meta.glob<string>('../../content/lessons/*.md', { query: '?raw', import: 'default', eager: true });
export const questionFiles = import.meta.glob<QuestionBatch>('../../content/questions/*.json', { import: 'default', eager: true });
export const examFiles = import.meta.glob<Exam>('../../content/exams/*.json', { import: 'default', eager: true });
export const sqlFiles = import.meta.glob<string>('../../content/sql/*.sql', { query: '?raw', import: 'default', eager: true });

const fileName = (path: string) => path.split('/').pop() ?? path;

export function buildContent(): Content {
  const topics = [...(topicsFile.topics as Topic[])].sort((a, b) => a.order - b.order);

  const lessons: Lesson[] = Object.entries(lessonFiles)
    .map(([path, text]) => {
      const parsed = parseFrontMatter(text);
      if (!parsed) throw new Error(`En-tête manquant : ${fileName(path)}`);
      const { meta, body } = parsed;
      return {
        id: String(meta.id),
        topicId: String(meta.topicId),
        title: String(meta.title),
        order: Number(meta.order ?? 0),
        validated: meta.validated === true,
        minutes: Math.max(3, Math.round(countWords(body) / 180)),
        body,
      };
    })
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  const questions: Question[] = Object.keys(questionFiles)
    .sort()
    .flatMap((path) => {
      const batch = questionFiles[path];
      return batch.questions.map((q) => {
        const defaults: Pick<Question, 'tags' | 'difficulty' | 'validated'> = { tags: [], difficulty: 1, validated: false };
        return { ...defaults, ...(q as Partial<Question>), topicId: q.topicId ?? batch.topicId } as Question;
      });
    });

  const order: Record<string, number> = { ecrit1: 0, ecrit2: 1, oral1: 2, oral2: 3 };
  const exams = Object.values(examFiles).sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.id.localeCompare(b.id));

  const sqlDatabases: Record<string, string> = {};
  for (const [path, text] of Object.entries(sqlFiles)) sqlDatabases[fileName(path).replace(/\.sql$/, '')] = text;

  return {
    topics,
    lessons,
    questions,
    exams,
    sqlDatabases,
    resources: resourcesFile.topics as Record<string, Resource[]>,
    topicById: new Map(topics.map((t) => [t.id, t])),
    lessonById: new Map(lessons.map((l) => [l.id, l])),
    questionById: new Map(questions.map((q) => [q.id, q])),
    examById: new Map(exams.map((e) => [e.id, e])),
  };
}
