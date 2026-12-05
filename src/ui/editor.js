// @ts-check
/**
 * Éditeur de code léger : zone de texte à police fixe, numéros de ligne,
 * indentation automatique (4 espaces), Tab / Maj+Tab.
 * Accessibilité : Échap puis Tab permet de sortir de l'éditeur au clavier.
 * Choix expliqué dans docs/DECISIONS.md (pas de CodeMirror sans outil de construction).
 */
import { h } from './dom.js';

let counter = 0;

/**
 * @param {{value: string, label: string, onChange?: (v: string) => void}} opts
 */
export function createEditor({ value, label, onChange }) {
  counter += 1;
  const helpId = `editor-help-${counter}`;
  const gutter = h('pre', { class: 'editor-gutter', 'aria-hidden': 'true' });
  const ta = /** @type {HTMLTextAreaElement} */ (
    h('textarea', {
      class: 'editor-input',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
      autocorrect: 'off',
      wrap: 'off',
      rows: '14',
      'aria-label': label,
      'aria-describedby': helpId,
    })
  );
  ta.value = value;
  const wrap = h(
    'div',
    { class: 'editor' },
    h('div', { class: 'editor-body' }, gutter, ta),
    h('p', { id: helpId, class: 'editor-help' }, 'Tab : indenter · Maj+Tab : désindenter · Échap puis Tab : quitter l’éditeur'),
  );

  let lines = 0;
  const updateGutter = () => {
    const n = ta.value.split('\n').length;
    if (n !== lines) {
      lines = n;
      gutter.textContent = Array.from({ length: n }, (_, i) => String(i + 1)).join('\n');
    }
    gutter.scrollTop = ta.scrollTop;
  };
  updateGutter();

  /** Insertion qui conserve l'historique d'annulation quand c'est possible. @param {string} text */
  const insertText = (text) => {
    ta.focus();
    let ok = false;
    try {
      ok = document.execCommand('insertText', false, text);
    } catch {
      ok = false;
    }
    if (!ok) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const selectedLines = () => {
    const v = ta.value;
    const s = ta.selectionStart;
    let e = ta.selectionEnd;
    if (e > s && v[e - 1] === '\n') e -= 1;
    const start = v.lastIndexOf('\n', s - 1) + 1;
    let end = v.indexOf('\n', e);
    if (end === -1) end = v.length;
    return { start, end };
  };

  const indent = () => {
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    if (s === e || !ta.value.slice(s, e).includes('\n')) {
      insertText('    ');
      return;
    }
    const { start, end } = selectedLines();
    const next = ta.value
      .slice(start, end)
      .split('\n')
      .map((l) => `    ${l}`)
      .join('\n');
    ta.setSelectionRange(start, end);
    insertText(next);
    ta.setSelectionRange(start, start + next.length);
  };

  const dedent = () => {
    const caret = ta.selectionStart;
    const multi = ta.value.slice(ta.selectionStart, ta.selectionEnd).includes('\n');
    const { start, end } = selectedLines();
    const block = ta.value.slice(start, end);
    const next = block
      .split('\n')
      .map((l) => l.replace(/^ {1,4}/, ''))
      .join('\n');
    if (next === block) return;
    ta.setSelectionRange(start, end);
    insertText(next);
    if (multi) ta.setSelectionRange(start, start + next.length);
    else {
      const pos = Math.max(start, caret - (block.length - next.length));
      ta.setSelectionRange(pos, pos);
    }
  };

  let escapeArmed = false;
  ta.addEventListener('focus', () => {
    escapeArmed = false;
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      escapeArmed = true;
      return;
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (escapeArmed) return; // laisse le navigateur déplacer le focus
      e.preventDefault();
      if (e.shiftKey) dedent();
      else indent();
      return;
    }
    escapeArmed = false;
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing) {
      const pos = ta.selectionStart;
      const lineStart = ta.value.lastIndexOf('\n', pos - 1) + 1;
      const line = ta.value.slice(lineStart, pos);
      const currentIndent = (/^ */.exec(line) ?? [''])[0];
      const extra = /:\s*(#.*)?$/.test(line) ? '    ' : '';
      e.preventDefault();
      insertText(`\n${currentIndent}${extra}`);
    }
  });
  ta.addEventListener('input', () => {
    updateGutter();
    onChange?.(ta.value);
  });
  ta.addEventListener('scroll', () => {
    gutter.scrollTop = ta.scrollTop;
  });

  return {
    element: wrap,
    textarea: ta,
    get value() {
      return ta.value;
    },
    /** @param {string} v */
    setValue(v) {
      ta.value = v;
      updateGutter();
      onChange?.(v);
    },
  };
}
