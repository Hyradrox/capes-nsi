// @ts-check
import { h, setTitle, pageHeader } from '../dom.js';

/** Page introuvable (lien cassé, contenu supprimé). @param {HTMLElement} view */
export function renderNotFound(view) {
  setTitle('Page introuvable');
  view.replaceChildren(
    pageHeader('Page introuvable', 'Ce lien ne correspond à aucune page de l’application.'),
    h(
      'div',
      { class: 'button-row' },
      h('a', { class: 'btn btn-primary', href: '#/' }, 'Accueil'),
      h('a', { class: 'btn btn-secondary', href: '#/apprendre' }, 'Thèmes du programme'),
      h('a', { class: 'btn btn-secondary', href: '#/erreurs' }, 'Journal des erreurs'),
    ),
  );
}

export const render = renderNotFound;
