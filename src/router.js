// @ts-check
/** Routage par fragment d'URL (#/...) : fonctionne sur GitHub Pages sans configuration serveur. */
import * as home from './ui/screens/home.js';
import * as learn from './ui/screens/learn.js';
import * as topic from './ui/screens/topic.js';
import * as lesson from './ui/screens/lesson.js';
import * as quiz from './ui/screens/quiz.js';
import * as exercise from './ui/screens/exercise.js';
import * as exams from './ui/screens/exams.js';
import * as examSession from './ui/screens/examSession.js';
import * as errors from './ui/screens/errors.js';
import * as bilan from './ui/screens/bilan.js';
import * as settings from './ui/screens/settings.js';
import * as notFound from './ui/screens/notFound.js';

/**
 * @typedef {(view: HTMLElement, params: any, query: Record<string, string>) => Promise<void | (() => void)> | void | (() => void)} RenderFn
 * @typedef {{pattern: RegExp, keys?: string[], nav: string, render: RenderFn, remember?: boolean}} Route
 */

/** @type {Route[]} */
export const ROUTES = [
  { pattern: /^\/?$/, nav: 'accueil', render: home.render },
  { pattern: /^\/apprendre\/?$/, nav: 'apprendre', render: learn.render },
  { pattern: /^\/apprendre\/([\w-]+)$/, keys: ['topicId'], nav: 'apprendre', render: topic.render, remember: true },
  { pattern: /^\/lecon\/([\w-]+)$/, keys: ['lessonId'], nav: 'apprendre', render: lesson.render, remember: true },
  { pattern: /^\/qcm\/([\w-]+)$/, keys: ['topicId'], nav: 'apprendre', render: quiz.render, remember: true },
  { pattern: /^\/entrainement$/, nav: 'apprendre', render: quiz.render },
  { pattern: /^\/exercice\/([\w-]+)$/, keys: ['questionId'], nav: 'apprendre', render: exercise.render, remember: true },
  { pattern: /^\/examens\/?$/, nav: 'examens', render: exams.renderList },
  { pattern: /^\/examen\/([\w-]+)$/, keys: ['examId'], nav: 'examens', render: exams.renderIntro },
  { pattern: /^\/session\/([\w-]+)$/, keys: ['sessionId'], nav: 'examens', render: examSession.render },
  { pattern: /^\/erreurs\/?$/, nav: 'erreurs', render: errors.render },
  { pattern: /^\/bilan\/?$/, nav: 'bilan', render: bilan.render },
  { pattern: /^\/reglages\/?$/, nav: 'reglages', render: settings.render },
];

/** @type {Route} */
export const NOT_FOUND = { pattern: /$^/, nav: '', render: notFound.render };

/**
 * @param {string} hash ex. « #/qcm/algo?filtre=non-maitrisees »
 * @returns {{route: Route, params: Record<string, string>, query: Record<string, string>}}
 */
export function resolveRoute(hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const qIndex = raw.indexOf('?');
  const path = qIndex === -1 ? raw : raw.slice(0, qIndex);
  const query = Object.fromEntries(new URLSearchParams(qIndex === -1 ? '' : raw.slice(qIndex + 1)));
  for (const route of ROUTES) {
    const m = route.pattern.exec(path);
    if (!m) continue;
    /** @type {Record<string, string>} */
    const params = {};
    (route.keys ?? []).forEach((k, i) => {
      params[k] = decodeURIComponent(m[i + 1]);
    });
    return { route, params, query };
  }
  return { route: NOT_FOUND, params: {}, query };
}
