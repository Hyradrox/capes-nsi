import { Link, useParams } from 'react-router';
import { isPractice, useContent } from '../content/content';
import { useProgress } from '../hooks';
import { lastAttempts, masteryByTopic } from '../stats/stats';
import { Breadcrumb, EmptyState, Loading, PageHeader, PriorityBadge, ProgressBar, UnvalidatedBadge, Verdict } from '../ui/components/basics';
import { formatDate } from '../ui/format';
import NotFound from './NotFound';

export default function TopicPage() {
  const { topicId = '' } = useParams();
  const content = useContent();
  const progress = useProgress();
  const topic = content.topicById.get(topicId);
  if (!topic) return <NotFound />;
  if (!progress) return <Loading />;

  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts).get(topic.id);
  const last = lastAttempts(progress.attempts);
  const reads = new Map(progress.lessonReads.map((r) => [r.lessonId, r]));
  const lessons = content.lessons.filter((l) => l.topicId === topic.id);
  const qcm = content.questions.filter((q) => q.topicId === topic.id && !isPractice(q));
  const practice = content.questions.filter((q) => q.topicId === topic.id && isPractice(q));
  const notMastered = qcm.filter((q) => !last.get(q.id)?.correct);

  return (
    <>
      <Breadcrumb items={[{ label: 'Apprendre', to: '/apprendre' }, { label: topic.title }]} />
      <PageHeader title={topic.title} subtitle={topic.description}>
        <p>
          <PriorityBadge priority={topic.priority} />
        </p>
      </PageHeader>
      <ProgressBar pct={mastery?.pct ?? 0} label={`Maîtrise du thème (${mastery?.mastered ?? 0}/${mastery?.total ?? 0} questions réussies à la dernière tentative)`} />
      {topic.programme.length ? (
        <details className="card programme">
          <summary>Ce que couvre ce thème (programme 2027)</summary>
          <ul>
            {topic.programme.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <h2>Leçons</h2>
      {lessons.length ? (
        <ul className="item-list">
          {lessons.map((l) => {
            const r = reads.get(l.id);
            return (
              <li key={l.id}>
                <Link className="item" to={`/lecon/${l.id}`}>
                  <span className="item-main">
                    {l.title} <UnvalidatedBadge validated={l.validated} />
                  </span>
                  <span className="item-meta">{r ? <Verdict ok>Lue le {formatDate(r.readAt)}</Verdict> : `${l.minutes} min de lecture`}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState>Aucune leçon pour ce thème pour l’instant.</EmptyState>
      )}

      <h2>QCM</h2>
      {qcm.length ? (
        <div className="button-row">
          <Link className="btn btn-primary" to={`/qcm/${topic.id}`}>
            Faire le QCM ({qcm.length} questions)
          </Link>
          {notMastered.length && notMastered.length < qcm.length ? (
            <Link className="btn btn-secondary" to={`/qcm/${topic.id}?filtre=non-maitrisees`}>
              Seulement les non maîtrisées ({notMastered.length})
            </Link>
          ) : null}
        </div>
      ) : (
        <EmptyState>Aucun QCM pour ce thème pour l’instant.</EmptyState>
      )}

      <h2>Exercices</h2>
      {practice.length ? (
        <ul className="item-list">
          {practice.map((q) => {
            const a = last.get(q.id);
            return (
              <li key={q.id}>
                <Link className="item" to={`/exercice/${q.id}`}>
                  <span className="item-main">
                    {q.title ?? q.id} <span className="badge badge-info">{q.kind === 'sql' ? 'SQL' : 'Python'}</span> <UnvalidatedBadge validated={q.validated} />
                  </span>
                  <span className="item-meta">{a ? <Verdict ok={a.correct}>{a.correct ? 'Réussi' : 'Échoué'}</Verdict> : 'Non tenté'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState>Pas d’exercice pour ce thème.</EmptyState>
      )}
    </>
  );
}
