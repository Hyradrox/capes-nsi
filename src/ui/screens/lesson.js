// @ts-check
import { h, setTitle, breadcrumb, md, unvalidatedBadge, verdict, formatDate, toast, addCopyButtons, pageHeader } from '../dom.js';
import { loadContent, loadLessonBody } from '../../content.js';
import { get } from '../../db/db.js';
import { markLessonRead } from '../../db/repo.js';
import { renderNotFound } from './notFound.js';

/** @param {HTMLElement} view @param {{lessonId: string}} params */
export async function render(view, { lessonId }) {
  const content = await loadContent();
  const lesson = content.lessonById.get(lessonId);
  if (!lesson) return renderNotFound(view);
  const topic = content.topicById.get(lesson.topicId);
  const [body, read] = await Promise.all([loadLessonBody(lesson), get('lessonReads', lesson.id)]);
  const openedAt = Date.now();
  setTitle(lesson.title);

  const article = md(body, 'prose lesson');
  addCopyButtons(article);

  const status = h('span', { class: 'lesson-status' });
  const markBtn = h('button', { class: 'btn btn-primary', type: 'button' }, read ? 'Marquer à nouveau comme lue' : 'Marquer comme lue');
  const showStatus = (/** @type {string|undefined} */ at) => {
    status.replaceChildren(at ? verdict(true, `Lue le ${formatDate(at)}`) : '');
  };
  showStatus(read?.readAt);
  markBtn.addEventListener('click', async () => {
    const rec = await markLessonRead(lesson, (Date.now() - openedAt) / 1000);
    showStatus(rec.readAt);
    markBtn.textContent = 'Marquer à nouveau comme lue';
    toast('Leçon marquée comme lue.');
  });

  view.append(
    breadcrumb([
      { label: 'Apprendre', href: '#/apprendre' },
      { label: topic?.title ?? 'Thème', href: `#/apprendre/${lesson.topicId}` },
      { label: lesson.title },
    ]),
    pageHeader(
      lesson.title,
      undefined,
      h('p', { class: 'lesson-meta' }, `${lesson.minutes} min de lecture`, lesson.validated ? null : unvalidatedBadge(), status),
    ),
    article,
    h(
      'div',
      { class: 'actionbar' },
      markBtn,
      h('a', { class: 'btn btn-secondary', href: `#/qcm/${lesson.topicId}` }, 'QCM du thème'),
    ),
  );
}
