// @ts-check
import { h, setTitle, formatLongDate, plural, progressBar, formatDate, appendChildren } from '../dom.js';
import { loadContent } from '../../content.js';
import { loadProgress } from '../../db/repo.js';
import { getMeta } from '../../db/db.js';
import { DEFAULT_ECRITS_DATE, EXPORT_REMINDER_DAYS } from '../../config.js';
import { daysUntil, dueReviews, globalMastery, masteryByTopic, DAY_MS } from '../../stats/stats.js';

/** @param {HTMLElement} view */
export async function render(view) {
  setTitle('Accueil');
  const [content, progress, ecritsDate, lastRoute, lastExport] = await Promise.all([
    loadContent(),
    loadProgress(),
    getMeta('ecritsDate', DEFAULT_ECRITS_DATE),
    getMeta('lastRoute', ''),
    getMeta('lastExportAt', ''),
  ]);
  const now = Date.now();
  const days = daysUntil(String(ecritsDate), now);
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const global = globalMastery(mastery);
  const due = dueReviews(progress.reviews, now).filter((r) => content.questionById.has(r.questionId));
  const openErrors = progress.errors.filter((e) => !e.resolved).length;

  // « Continuer » : dernière activité, sinon le thème prioritaire le moins maîtrisé.
  let continueHref = typeof lastRoute === 'string' && lastRoute.startsWith('#/') ? lastRoute : '';
  let continueLabel = 'Reprendre là où vous en étiez';
  if (!continueHref) {
    const order = { 'très haute': 0, haute: 1, moyenne: 2, basse: 3 };
    const next = [...content.topics].sort(
      (a, b) => (order[a.priority] ?? 9) - (order[b.priority] ?? 9) || (mastery.get(a.id)?.pct ?? 0) - (mastery.get(b.id)?.pct ?? 0),
    )[0];
    continueHref = next ? `#/apprendre/${next.id}` : '#/apprendre';
    continueLabel = next ? `Commencer par : ${next.title}` : 'Choisir un thème';
  }

  const countdownText = days === null ? '—' : days > 0 ? `J-${days}` : days === 0 ? 'Jour J' : 'Écrits passés';
  const hasData = progress.attempts.length + progress.errors.length + progress.lessonReads.length + progress.examSessions.length > 0;
  const lastExportMs = typeof lastExport === 'string' && lastExport ? Date.parse(lastExport) : NaN;
  const needsExport = hasData && (Number.isNaN(lastExportMs) || now - lastExportMs > EXPORT_REMINDER_DAYS * DAY_MS);

  appendChildren(view, [
    h('h1', { class: 'sr-only', tabindex: '-1' }, 'Accueil'),
    h(
      'section',
      { class: 'hero', 'aria-labelledby': 'hero-title' },
      h('p', { class: 'hero-kicker', id: 'hero-title' }, 'Écrits du CAPES NSI 2027'),
      h('p', { class: 'hero-count' }, countdownText),
      h(
        'p',
        { class: 'hero-date' },
        `1re épreuve : ${formatLongDate(String(ecritsDate))}. `,
        h('a', { href: '#/reglages' }, 'Modifier la date'),
      ),
    ),
    h(
      'a',
      { class: 'btn btn-primary btn-block btn-lg', href: continueHref },
      h('span', {}, 'Continuer'),
      h('span', { class: 'btn-sub' }, continueLabel),
    ),
    h(
      'section',
      { class: 'card', 'aria-labelledby': 'review-title' },
      h('h2', { id: 'review-title', class: 'card-title' }, 'À revoir aujourd’hui'),
      due.length
        ? [
            h('p', {}, `${plural(due.length, 'question ratée revient', 'questions ratées reviennent')} aujourd’hui (répétition espacée).`),
            h('a', { class: 'btn btn-secondary', href: '#/entrainement?mode=revoir' }, `Réviser maintenant (${due.length})`),
          ]
        : h('p', { class: 'muted' }, 'Rien à revoir pour l’instant. Les questions ratées reviendront ici à intervalles croissants.'),
    ),
    h(
      'section',
      { class: 'kpis kpis-compact', 'aria-label': 'Résumé' },
      h('a', { class: 'kpi', href: '#/bilan' }, h('span', { class: 'kpi-value' }, `${global.pct} %`), h('span', { class: 'kpi-label' }, 'Maîtrise globale')),
      h('a', { class: 'kpi', href: '#/erreurs' }, h('span', { class: 'kpi-value' }, String(openErrors)), h('span', { class: 'kpi-label' }, 'Erreurs à retravailler')),
    ),
    progressBar(global.pct, `${global.mastered} questions maîtrisées sur ${global.total}`),
    needsExport
      ? h(
          'div',
          { class: 'notice notice-warn', role: 'note' },
          h('p', {}, Number.isNaN(lastExportMs) ? 'Vous n’avez jamais sauvegardé vos données.' : `Dernière sauvegarde le ${formatDate(String(lastExport))}.`),
          h('p', {}, 'Le navigateur peut effacer ses données. Exportez une copie chaque semaine.'),
          h('a', { class: 'btn btn-secondary btn-sm', href: '#/reglages' }, 'Exporter mes données'),
        )
      : null,
  ]);
}
