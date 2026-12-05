/** Validation de tout le contenu pédagogique (remplace l'ancien tools/prepare.py). */
import { describe, expect, it } from 'vitest';
import topicsFile from '../content/topics.json';
import { buildContent, lessonFiles, questionFiles } from '../src/content/data';
import { parseFrontMatter } from '../src/content/frontmatter';
import { renderMarkdown, splitDirectives } from '../src/ui/markdown';
import { VIZ } from '../src/viz/steps';

const content = buildContent();
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const PRIORITIES = ['très haute', 'haute', 'moyenne', 'basse'];

describe('thèmes', () => {
  it('identifiants uniques, champs complets, priorités connues', () => {
    const ids = topicsFile.topics.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of topicsFile.topics) {
      expect(t.id).toMatch(ID_RE);
      expect(t.title && t.short && t.description).toBeTruthy();
      expect(PRIORITIES).toContain(t.priority);
      expect(Array.isArray(t.programme) && t.programme.length > 0).toBe(true);
    }
  });
});

describe('leçons', () => {
  for (const [path, text] of Object.entries(lessonFiles)) {
    const name = path.split('/').pop();
    it(`${name} : en-tête, thème, titres, blocs de code`, () => {
      const parsed = parseFrontMatter(text);
      expect(parsed, 'en-tête YAML').not.toBeNull();
      const { meta, body } = parsed!;
      expect(String(meta.id)).toMatch(ID_RE);
      expect(content.topicById.has(String(meta.topicId)), `topicId ${meta.topicId}`).toBe(true);
      expect(typeof meta.validated).toBe('boolean');
      expect(typeof meta.order).toBe('number');
      let inCode = false;
      body.split('\n').forEach((line, n) => {
        if (line.trimStart().startsWith('```')) inCode = !inCode;
        else if (!inCode) expect(/^# /.test(line), `ligne ${n + 1} : utiliser ## (la page a déjà son h1)`).toBe(false);
      });
      expect(inCode, 'bloc ``` non fermé').toBe(false);
      const html = renderMarkdown(body);
      expect(html.length).toBeGreaterThan(1500);
      expect(html).not.toMatch(/<script|<h1/);
    });
  }

  it('identifiants uniques', () => {
    const ids = content.lessons.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('questions', () => {
  it('identifiants uniques et valides sur tous les fichiers', () => {
    const ids = content.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(ID_RE);
  });

  for (const [path, batch] of Object.entries(questionFiles)) {
    const name = path.split('/').pop();
    it(`${name} : structure de chaque question`, () => {
      expect(content.topicById.has(batch.topicId), `topicId du lot ${batch.topicId}`).toBe(true);
      for (const q of batch.questions) {
        const where = `${name} [${q.id}]`;
        const topicId = q.topicId ?? batch.topicId;
        expect(content.topicById.has(topicId), where).toBe(true);
        expect(['single', 'multiple', 'code', 'sql'], where).toContain(q.kind);
        expect(q.prompt?.trim() && q.explanation?.trim(), where).toBeTruthy();
        expect([1, 2, 3], where).toContain(q.difficulty);
        expect(typeof q.validated, where).toBe('boolean');
        if (q.kind === 'single' || q.kind === 'multiple') {
          const choices = q.choices ?? [];
          expect(choices.length, where).toBeGreaterThanOrEqual(2);
          expect(new Set(choices.map((c) => c.id)).size, where).toBe(choices.length);
          const nOk = choices.filter((c) => c.correct === true).length;
          if (q.kind === 'single') expect(nOk, `${where} : une seule bonne réponse`).toBe(1);
          else expect(nOk, where).toBeGreaterThanOrEqual(1);
          for (const c of choices) expect(c.text.trim(), where).toBeTruthy();
        }
        if (q.kind === 'code') {
          expect(q.title && q.starter && q.solution, where).toBeTruthy();
          expect((q.tests ?? []).length, where).toBeGreaterThan(0);
        }
        if (q.kind === 'sql') {
          expect(q.title && q.starter && q.solution, where).toBeTruthy();
          expect(content.sqlDatabases[q.database ?? ''], `${where} : base ${q.database}`).toBeTruthy();
        }
        expect(renderMarkdown(`${q.prompt}\n\n${q.explanation}`)).not.toContain('<script');
      }
    });
  }
});

describe('examens blancs', () => {
  for (const exam of content.exams) {
    it(`${exam.id} : phases, barème, questions`, () => {
      expect(['ecrit1', 'ecrit2', 'oral1', 'oral2']).toContain(exam.kind);
      expect(exam.durationMin).toBe(exam.phases.reduce((s, p) => s + p.min, 0));
      const qs = exam.parts.flatMap((p) => p.questions);
      expect(qs.length).toBeGreaterThan(0);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      for (const q of qs) {
        expect(q.points).toBeGreaterThan(0);
        expect(q.prompt.trim() && q.corrige.trim()).toBeTruthy();
      }
    });
  }
});

describe('volume du MVP (section 7 du cahier des charges)', () => {
  it('chaque thème : au moins une leçon et 10 QCM', () => {
    for (const t of content.topics) {
      expect(content.lessons.some((l) => l.topicId === t.id), `${t.id} : leçon`).toBe(true);
      const n = content.questions.filter((q) => q.topicId === t.id && (q.kind === 'single' || q.kind === 'multiple')).length;
      expect(n, `${t.id} : QCM`).toBeGreaterThanOrEqual(10);
    }
  });

  it('3 exercices par thème prioritaire de programmation, des exercices SQL, 2 écrits blancs', () => {
    for (const id of ['algo', 'sd', 'prog', 'repr']) {
      expect(content.questions.filter((q) => q.topicId === id && q.kind === 'code').length, id).toBeGreaterThanOrEqual(3);
    }
    expect(content.questions.filter((q) => q.kind === 'sql').length).toBeGreaterThanOrEqual(5);
    expect(content.exams.filter((e) => e.kind === 'ecrit1').length).toBeGreaterThanOrEqual(1);
    expect(content.exams.filter((e) => e.kind === 'ecrit2').length).toBeGreaterThanOrEqual(1);
  });
});

describe('aides à la compréhension', () => {
  const routes = (url: string): boolean => {
    const [path] = url.slice(1).split('?');
    const [, first, second] = path.split('/');
    if (first === 'lecon') return content.lessonById.has(second);
    if (first === 'apprendre' || first === 'qcm') return !second || content.topicById.has(second);
    if (first === 'exercice') return content.questionById.has(second);
    return ['bac-a-sable', 'entrainement', 'examens', 'erreurs', 'bilan', 'reglages', ''].includes(first);
  };

  it('chaque animation [[pasapas:…]] existe', () => {
    for (const l of content.lessons) {
      for (const seg of splitDirectives(l.body)) {
        if (seg.kind === 'viz') expect(VIZ[seg.id], `${l.id} : animation ${seg.id}`).toBeDefined();
      }
    }
  });

  it('les liens internes des leçons mènent à une page existante', () => {
    for (const l of content.lessons) {
      for (const m of l.body.matchAll(/\]\((#\/[^)\s]*)\)/g)) expect(routes(m[1]), `${l.id} : ${m[1]}`).toBe(true);
    }
  });

  it('ressources : thème connu, type, langue, adresse https ou interne', () => {
    for (const [topicId, list] of Object.entries(content.resources)) {
      expect(content.topicById.has(topicId), topicId).toBe(true);
      expect(list.length, topicId).toBeGreaterThan(0);
      for (const r of list) {
        expect(r.title.trim() && r.type.trim(), `${topicId} : ${r.title}`).toBeTruthy();
        expect(['fr', 'en']).toContain(r.lang);
        expect(r.url.startsWith('https://') || routes(r.url), `${topicId} : ${r.url}`).toBe(true);
      }
    }
  });

  it('la leçon « Partir de zéro » existe et ouvre le thème Algorithmique', () => {
    const l = content.lessonById.get('algo-0-partir-de-zero');
    expect(l?.topicId).toBe('algo');
    const algo = content.lessons.filter((x) => x.topicId === 'algo').sort((a, b) => a.order - b.order);
    expect(algo[0].id).toBe('algo-0-partir-de-zero');
  });
});
