// @ts-check
/** Petit formulaire pour qualifier une erreur du journal (cause + note). */
import { h, causeLabel } from './dom.js';
import { ERROR_CAUSES } from '../config.js';
import { updateError } from '../db/repo.js';

let n = 0;

/**
 * @param {import('../types.js').ErrorEntry} entry
 * @param {string} intro
 */
export function errorEditor(entry, intro) {
  n += 1;
  let current = entry;
  const selectId = `cause-${n}`;
  const noteId = `note-${n}`;
  const saved = h('span', { class: 'muted small', 'aria-live': 'polite' });
  const select = /** @type {HTMLSelectElement} */ (
    h('select', { id: selectId }, ERROR_CAUSES.map((c) => h('option', { value: c, selected: c === entry.cause }, causeLabel(c))))
  );
  const note = /** @type {HTMLInputElement} */ (
    h('input', { id: noteId, type: 'text', maxlength: '500', placeholder: 'Ce que je dois retenir (facultatif)', value: entry.note ?? '' })
  );
  const save = async () => {
    current = await updateError(current, { cause: /** @type {any} */ (select.value), note: note.value.trim() });
    saved.textContent = 'Enregistré.';
    setTimeout(() => (saved.textContent = ''), 1500);
  };
  select.addEventListener('change', save);
  note.addEventListener('change', save);
  return h(
    'div',
    { class: 'error-editor' },
    h('p', { class: 'small' }, intro),
    h('div', { class: 'field-row' }, h('div', { class: 'field' }, h('label', { for: selectId }, 'Type d’erreur'), select), h('div', { class: 'field field-grow' }, h('label', { for: noteId }, 'Note'), note)),
    saved,
  );
}
