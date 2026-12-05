// @ts-check
import { h, setTitle, pageHeader, breadcrumb, md, badge, unvalidatedBadge, formatDate, formatDuration, plural, emptyState, appendChildren } from '../dom.js';
import { loadContent, loadExam } from '../../content.js';
import { getAll, put, uid } from '../../db/db.js';
import { examCompletion, examScore, newSession, sessionTotalSec, examQuestions } from '../../stats/stats.js';
import { renderNotFound } from './notFound.js';

/** @typedef {import('../../types.js').Exam} Exam */
/** @typedef {import('../../types.js').ExamSession} ExamSession */

export const KIND_LABELS = {
  ecrit1: 'Écrit 1 · épreuve disciplinaire · 4 h · coefficient 3',
  ecrit2: 'Écrit 2 · épreuve disciplinaire appliquée · 4 h · coefficient 2',
  oral1: 'Oral 1 · exposé disciplinaire · préparation 2 h 30 puis 1 h · coefficient 5',
  oral2: 'Oral 2 · entretien avec le jury · 35 min · coefficient 3',
};

const OFFICIAL_LINKS = [
  ['Sujets zéro et sujets officiels (devenirenseignant.gouv.fr)', 'https://www.devenirenseignant.gouv.fr/exemples-de-sujets-des-concours-externes-bac3-de-recrutement-d-enseignants-1405'],
  ['Programme NSI de la session 2027', 'https://www.devenirenseignant.gouv.fr/les-programmes-des-concours-externes-bac3-de-recrutement-d-enseignants-du-second-degre-de-la-session-1781'],
  ['Calendrier de la session 2027', 'https://www.devenirenseignant.gouv.fr/le-calendrier-des-concours-de-recrutement-d-enseignants-du-second-degre-de-la-session-2027-1562'],
  ['Site du jury du CAPES NSI', 'https://capes-nsi.org'],
];

/** @param {ExamSession[]} sessions @param {string} examId */
function sessionsOf(sessions, examId) {
  return sessions.filter((s) => s.examId === examId).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Liste des sujets. @param {HTMLElement} view */
export async function renderList(view) {
  setTitle('Examens blancs');
  const [content, sessions] = await Promise.all([loadContent(), /** @type {Promise<ExamSession[]>} */ (getAll('examSessions'))]);
  const exams = await Promise.all(content.exams.map((m) => loadExam(m)));
  const now = Date.now();

  /** @param {Exam} exam */
  const card = (exam) => {
    const mine = sessionsOf(sessions, exam.id);
    const running = mine.find((s) => !s.endedAt);
    const lastDone = mine.find((s) => s.endedAt);
    return h(
      'li',
      {},
      h(
        'article',
        { class: 'card exam-card' },
        h('h3', { class: 'card-title' }, exam.title),
        h('p', { class: 'muted small' }, KIND_LABELS[exam.kind] ?? exam.kind, ' ', exam.validated ? null : unvalidatedBadge()),
        h('p', { class: 'small' }, `${plural(examQuestions(exam).length, 'question', 'questions')} · ${exam.durationMin >= 60 ? formatDuration(exam.durationMin * 60) : `${exam.durationMin} min`}`),
        lastDone
          ? h(
              'p',
              { class: 'small' },
              `Dernière fois le ${formatDate(lastDone.startedAt)} : complétion ${examCompletion(exam, lastDone).pct} %, note estimée ${examScore(exam, lastDone).sur20}/20.`,
            )
          : null,
        h(
          'div',
          { class: 'button-row' },
          running
            ? h('a', { class: 'btn btn-primary', href: `#/session/${running.id}` }, `Reprendre (${formatDuration(sessionTotalSec(running, now))} écoulées)`)
            : h('a', { class: 'btn btn-primary', href: `#/examen/${exam.id}` }, 'Commencer'),
          lastDone ? h('a', { class: 'btn btn-secondary', href: `#/session/${lastDone.id}` }, 'Voir la correction') : null,
        ),
      ),
    );
  };

  const ecrits = exams.filter((e) => e.kind === 'ecrit1' || e.kind === 'ecrit2');
  const oraux = exams.filter((e) => e.kind === 'oral1' || e.kind === 'oral2');
  view.append(
    pageHeader('Examens blancs', 'Sujets originaux construits sur le format officiel 2027, avec chronomètre et auto-évaluation.'),
    h('h2', {}, 'Épreuves écrites'),
    ecrits.length ? h('ul', { class: 'card-list' }, ecrits.map(card)) : emptyState('Aucun sujet écrit.'),
    h('h2', {}, 'Épreuves orales'),
    oraux.length ? h('ul', { class: 'card-list' }, oraux.map(card)) : emptyState('Aucun sujet oral.'),
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Sujets officiels'),
      h('p', { class: 'small' }, 'Entraînez-vous aussi sur les sujets publiés (sujets zéro, session 2026). Ils ne sont pas recopiés ici : ouvrez-les sur le site officiel.'),
      h('ul', {}, OFFICIAL_LINKS.map(([label, url]) => h('li', {}, h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label, h('span', { class: 'sr-only' }, ' (nouvel onglet)'))))),
    ),
  );
}

/** Présentation d'un sujet avant de lancer le chronomètre. @param {HTMLElement} view @param {{examId: string}} params */
export async function renderIntro(view, { examId }) {
  const content = await loadContent();
  const meta = content.examById.get(examId);
  if (!meta) return renderNotFound(view);
  const [exam, sessions] = await Promise.all([loadExam(meta), /** @type {Promise<ExamSession[]>} */ (getAll('examSessions'))]);
  setTitle(exam.title);
  const total = examQuestions(exam).reduce((s, q) => s + q.points, 0);
  const start = h('button', { class: 'btn btn-primary btn-lg', type: 'button' }, 'Lancer le chronomètre');
  start.addEventListener('click', async () => {
    const session = newSession(exam, uid(), new Date().toISOString());
    await put('examSessions', session);
    location.hash = `#/session/${session.id}`;
  });
  const mine = sessionsOf(sessions, exam.id);
  appendChildren(view, [
    breadcrumb([{ label: 'Examens blancs', href: '#/examens' }, { label: exam.title }]),
    pageHeader(exam.title, KIND_LABELS[exam.kind] ?? '', exam.validated ? null : h('p', {}, unvalidatedBadge())),
    h('section', { class: 'card' }, md(exam.intro)),
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Déroulement'),
      h('ol', {}, exam.phases.map((p) => h('li', {}, `${p.label} : ${p.min >= 60 ? formatDuration(p.min * 60) : `${p.min} min`}`))),
      h('p', { class: 'small' }, `${plural(examQuestions(exam).length, 'question', 'questions')}, barème total ${total} points (ramené sur 20). `, badge('Corrigé visible à la fin', 'info')),
      h('p', { class: 'small muted' }, 'Conseil : composez sur papier, sans document, comme le jour de l’épreuve. Marquez chaque question « fait », « partiel » ou « non fait » au fil de l’eau.'),
    ),
    h('div', { class: 'actionbar' }, start),
    mine.length
      ? h(
          'section',
          {},
          h('h2', {}, 'Vos passages'),
          h(
            'ul',
            { class: 'item-list' },
            mine.map((s) =>
              h(
                'li',
                {},
                h(
                  'a',
                  { class: 'item', href: `#/session/${s.id}` },
                  h('span', { class: 'item-main' }, `Le ${formatDate(s.startedAt)}`),
                  h('span', { class: 'item-meta' }, s.endedAt ? `Complétion ${examCompletion(exam, s).pct} % · ${examScore(exam, s).sur20}/20` : 'En cours'),
                ),
              ),
            ),
          ),
        )
      : null,
  ]);
}
