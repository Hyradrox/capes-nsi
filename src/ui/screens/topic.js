// @ts-check
import { h, setTitle, pageHeader, progressBar, priorityBadge, breadcrumb, verdict, unvalidatedBadge, formatDate, emptyState } from '../dom.js';
import { loadContent } from '../../content.js';
import { loadProgress } from '../../db/repo.js';
import { lastAttempts, masteryByTopic } from '../../stats/stats.js';
import { renderNotFound } from './notFound.js';

/** Détail d'un thème : programme, leçons, QCM, exercices. @param {HTMLElement} view @param {{topicId: string}} params */
export async function render(view, { topicId }) {
  const [content, progress] = await Promise.all([loadContent(), loadProgress()]);
  const topic = content.topicById.get(topicId);
  if (!topic) return renderNotFound(view);
  setTitle(topic.title);
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts).get(topic.id);
  const last = lastAttempts(progress.attempts);
  const reads = new Map(progress.lessonReads.map((r) => [r.lessonId, r]));
  const lessons = content.lessons.filter((l) => l.topicId === topic.id);
  const qcm = content.questions.filter((q) => q.topicId === topic.id && q.kind !== 'code');
  const code = content.questions.filter((q) => q.topicId === topic.id && q.kind === 'code');
  const notMastered = qcm.filter((q) => !last.get(q.id)?.correct);

  view.append(
    breadcrumb([{ label: 'Apprendre', href: '#/apprendre' }, { label: topic.title }]),
    pageHeader(topic.title, topic.description, h('p', {}, priorityBadge(topic.priority))),
    progressBar(mastery?.pct ?? 0, `Maîtrise du thème (${mastery?.mastered ?? 0}/${mastery?.total ?? 0} questions réussies à la dernière tentative)`),
  );

  if (topic.programme?.length) {
    view.append(
      h(
        'details',
        { class: 'card programme' },
        h('summary', {}, 'Ce que couvre ce thème (programme 2027)'),
        h('ul', {}, topic.programme.map((p) => h('li', {}, p))),
      ),
    );
  }

  view.append(
    h('h2', {}, 'Leçons'),
    lessons.length
      ? h(
          'ul',
          { class: 'item-list' },
          lessons.map((l) => {
            const r = reads.get(l.id);
            return h(
              'li',
              {},
              h(
                'a',
                { class: 'item', href: `#/lecon/${l.id}` },
                h('span', { class: 'item-main' }, l.title, l.validated ? null : unvalidatedBadge()),
                h('span', { class: 'item-meta' }, r ? verdict(true, `Lue le ${formatDate(r.readAt)}`) : `${l.minutes} min de lecture`),
              ),
            );
          }),
        )
      : emptyState('Aucune leçon pour ce thème pour l’instant.'),
    h('h2', {}, 'QCM'),
    qcm.length
      ? h(
          'div',
          { class: 'button-row' },
          h('a', { class: 'btn btn-primary', href: `#/qcm/${topic.id}` }, `Faire le QCM (${qcm.length} questions)`),
          notMastered.length && notMastered.length < qcm.length
            ? h('a', { class: 'btn btn-secondary', href: `#/qcm/${topic.id}?filtre=non-maitrisees` }, `Seulement les non maîtrisées (${notMastered.length})`)
            : null,
        )
      : emptyState('Aucun QCM pour ce thème pour l’instant.'),
    h('h2', {}, 'Exercices de code'),
    code.length
      ? h(
          'ul',
          { class: 'item-list' },
          code.map((q) => {
            const a = last.get(q.id);
            return h(
              'li',
              {},
              h(
                'a',
                { class: 'item', href: `#/exercice/${q.id}` },
                h('span', { class: 'item-main' }, q.title ?? q.id, q.validated ? null : unvalidatedBadge()),
                h('span', { class: 'item-meta' }, a ? verdict(a.correct, a.correct ? 'Réussi' : 'Échoué') : 'Non tenté'),
              ),
            );
          }),
        )
      : emptyState('Pas d’exercice de code pour ce thème.'),
  );
}
