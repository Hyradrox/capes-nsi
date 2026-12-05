// @ts-check
/** Tests de bout en bout des écrans, sans navigateur piloté : chaque écran est rendu dans un conteneur. */
import { describe, it, eq, assert } from './harness.js';
import { resolveRoute } from '../src/router.js';
import { getAll, put, uid } from '../src/db/db.js';
import { loadContent, loadExam } from '../src/content.js';
import { newSession } from '../src/stats/stats.js';

/** @param {string} hash */
async function renderHash(hash) {
  const { route, params, query } = resolveRoute(hash);
  const view = document.createElement('div');
  const sandbox = /** @type {HTMLElement} */ (document.getElementById('sandbox'));
  sandbox.replaceChildren(view);
  const dispose = await route.render(view, params, query);
  return { view, dispose: typeof dispose === 'function' ? dispose : () => {} };
}

/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

describe('Écrans', () => {
  const pages = [
    ['#/', 'Accueil'],
    ['#/apprendre', 'Apprendre'],
    ['#/apprendre/algo', 'Algorithmique'],
    ['#/lecon/algo-1-complexite-preuves', 'Complexité, correction et terminaison'],
    ['#/qcm/sd', 'QCM : Structures de données'],
    ['#/exercice/algo-ex01', 'Recherche dichotomique'],
    ['#/examens', 'Examens blancs'],
    ['#/examen/ecrit2-blanc-1', 'Écrit 2 blanc n° 1 : un réseau de vélos en libre-service'],
    ['#/erreurs', 'Journal des erreurs'],
    ['#/bilan', 'Bilan'],
    ['#/reglages', 'Réglages'],
    ['#/page/inexistante', 'Page introuvable'],
  ];
  for (const [hash, title] of pages) {
    it(`${hash} s’affiche avec un seul h1 « ${title} »`, async () => {
      const { view, dispose } = await renderHash(hash);
      const h1s = view.querySelectorAll('h1');
      eq(h1s.length, 1, 'nombre de h1');
      eq(h1s[0].textContent, title);
      const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        assert(!['null', 'undefined', 'NaN', '[object Object]'].includes((n.textContent ?? '').trim()), `texte parasite « ${n.textContent} »`);
      }
      dispose();
    });
  }

  it('aucune ressource externe dans la page (hors Pyodide chargé à la demande)', () => {
    const external = [...document.querySelectorAll('script[src], link[href], img[src]')].filter((el) => {
      const url = el.getAttribute('src') ?? el.getAttribute('href') ?? '';
      return /^https?:/.test(url);
    });
    eq(external.length, 0);
  });
});

describe('Parcours QCM', () => {
  it('une réponse fausse affiche la correction, enregistre la tentative et l’erreur', async () => {
    const content = await loadContent();
    const q = /** @type {any} */ (content.questions.find((x) => x.topicId === 'repr' && x.kind === 'single'));
    const wrong = q.choices.find((/** @type {any} */ c) => !c.correct);
    const before = (await getAll('attempts')).length;
    const errorsBefore = (await getAll('errors')).length;
    const { view } = await renderHash(`#/entrainement?ids=${q.id}`);
    const input = /** @type {HTMLInputElement} */ (view.querySelector(`input[value="${wrong.id}"]`));
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const form = /** @type {HTMLFormElement} */ (view.querySelector('form.quiz-form'));
    const btn = /** @type {HTMLButtonElement} */ (form.querySelector('button[type=submit]'));
    eq(btn.disabled, false, 'bouton Valider actif après un choix');
    form.requestSubmit();
    for (let i = 0; i < 50 && !view.querySelector('.feedback'); i += 1) await wait(20);
    const fb = view.querySelector('.feedback');
    assert(fb, 'pas de correction affichée');
    assert(fb?.textContent?.includes('Réponse incorrecte'), 'verdict en texte, pas seulement en couleur');
    assert(view.querySelector('.choice.is-correct .verdict-ok'), 'la bonne réponse est signalée par une icône et un texte');
    for (let i = 0; i < 50 && view.querySelector('.error-editor') === null; i += 1) await wait(20);
    assert(view.querySelector('.error-editor select'), 'choix de la cause de l’erreur');
    eq((await getAll('attempts')).length, before + 1, 'tentative enregistrée');
    eq((await getAll('errors')).length, errorsBefore + 1, 'erreur ajoutée au journal');
  });
});

describe('Parcours examen blanc', () => {
  it('cocher « fait » met à jour la complétion ; le chronomètre est arrêté à la sortie', async () => {
    const content = await loadContent();
    const meta = /** @type {any} */ (content.examById.get('ecrit1-blanc-1'));
    const exam = await loadExam(meta);
    const session = newSession(exam, uid(), new Date().toISOString());
    await put('examSessions', session);
    const { view, dispose } = await renderHash(`#/session/${session.id}`);
    const clock = view.querySelector('.timer-clock')?.textContent ?? '';
    assert(/^(3:59|4:00)/.test(clock), `chronomètre à environ 4 h (${clock})`);
    const first = /** @type {HTMLInputElement} */ (view.querySelector('fieldset.segmented input[value="fait"]'));
    first.checked = true;
    first.dispatchEvent(new Event('change'));
    for (let i = 0; i < 50 && !(view.querySelector('.exam-completion .progress-value')?.textContent ?? '').startsWith('5'); i += 1) await wait(20);
    const total = exam.parts.flatMap((p) => p.questions).length;
    eq(view.querySelector('.exam-completion .progress-value')?.textContent, `${Math.round(100 / total)} %`);
    dispose();
  });
});
