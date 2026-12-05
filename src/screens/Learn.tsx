import { Link } from 'react-router';
import { isPractice, useContent } from '../content/content';
import { useProgress } from '../hooks';
import { masteryByTopic } from '../stats/stats';
import { Loading, PageHeader, PriorityBadge, ProgressBar } from '../ui/components/basics';
import { plural } from '../ui/format';

export default function Learn() {
  const content = useContent();
  const progress = useProgress();
  const header = (
    <>
      <PageHeader title="Apprendre" subtitle="Les thèmes du programme 2027 : leçons, QCM et exercices." />
      <div className="notice python-notice">
        <p>
          <strong>Débutant en algorithmique ?</strong> Commencez par la leçon <Link to="/lecon/algo-0-partir-de-zero">« Partir de zéro »</Link> : animations pas à pas, exemples à exécuter, vidéos conseillées.
        </p>
        <p>
          <span aria-hidden="true">🐍 </span>Pour pratiquer Python ou SQL librement : le <Link to="/bac-a-sable">bac à sable</Link> (rien à installer).
        </p>
      </div>
    </>
  );
  if (!progress) return <>{header}<Loading /></>;
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const read = new Set(progress.lessonReads.map((r) => r.lessonId));

  return (
    <>
      {header}
      <ul className="topic-grid">
        {content.topics.map((t) => {
          const lessons = content.lessons.filter((l) => l.topicId === t.id);
          const nRead = lessons.filter((l) => read.has(l.id)).length;
          const nQcm = content.questions.filter((q) => q.topicId === t.id && !isPractice(q)).length;
          const nCode = content.questions.filter((q) => q.topicId === t.id && isPractice(q)).length;
          return (
            <li key={t.id}>
              <Link className="card topic-card" to={`/apprendre/${t.id}`}>
                <span className="topic-card-head">
                  <h2 className="topic-title">{t.title}</h2>
                  <PriorityBadge priority={t.priority} />
                </span>
                <p className="muted small">{t.short}</p>
                <ProgressBar pct={mastery.get(t.id)?.pct ?? 0} label="Maîtrise" />
                <p className="muted small">
                  {nRead}/{lessons.length} leçon{lessons.length > 1 ? 's' : ''} lue{nRead > 1 ? 's' : ''} · {plural(nQcm, 'QCM', 'QCM')} · {plural(nCode, 'exercice', 'exercices')}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
