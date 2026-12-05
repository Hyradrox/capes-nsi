// @ts-check
/**
 * Petits utilitaires d'interface : création d'éléments, formatage, boîte de dialogue, message.
 * Le texte est toujours inséré comme texte (jamais comme HTML), sauf `html:` réservé
 * au rendu Markdown, lui-même échappé.
 */
import { renderMarkdown } from './markdown.js';
import { CAUSE_LABELS } from '../config.js';

/**
 * @param {string} tag
 * @param {Record<string, any> | null} [attrs]
 * @param {...any} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' && 'value' in el) /** @type {HTMLInputElement} */ (el).value = String(v);
    else if (k === 'checked' && 'checked' in el) /** @type {HTMLInputElement} */ (el).checked = Boolean(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  appendChildren(el, children);
  return el;
}

/** @param {Element} el @param {any[]} children */
export function appendChildren(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Bloc de Markdown rendu. @param {string} text @param {string} [cls] */
export function md(text, cls = 'prose') {
  return h('div', { class: cls, html: renderMarkdown(text) });
}

/** @param {string} title */
export function setTitle(title) {
  document.title = `${title} · CAPES NSI`;
}

/** En-tête de page avec le seul h1. @param {string} title @param {string} [subtitle] @param {any} [extra] */
export function pageHeader(title, subtitle, extra) {
  return h(
    'header',
    { class: 'page-header' },
    h('h1', { tabindex: '-1' }, title),
    subtitle ? h('p', { class: 'page-subtitle' }, subtitle) : null,
    extra ?? null,
  );
}

/** Fil d'Ariane. @param {{label: string, href?: string}[]} items */
export function breadcrumb(items) {
  return h(
    'nav',
    { class: 'breadcrumb', 'aria-label': "Fil d'Ariane" },
    h(
      'ol',
      {},
      items.map((it, i) =>
        h('li', {}, it.href && i < items.length - 1 ? h('a', { href: it.href }, it.label) : h('span', { 'aria-current': 'page' }, it.label)),
      ),
    ),
  );
}

/** Barre de progression avec texte visible. @param {number} pct @param {string} label */
export function progressBar(pct, label) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return h(
    'div',
    { class: 'progress-block' },
    h('div', { class: 'progress-label' }, h('span', {}, label), h('span', { class: 'progress-value' }, `${v} %`)),
    h(
      'div',
      { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-label': label },
      h('div', { class: 'progress-fill', style: `width:${v}%` }),
    ),
  );
}

/** @param {string} text @param {string} [variant] */
export function badge(text, variant = '') {
  return h('span', { class: `badge${variant ? ` badge-${variant}` : ''}` }, text);
}

/** @param {string} priority */
export function priorityBadge(priority) {
  const v = { 'très haute': 'danger', haute: 'warn', moyenne: 'info', basse: 'muted' }[priority] ?? 'muted';
  return badge(`Priorité ${priority}`, v);
}

export function unvalidatedBadge() {
  return h('span', { class: 'badge badge-muted', title: 'Contenu généré, à relire avant de le marquer « validé ».' }, 'À relire');
}

/** Icône juste / faux, toujours accompagnée de texte. @param {boolean} ok @param {string} [text] */
export function verdict(ok, text) {
  return h(
    'span',
    { class: `verdict ${ok ? 'verdict-ok' : 'verdict-ko'}` },
    h('span', { 'aria-hidden': 'true', class: 'verdict-icon' }, ok ? '✓' : '✗'),
    text ?? (ok ? 'Juste' : 'Faux'),
  );
}

/** @param {string} cause */
export function causeLabel(cause) {
  return /** @type {Record<string, string>} */ (CAUSE_LABELS)[cause] ?? cause;
}

/** @param {number} sec */
export function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${hh} h ${String(mm).padStart(2, '0')}` : `${hh} h`;
}

/** Chronomètre h:mm:ss. @param {number} sec */
export function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** @param {string} iso */
export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** @param {string} iso */
export function formatDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Date AAAA-MM-JJ en toutes lettres. @param {string} ymd */
export function formatLongDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** @param {number} n @param {string} one @param {string} many */
export function plural(n, one, many) {
  return `${n} ${n > 1 ? many : one}`;
}

/** Message bref (zone aria-live). @param {string} message */
export function toast(message) {
  const zone = document.getElementById('toast');
  if (!zone) return;
  const item = h('div', { class: 'toast-item' }, message);
  zone.append(item);
  setTimeout(() => item.remove(), 4000);
}

/**
 * Boîte de confirmation accessible (<dialog>).
 * @param {{title: string, message: string, confirmLabel?: string, danger?: boolean}} opts
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, message, confirmLabel = 'Confirmer', danger = false }) {
  return new Promise((resolve) => {
    const dlg = /** @type {HTMLDialogElement} */ (
      h(
        'dialog',
        { class: 'dialog', 'aria-labelledby': 'dlg-title' },
        h(
          'form',
          { method: 'dialog' },
          h('h2', { id: 'dlg-title' }, title),
          h('p', {}, message),
          h(
            'div',
            { class: 'dialog-actions' },
            h('button', { class: 'btn btn-secondary', value: 'cancel' }, 'Annuler'),
            h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, value: 'ok' }, confirmLabel),
          ),
        ),
      )
    );
    document.body.append(dlg);
    dlg.addEventListener('close', () => {
      resolve(dlg.returnValue === 'ok');
      dlg.remove();
    });
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else {
      dlg.remove();
      resolve(window.confirm(`${title}\n\n${message}`));
    }
  });
}

/** Ajoute un bouton « Copier » à chaque bloc de code d'un conteneur. @param {HTMLElement} root */
export function addCopyButtons(root) {
  for (const pre of root.querySelectorAll('pre.code')) {
    const btn = h('button', { class: 'copy-btn', type: 'button' }, 'Copier');
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent ?? '');
        btn.textContent = 'Copié';
      } catch {
        btn.textContent = 'Copie impossible';
      }
      setTimeout(() => (btn.textContent = 'Copier'), 1500);
    });
    pre.classList.add('has-copy');
    pre.prepend(btn);
  }
}

/** Écran d'état vide. @param {string} text @param {HTMLElement} [action] */
export function emptyState(text, action) {
  return h('div', { class: 'empty' }, h('p', {}, text), action ?? null);
}
