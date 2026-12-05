// @ts-check
import { h, setTitle, breadcrumb, pageHeader, md, verdict, progressBar, emptyState, unvalidatedBadge, plural } from '../dom.js';
import { renderInline } from '../markdown.js';
import { loadContent } from '../../content.js';
import { loadProgress, recordAttempt, logError, updateError } from '../../db/repo.js';
import { dueReviews, lastAttempts, percent } from '../../stats/stats.js';
import { errorEditor } from '../errorEditor.js';
import { renderNotFound } from './notFound.js';

/** @typedef {import('../../types.js').Question} Question */

/**
 * Série de QCM : par thème (#/qcm/:topicId), révision du jour (#/entrainement?mode=revoir)
 * ou liste de questions (#/entrainement?ids=a,b&titre=...).
 * @param {HTMLElement} view @param {{topicId?: string}} params @param {Record<string, string>} query
 */
export async function render(view, params, query) {
  const [content, progress] = await Promise.all([loadContent(), loadProgress()]);
  const last = lastAttempts(progress.attempts);
  /** @type {Question[]} */
  let questions = [];
  let title = 'Entraînement';
  /** @type {{label: string, href?: string}[]} */
  let crumbs = [];
  let backHref = '#/';

  if (params.topicId) {
    const topic = content.topicById.get(params.topicId);
    if (!topic) return renderNotFound(view);
    questions = content.questions.filter((q) => q.topicId === topic.id && q.kind !== 'code');
    if (query.filtre === 'non-maitrisees') questions = questions.filter((q) => !last.get(q.id)?.correct);
    title = `QCM : ${topic.title}`;
    backHref = `#/apprendre/${topic.id}`;
    crumbs = [{ label: 'Apprendre', href: '#/apprendre' }, { label: topic.title, href: backHref }, { label: 'QCM' }];
  } else if (query.mode === 'revoir') {
    questions = dueReviews(progress.reviews, Date.now())
      .map((r) => content.questionById.get(r.questionId))
      .filter((q) => q !== undefined);
    title = 'Révision du jour';
    crumbs = [{ label: 'Accueil', href: '#/' }, { label: 'Révision du jour' }];
  } else if (query.ids) {
    questions = query.ids
      .split(',')
      .map((id) => content.questionById.get(id))
      .filter((q) => q !== undefined);
    title = query.titre ? query.titre.slice(0, 80) : 'Retravailler mes erreurs';
    backHref = '#/erreurs';
    crumbs = [{ label: 'Erreurs', href: '#/erreurs' }, { label: title }];
  }
  setTitle(title);
  view.append(breadcrumb(crumbs), pageHeader(title));
  if (!questions.length) {
    view.append(emptyState('Aucune question à proposer ici pour le moment.', h('a', { class: 'btn btn-secondary', href: backHref }, 'Retour')));
    return;
  }

  /** @type {Map<string, import('../../types.js').ErrorEntry[]>} */
  const openErrors = new Map();
  for (const e of progress.errors) {
    if (e.resolved || !e.questionId) continue;
    openErrors.set(e.questionId, [...(openErrors.get(e.questionId) ?? []), e]);
  }

  const container = h('div', { class: 'quiz' });
  view.append(container);
  /** @type {{q: Question, correct: boolean}[]} */
  const results = [];
  let index = 0;

  const focusFirst = (/** @type {HTMLElement} */ el) => {
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: false });
  };

  function next() {
    index += 1;
    if (index < questions.length) showQuestion();
    else showSummary();
    window.scrollTo({ top: 0 });
  }

  function showQuestion() {
    const q = questions[index];
    const shownAt = Date.now();
    const header = h(
      'div',
      { class: 'quiz-head' },
      h('p', { class: 'quiz-counter' }, `Question ${index + 1} sur ${questions.length}`, q.validated ? null : unvalidatedBadge()),
      h('div', { class: 'progress progress-thin', 'aria-hidden': 'true' }, h('div', { class: 'progress-fill', style: `width:${percent(index, questions.length)}%` })),
    );

    if (q.kind === 'code') {
      container.replaceChildren(
        header,
        h(
          'section',
          { class: 'card' },
          h('h2', { class: 'card-title' }, `Exercice de code : ${q.title ?? q.id}`),
          h('p', {}, 'Cet exercice s’ouvre dans l’éditeur Python.'),
          h('div', { class: 'button-row' }, h('a', { class: 'btn btn-primary', href: `#/exercice/${q.id}` }, 'Ouvrir l’exercice'), h('button', { class: 'btn btn-secondary', type: 'button', onclick: next }, 'Passer')),
        ),
      );
      return;
    }

    const multiple = q.kind === 'multiple';
    const choices = q.choices ?? [];
    const hintId = `hint-${q.id}`;
    const fieldset = h(
      'fieldset',
      { class: 'choices', 'aria-describedby': hintId },
      h('legend', { class: 'sr-only' }, 'Réponses proposées'),
      choices.map((c) => {
        const id = `c-${q.id}-${c.id}`;
        return h(
          'label',
          { class: 'choice', for: id, dataset: { choice: c.id } },
          h('input', { type: multiple ? 'checkbox' : 'radio', name: 'choice', id, value: c.id }),
          h('span', { class: 'choice-text', html: renderInline(c.text) }),
          h('span', { class: 'choice-mark' }),
        );
      }),
    );
    const feedback = h('div', { class: 'feedback-zone' });
    const validateBtn = /** @type {HTMLButtonElement} */ (h('button', { class: 'btn btn-primary', type: 'submit', disabled: true }, 'Valider'));
    const actionbar = h('div', { class: 'actionbar' }, validateBtn);
    const form = /** @type {HTMLFormElement} */ (
      h(
        'form',
        { class: 'quiz-form', novalidate: true },
        h('div', { class: 'quiz-prompt' }, md(q.prompt)),
        h('p', { id: hintId, class: 'muted small' }, multiple ? 'Plusieurs réponses possibles : cochez toutes les réponses justes.' : 'Une seule réponse juste.'),
        fieldset,
        feedback,
        actionbar,
      )
    );
    form.addEventListener('change', () => {
      validateBtn.disabled = !form.querySelector('input:checked');
    });
    let answered = false;
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (answered || !form.querySelector('input:checked')) return;
      answered = true;
      const selected = [...form.querySelectorAll('input:checked')].map((i) => /** @type {HTMLInputElement} */ (i).value);
      const good = choices.filter((c) => c.correct).map((c) => c.id);
      const correct = selected.length === good.length && selected.every((id) => good.includes(id));
      for (const input of form.querySelectorAll('input')) /** @type {HTMLInputElement} */ (input).disabled = true;
      for (const label of form.querySelectorAll('label.choice')) {
        const cid = /** @type {HTMLElement} */ (label).dataset.choice ?? '';
        const isGood = good.includes(cid);
        const isSel = selected.includes(cid);
        const mark = /** @type {HTMLElement} */ (label.querySelector('.choice-mark'));
        if (isGood) {
          label.classList.add('is-correct');
          mark.replaceChildren(verdict(true, isSel ? 'Votre réponse, juste' : 'Réponse juste'));
        } else if (isSel) {
          label.classList.add('is-wrong');
          mark.replaceChildren(verdict(false, 'Votre réponse, fausse'));
        }
      }
      await recordAttempt({ question: q, correct, answer: selected, timeSec: (Date.now() - shownAt) / 1000 });
      results.push({ q, correct });

      const box = h(
        'section',
        { class: `feedback ${correct ? 'feedback-ok' : 'feedback-ko'}`, 'aria-label': 'Correction' },
        h('p', { class: 'feedback-title' }, verdict(correct, correct ? 'Bonne réponse' : 'Réponse incorrecte')),
        h('div', { class: 'feedback-expl' }, h('h3', { class: 'small-title' }, 'Explication'), md(q.explanation)),
      );
      if (!correct) {
        const entry = await logError({ topicId: q.topicId, questionId: q.id, cause: 'concept' });
        box.append(errorEditor(entry, 'Erreur ajoutée au journal. Précisez sa cause :'));
      } else {
        const addBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, 'Ajouter quand même au journal des erreurs');
        addBtn.addEventListener('click', async () => {
          const entry = await logError({ topicId: q.topicId, questionId: q.id, cause: 'inattention' });
          addBtn.replaceWith(errorEditor(entry, 'Ajouté au journal (par exemple, réponse trouvée au hasard) :'));
        });
        box.append(addBtn);
        const open = openErrors.get(q.id) ?? [];
        if (open.length) {
          const resolveBtn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button' }, `Marquer ${plural(open.length, 'erreur précédente', 'erreurs précédentes')} comme résolue${open.length > 1 ? 's' : ''}`);
          resolveBtn.addEventListener('click', async () => {
            for (const e of open) await updateError(e, { resolved: true });
            openErrors.delete(q.id);
            resolveBtn.replaceWith(h('p', { class: 'small' }, verdict(true, 'Erreurs marquées comme résolues.')));
          });
          box.append(resolveBtn);
        }
      }
      feedback.replaceChildren(box);
      const nextBtn = h('button', { class: 'btn btn-primary', type: 'button' }, index + 1 < questions.length ? 'Suivant' : 'Voir le bilan');
      nextBtn.addEventListener('click', next);
      actionbar.replaceChildren(nextBtn);
      focusFirst(/** @type {HTMLElement} */ (box.querySelector('.feedback-title')));
    });

    container.replaceChildren(header, form);
  }

  function showSummary() {
    const ok = results.filter((r) => r.correct).length;
    const wrong = results.filter((r) => !r.correct).map((r) => r.q);
    const title = h('h2', {}, 'Bilan de la série');
    container.replaceChildren(
      h(
        'section',
        { class: 'card summary' },
        title,
        h('p', { class: 'summary-score' }, `${ok} / ${results.length}`),
        progressBar(percent(ok, results.length), 'Réponses justes'),
        wrong.length
          ? h('div', {}, h('h3', {}, 'Questions ratées'), h('ul', {}, wrong.map((q) => h('li', { html: renderInline(firstLine(q.prompt)) }))))
          : h('p', {}, verdict(true, 'Tout est juste. Bravo !')),
        h(
          'div',
          { class: 'button-row' },
          wrong.length
            ? h('a', { class: 'btn btn-primary', href: `#/entrainement?ids=${wrong.map((q) => q.id).join(',')}&titre=${encodeURIComponent('Refaire les questions ratées')}` }, 'Refaire les questions ratées')
            : null,
          h('a', { class: 'btn btn-secondary', href: backHref }, 'Retour'),
          h('a', { class: 'btn btn-secondary', href: '#/erreurs' }, 'Journal des erreurs'),
        ),
      ),
    );
    focusFirst(title);
  }

  showQuestion();
}

/** Première ligne non vide d'un énoncé (pour les listes). @param {string} text */
function firstLine(text) {
  const line = text.split('\n').find((l) => l.trim() && !l.startsWith('```')) ?? text;
  return line.length > 140 ? `${line.slice(0, 137)}…` : line;
}
