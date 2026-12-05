import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { SANDBOX_KEY } from '../config';
import { useContent } from '../content/content';
import { db } from '../db/db';
import { markLessonRead } from '../db/repo';
import { secondsSince } from '../hooks';
import { Breadcrumb, PageHeader, UnvalidatedBadge, Verdict } from '../ui/components/basics';
import { useToast } from '../ui/components/feedback';
import { Markdown } from '../ui/components/Markdown';
import { formatDate } from '../ui/format';
import NotFound from './NotFound';

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const content = useContent();
  const toast = useToast();
  const navigate = useNavigate();
  const [openedAt] = useState(() => Date.now());
  const read = useLiveQuery(() => db.lessonReads.get(lessonId), [lessonId]);
  const lesson = content.lessonById.get(lessonId);
  if (!lesson) return <NotFound />;
  const topic = content.topicById.get(lesson.topicId);

  const markRead = async () => {
    await markLessonRead(lesson, secondsSince(openedAt));
    toast('Leçon marquée comme lue.');
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Apprendre', to: '/apprendre' }, { label: topic?.title ?? 'Thème', to: `/apprendre/${lesson.topicId}` }, { label: lesson.title }]} />
      <PageHeader title={lesson.title}>
        <p className="lesson-meta">
          {lesson.minutes} min de lecture <UnvalidatedBadge validated={lesson.validated} />
          {read ? <Verdict ok>Lue le {formatDate(read.readAt)}</Verdict> : null}
        </p>
      </PageHeader>
      {/```python/.test(lesson.body) ? (
        <p className="notice python-notice">
          <span aria-hidden="true">🐍 </span>Cette leçon contient des exemples Python : cliquez sur « ▶ Essayer dans Python » sous un exemple pour l’exécuter et le modifier dans le <Link to="/bac-a-sable">bac à sable</Link> (rien à installer).
        </p>
      ) : null}
      <Markdown
        text={lesson.body}
        className="prose lesson"
        copyButtons
        onTryPython={(code) => {
          try {
            sessionStorage.setItem(SANDBOX_KEY, code);
          } catch {
            /* stockage indisponible : le bac à sable s'ouvre avec son exemple */
          }
          navigate('/bac-a-sable');
        }}
      />
      <div className="actionbar">
        <button type="button" className="btn btn-primary" onClick={markRead}>
          {read ? 'Marquer à nouveau comme lue' : 'Marquer comme lue'}
        </button>
        <Link className="btn btn-secondary" to={`/qcm/${lesson.topicId}`}>
          QCM du thème
        </Link>
      </div>
    </>
  );
}
