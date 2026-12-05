// @ts-check
import { describe, it, eq, assert } from './harness.js';
import { loadContent, loadLessonBody, loadExam } from '../src/content.js';
import { renderMarkdown } from '../src/ui/markdown.js';

describe('Contenu pédagogique', () => {
  it('thèmes, leçons, questions et examens se chargent', async () => {
    const c = await loadContent();
    eq(c.topics.length, 11);
    assert(c.lessons.length >= c.topics.length, 'au moins une leçon par thème');
    assert(c.questions.length >= 100, `${c.questions.length} questions`);
    eq(c.exams.length, 4);
  });

  it('chaque question est rattachée à un thème connu', async () => {
    const c = await loadContent();
    for (const q of c.questions) assert(c.topicById.has(q.topicId), `${q.id} -> ${q.topicId}`);
  });

  it('volume du MVP : 10 QCM et une leçon par thème ; 3 exercices par thème prioritaire de programmation', async () => {
    const c = await loadContent();
    for (const t of c.topics) {
      const n = c.questions.filter((q) => q.topicId === t.id && q.kind !== 'code').length;
      assert(n >= 10, `${t.id} : ${n} QCM`);
      assert(c.lessons.some((l) => l.topicId === t.id), `${t.id} : aucune leçon`);
    }
    for (const id of ['algo', 'sd', 'prog', 'repr']) {
      const n = c.questions.filter((q) => q.topicId === id && q.kind === 'code').length;
      assert(n >= 3, `${id} : ${n} exercices`);
    }
  });

  it('tout le contenu est marqué « à relire » tant qu’il n’est pas validé', async () => {
    const c = await loadContent();
    assert(c.questions.every((q) => typeof q.validated === 'boolean'));
    assert(c.lessons.every((l) => typeof l.validated === 'boolean'));
  });

  it('chaque leçon et chaque énoncé se rendent sans HTML brut', async () => {
    const c = await loadContent();
    for (const l of c.lessons) {
      const html = renderMarkdown(await loadLessonBody(l));
      assert(html.length > 500, `${l.id} trop courte`);
      assert(!/<script|<h1/.test(html), `${l.id} : HTML inattendu`);
    }
    for (const q of c.questions) {
      const html = renderMarkdown(`${q.prompt}\n\n${q.explanation}`);
      assert(!html.includes('<script'), q.id);
    }
  });

  it('chaque examen blanc se charge et a un barème positif', async () => {
    const c = await loadContent();
    for (const meta of c.exams) {
      const e = await loadExam(meta);
      const total = e.parts.flatMap((p) => p.questions).reduce((s, q) => s + q.points, 0);
      assert(total > 0, e.id);
      eq(e.durationMin, e.phases.reduce((s, p) => s + p.min, 0), e.id);
    }
  });
});
