// @ts-check
import { h, setTitle, breadcrumb, pageHeader, md, verdict, unvalidatedBadge, confirmDialog, addCopyButtons } from '../dom.js';
import { createEditor } from '../editor.js';
import { loadContent } from '../../content.js';
import { recordAttempt, logError } from '../../db/repo.js';
import { runPython } from '../../python/runner.js';
import { errorEditor } from '../errorEditor.js';
import { renderNotFound } from './notFound.js';

const SYNTAX_ERRORS = ['SyntaxError', 'IndentationError', 'TabError', 'NameError'];

/** Exercice de code Python avec tests automatiques. @param {HTMLElement} view @param {{questionId: string}} params */
export async function render(view, { questionId }) {
  const content = await loadContent();
  const q = content.questionById.get(questionId);
  if (!q || q.kind !== 'code') return renderNotFound(view);
  const topic = content.topicById.get(q.topicId);
  const title = q.title ?? 'Exercice';
  setTitle(title);

  const draftKey = `capes-nsi:draft:${q.id}`;
  /** @type {string | null} */
  let draft = null;
  try {
    draft = localStorage.getItem(draftKey);
  } catch {
    draft = null;
  }
  const editor = createEditor({
    value: draft ?? q.starter ?? '',
    label: 'Votre code Python',
    onChange: (v) => {
      try {
        localStorage.setItem(draftKey, v);
      } catch {
        /* stockage indisponible : le brouillon n'est pas conservé */
      }
    },
  });

  const output = h('div', { class: 'run-output', 'aria-live': 'polite' });
  const runBtn = /** @type {HTMLButtonElement} */ (h('button', { class: 'btn btn-primary', type: 'button' }, 'Exécuter les tests'));
  const resetBtn = h('button', { class: 'btn btn-secondary', type: 'button' }, 'Réinitialiser');
  const solutionBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Voir la correction');
  const solutionZone = h('div', {});
  let lastRunAt = Date.now();
  let succeeded = false;

  runBtn.addEventListener('click', async () => {
    runBtn.disabled = true;
    output.replaceChildren(h('p', { class: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Chargement de Python… (environ 10 Mo la première fois, ensuite disponible hors ligne)'));
    const outcome = await runPython(editor.value, q.tests ?? [], {
      onStatus: (s) => {
        if (s === 'running') output.replaceChildren(h('p', { class: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Exécution des tests…'));
      },
    });
    runBtn.disabled = false;
    const now = Date.now();
    const timeSec = (now - lastRunAt) / 1000;
    lastRunAt = now;

    if (outcome.status === 'fatal') {
      output.replaceChildren(h('div', { class: 'notice notice-warn' }, h('p', {}, outcome.message)));
      return;
    }
    /** @type {HTMLElement[]} */
    const parts = [];
    let passed = false;
    let errorType = '';
    if (outcome.status === 'timeout') {
      parts.push(h('p', { class: 'run-verdict' }, verdict(false, 'Temps dépassé : le code tourne trop longtemps (boucle infinie ?). Python a été redémarré.')));
    } else {
      const r = outcome.result;
      passed = r.passed;
      errorType = r.errorType ?? '';
      const nOk = r.results.filter((t) => t.ok).length;
      parts.push(
        h(
          'p',
          { class: 'run-verdict' },
          r.error
            ? verdict(false, `Exercice échoué : erreur à l’exécution (${r.errorType})`)
            : verdict(passed, passed ? `Exercice réussi : ${nOk}/${r.results.length} tests passés` : `Exercice échoué : ${nOk}/${r.results.length} tests passés`),
        ),
      );
      if (r.error) parts.push(h('pre', { class: 'run-error' }, r.error));
      if (r.results.length) {
        parts.push(
          h(
            'ul',
            { class: 'test-list' },
            r.results.map((t) => h('li', { class: t.ok ? 'test-ok' : 'test-ko' }, verdict(t.ok, t.name), t.message ? h('span', { class: 'test-msg' }, ` : ${t.message}`) : null)),
          ),
        );
      }
      if (r.stdout) parts.push(h('details', { class: 'stdout', open: true }, h('summary', {}, 'Sortie de print()'), h('pre', {}, r.stdout)));
    }
    await recordAttempt({ question: q, correct: passed, answer: editor.value.slice(0, 20000), timeSec });
    if (passed) succeeded = true;
    if (!passed) {
      const addBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, 'Ajouter au journal des erreurs');
      addBtn.addEventListener('click', async () => {
        const cause = outcome.status === 'timeout' ? 'complexité' : SYNTAX_ERRORS.includes(errorType) ? 'syntaxe' : 'concept';
        const entry = await logError({ topicId: q.topicId, questionId: q.id, cause });
        addBtn.replaceWith(errorEditor(entry, 'Erreur ajoutée au journal :'));
      });
      parts.push(addBtn);
    }
    output.replaceChildren(...parts);
  });

  resetBtn.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Réinitialiser le code ?', message: 'Votre code actuel sera remplacé par le code de départ.', confirmLabel: 'Réinitialiser', danger: true });
    if (ok) editor.setValue(q.starter ?? '');
  });

  solutionBtn.addEventListener('click', async () => {
    if (!succeeded) {
      const ok = await confirmDialog({ title: 'Afficher la correction ?', message: 'Conseil : cherchez encore un peu, puis comparez. Afficher maintenant ?', confirmLabel: 'Afficher' });
      if (!ok) return;
    }
    const sol = md(`\`\`\`python\n${q.solution ?? ''}\n\`\`\`\n\n${q.explanation}`);
    addCopyButtons(sol);
    solutionZone.replaceChildren(h('section', { class: 'card solution' }, h('h2', { class: 'card-title' }, 'Correction proposée'), sol));
    solutionBtn.remove();
  });

  const statement = md(q.prompt);
  addCopyButtons(statement);
  view.append(
    breadcrumb([
      { label: 'Apprendre', href: '#/apprendre' },
      { label: topic?.title ?? 'Thème', href: `#/apprendre/${q.topicId}` },
      { label: title },
    ]),
    pageHeader(title, undefined, q.validated ? null : h('p', {}, unvalidatedBadge())),
    h('section', { class: 'card statement', 'aria-label': 'Énoncé' }, statement),
    h('p', { class: 'muted small mobile-only' }, 'Astuce : les exercices longs sont plus confortables sur ordinateur.'),
    editor.element,
    h('div', { class: 'actionbar' }, runBtn, resetBtn, solutionBtn),
    output,
    solutionZone,
  );
}
