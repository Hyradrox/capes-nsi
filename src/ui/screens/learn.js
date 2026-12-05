// @ts-check
import { h, setTitle, pageHeader, progressBar, priorityBadge, plural } from '../dom.js';
import { loadContent } from '../../content.js';
import { loadProgress } from '../../db/repo.js';
import { masteryByTopic } from '../../stats/stats.js';

/** Liste des thèmes du programme. @param {HTMLElement} view */
export async function render(view) {
  setTitle('Apprendre');
  const [content, progress] = await Promise.all([loadContent(), loadProgress()]);
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const read = new Set(progress.lessonReads.map((r) => r.lessonId));

  const list = h('ul', { class: 'topic-grid' });
  for (const t of content.topics) {
    const m = mastery.get(t.id);
    const lessons = content.lessons.filter((l) => l.topicId === t.id);
    const nRead = lessons.filter((l) => read.has(l.id)).length;
    const nQcm = content.questions.filter((q) => q.topicId === t.id && q.kind !== 'code').length;
    const nCode = content.questions.filter((q) => q.topicId === t.id && q.kind === 'code').length;
    list.append(
      h(
        'li',
        {},
        h(
          'a',
          { class: 'card topic-card', href: `#/apprendre/${t.id}` },
          h('span', { class: 'topic-card-head' }, h('h2', { class: 'topic-title' }, t.title), priorityBadge(t.priority)),
          t.short ? h('p', { class: 'muted small' }, t.short) : null,
          progressBar(m?.pct ?? 0, 'Maîtrise'),
          h(
            'p',
            { class: 'muted small' },
            `${nRead}/${lessons.length} leçon${lessons.length > 1 ? 's' : ''} lue${nRead > 1 ? 's' : ''} · ${plural(nQcm, 'QCM', 'QCM')} · ${plural(nCode, 'exercice', 'exercices')}`,
          ),
        ),
      ),
    );
  }
  view.append(pageHeader('Apprendre', 'Les thèmes du programme 2027 : leçons, QCM et exercices de code.'), list);
}
