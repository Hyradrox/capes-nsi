// @ts-check
import { h, setTitle, pageHeader, badge, causeLabel, formatDate, confirmDialog, toast, emptyState, plural } from '../dom.js';
import { renderInline } from '../markdown.js';
import { loadContent } from '../../content.js';
import { getAll, remove } from '../../db/db.js';
import { logError, updateError } from '../../db/repo.js';
import { ERROR_CAUSES } from '../../config.js';
import { filterErrors, frequentErrors, sortErrorsByFrequency } from '../../stats/stats.js';
import { errorEditor } from '../errorEditor.js';

/** @typedef {import('../../types.js').ErrorEntry} ErrorEntry */

/**
 * Journal des erreurs : groupes par notion et cause, filtres, tri par fréquence, ajout manuel.
 * @param {HTMLElement} view
 */
export async function render(view) {
  setTitle('Erreurs');
  const content = await loadContent();
  /** @type {ErrorEntry[]} */
  let errors = await getAll('errors');
  const filter = { topicId: '', cause: '', status: /** @type {'open'|'resolved'|'all'} */ ('open'), sort: 'frequence' };

  const topicTitle = (/** @type {string} */ id) => content.topicById.get(id)?.title ?? id;

  /** Lien « Retravailler » pour un ensemble de questions. @param {string[]} ids @param {string} label @param {string} topicId */
  const reworkHref = (ids, label, topicId) => {
    const qcm = [...new Set(ids)].filter((id) => content.questionById.get(id)?.kind !== 'code' && content.questionById.has(id));
    if (qcm.length) return `#/entrainement?ids=${qcm.join(',')}&titre=${encodeURIComponent(label)}`;
    const code = ids.find((id) => content.questionById.get(id)?.kind === 'code');
    if (code) return `#/exercice/${code}`;
    return `#/apprendre/${topicId}`;
  };

  const groupsZone = h('div', {});
  const listZone = h('div', {});
  const countZone = h('p', { class: 'muted small', 'aria-live': 'polite' });

  const renderGroups = () => {
    const groups = frequentErrors(errors);
    if (!groups.length) {
      groupsZone.replaceChildren(emptyState('Aucune erreur à retravailler. Les réponses fausses aux QCM s’ajoutent ici automatiquement.'));
      return;
    }
    groupsZone.replaceChildren(
      h(
        'ul',
        { class: 'card-list' },
        groups.map((g) => {
          const ids = errors.filter((e) => !e.resolved && e.topicId === g.topicId && e.questionId).map((e) => /** @type {string} */ (e.questionId));
          return h(
            'li',
            {},
            h(
              'article',
              { class: 'card error-group' },
              h('div', { class: 'error-group-head' }, h('h3', { class: 'card-title' }, topicTitle(g.topicId)), h('span', { class: 'count-pill' }, plural(g.count, 'erreur', 'erreurs'))),
              h('ul', { class: 'chips', 'aria-label': 'Causes' }, g.causes.map((c) => h('li', { class: 'chip' }, `${causeLabel(c.cause)} × ${c.count}`))),
              h('a', { class: 'btn btn-primary btn-sm', href: reworkHref(ids, `Retravailler : ${topicTitle(g.topicId)}`, g.topicId) }, 'Retravailler'),
            ),
          );
        }),
      ),
    );
  };

  /** @param {ErrorEntry} e */
  const item = (e) => {
    const q = e.questionId ? content.questionById.get(e.questionId) : undefined;
    const excerpt = q ? (q.title ?? q.prompt.split('\n').find((l) => l.trim() && !l.startsWith('```')) ?? '') : '';
    const editZone = h('div', {});
    const resolveBtn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button' }, e.resolved ? 'Rouvrir' : 'Marquer résolue');
    resolveBtn.addEventListener('click', async () => {
      await updateError(e, { resolved: !e.resolved });
      toast(e.resolved ? 'Erreur rouverte.' : 'Erreur marquée comme résolue.');
      await refresh();
    });
    const editBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button', 'aria-expanded': 'false' }, 'Modifier');
    editBtn.addEventListener('click', () => {
      if (editZone.childElementCount) {
        editZone.replaceChildren();
        editBtn.setAttribute('aria-expanded', 'false');
        void refresh();
      } else {
        editZone.replaceChildren(errorEditor(e, 'Cause et note :'));
        editBtn.setAttribute('aria-expanded', 'true');
      }
    });
    const delBtn = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, 'Supprimer');
    delBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Supprimer cette erreur ?', message: 'Elle disparaîtra du journal et des statistiques.', confirmLabel: 'Supprimer', danger: true });
      if (!ok) return;
      await remove('errors', e.id);
      await refresh();
    });
    return h(
      'li',
      { class: `card error-item${e.resolved ? ' is-resolved' : ''}` },
      h(
        'div',
        { class: 'error-item-head' },
        h('span', { class: 'small muted' }, formatDate(e.at)),
        badge(topicTitle(e.topicId), 'info'),
        badge(causeLabel(e.cause), 'warn'),
        e.resolved ? badge('Résolue', 'ok') : null,
      ),
      excerpt ? h('p', { class: 'error-excerpt', html: renderInline(excerpt.length > 180 ? `${excerpt.slice(0, 177)}…` : excerpt) }) : h('p', { class: 'error-excerpt muted' }, 'Erreur ajoutée à la main'),
      e.note ? h('p', { class: 'error-note' }, `Note : ${e.note}`) : null,
      h(
        'div',
        { class: 'button-row' },
        h('a', { class: 'btn btn-primary btn-sm', href: reworkHref(e.questionId ? [e.questionId] : [], 'Retravailler cette question', e.topicId) }, 'Retravailler'),
        resolveBtn,
        editBtn,
        delBtn,
      ),
      editZone,
    );
  };

  const renderList = () => {
    let list = filterErrors(errors, { topicId: filter.topicId || undefined, cause: filter.cause || undefined, status: filter.status });
    list = filter.sort === 'frequence' ? sortErrorsByFrequency(list) : [...list].sort((a, b) => b.at.localeCompare(a.at));
    countZone.textContent = `${plural(list.length, 'erreur affichée', 'erreurs affichées')}.`;
    listZone.replaceChildren(list.length ? h('ul', { class: 'error-list' }, list.map(item)) : emptyState('Aucune erreur ne correspond à ces filtres.'));
  };

  const refresh = async () => {
    errors = await getAll('errors');
    renderGroups();
    renderList();
  };

  /** @param {string} id @param {string} label @param {[string, string][]} options @param {(v: string) => void} onChange @param {string} value */
  const select = (id, label, options, onChange, value) => {
    const el = /** @type {HTMLSelectElement} */ (h('select', { id }, options.map(([v, l]) => h('option', { value: v, selected: v === value }, l))));
    el.addEventListener('change', () => {
      onChange(el.value);
      renderList();
    });
    return h('div', { class: 'field' }, h('label', { for: id }, label), el);
  };

  const topicOptions = /** @type {[string, string][]} */ ([['', 'Toutes les notions'], ...content.topics.map((t) => [t.id, t.title])]);
  const causeOptions = /** @type {[string, string][]} */ ([['', 'Toutes les causes'], ...ERROR_CAUSES.map((c) => [c, causeLabel(c)])]);
  const filters = h(
    'div',
    { class: 'filters', role: 'group', 'aria-label': 'Filtres' },
    select('f-topic', 'Notion', topicOptions, (v) => (filter.topicId = v), ''),
    select('f-cause', 'Cause', causeOptions, (v) => (filter.cause = v), ''),
    select('f-status', 'Statut', [['open', 'Non résolues'], ['resolved', 'Résolues'], ['all', 'Toutes']], (v) => (filter.status = /** @type {any} */ (v)), 'open'),
    select('f-sort', 'Tri', [['frequence', 'Par fréquence'], ['date', 'Plus récentes']], (v) => (filter.sort = v), 'frequence'),
  );

  // Ajout manuel
  const addTopic = /** @type {HTMLSelectElement} */ (h('select', { id: 'add-topic', required: true }, content.topics.map((t) => h('option', { value: t.id }, t.title))));
  const addCause = /** @type {HTMLSelectElement} */ (h('select', { id: 'add-cause' }, ERROR_CAUSES.map((c) => h('option', { value: c }, causeLabel(c)))));
  const addNote = /** @type {HTMLTextAreaElement} */ (h('textarea', { id: 'add-note', rows: '3', maxlength: '500', placeholder: 'Ex. : confusion entre hauteur et profondeur d’un arbre' }));
  const addForm = h(
    'form',
    { class: 'stack' },
    h('div', { class: 'field' }, h('label', { for: 'add-topic' }, 'Notion'), addTopic),
    h('div', { class: 'field' }, h('label', { for: 'add-cause' }, 'Cause'), addCause),
    h('div', { class: 'field' }, h('label', { for: 'add-note' }, 'Description'), addNote),
    h('button', { class: 'btn btn-primary', type: 'submit' }, 'Ajouter au journal'),
  );
  addForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    await logError({ topicId: addTopic.value, cause: /** @type {any} */ (addCause.value), note: addNote.value.trim() || undefined });
    addNote.value = '';
    toast('Erreur ajoutée au journal.');
    await refresh();
  });

  view.append(
    pageHeader('Journal des erreurs', 'Vos erreurs classées par notion et par cause. Retravaillez d’abord celles qui reviennent le plus.'),
    h('section', { 'aria-labelledby': 'freq-title' }, h('h2', { id: 'freq-title' }, 'Erreurs fréquentes'), groupsZone),
    h('section', { 'aria-labelledby': 'all-title' }, h('h2', { id: 'all-title' }, 'Toutes les erreurs'), filters, countZone, listZone),
    h('details', { class: 'card' }, h('summary', {}, 'Ajouter une erreur à la main'), addForm),
  );
  renderGroups();
  renderList();
}
