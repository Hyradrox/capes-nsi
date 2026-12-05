import { Link } from 'react-router';
import { useContent } from '../content/content';
import { useNow, useProgress } from '../hooks';
import {
  dailyActivity,
  examCompletion,
  examScore,
  frequentErrors,
  globalMastery,
  masteryByTopic,
  masteryTimeline,
  percent,
  sessionTotalSec,
  timeSpent,
} from '../stats/stats';
import { EmptyState, Loading, PageHeader, ProgressBar } from '../ui/components/basics';
import { BarChart, LineChart } from '../ui/components/Charts';
import { causeLabel, formatDate, formatDuration } from '../ui/format';

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="kpi">
      <span className="kpi-value">{value}</span>
      <span className="kpi-label">{label}</span>
    </div>
  );
}

/** Tableau de bord : recalculé à chaque changement de données (liveQuery). */
export default function Bilan() {
  const content = useContent();
  const progress = useProgress();
  const now = useNow();
  const header = (
    <PageHeader title="Bilan" subtitle="Votre progression, calculée à partir de vos réponses.">
      <p>
        <Link to="/planning">Mon planning : combien de temps par jour pour finir à temps</Link>
      </p>
    </PageHeader>
  );
  if (!progress) return <>{header}<Loading /></>;

  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const global = globalMastery(mastery);
  const time = timeSpent(progress, now);
  const week = dailyActivity(progress.attempts, 7, now).reduce((acc, d) => ({ count: acc.count + d.count, correct: acc.correct + d.correct }), { count: 0, correct: 0 });
  const openErrors = progress.errors.filter((e) => !e.resolved).length;
  const groups = frequentErrors(progress.errors).slice(0, 5);
  const sessions = [...progress.examSessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <>
      {header}
      <section className="kpis" aria-label="Indicateurs clés">
        <Kpi value={`${global.pct} %`} label="Maîtrise globale" />
        <Kpi value={`${global.attempted}/${global.total}`} label="Questions tentées" />
        <Kpi value={week.count ? `${percent(week.correct, week.count)} %` : '—'} label="Réussite sur 7 jours" />
        <Kpi value={formatDuration(time.total)} label="Temps passé" />
        <Kpi value={String(openErrors)} label="Erreurs à retravailler" />
      </section>

      <section className="card">
        <h2 className="card-title">Maîtrise par thème</h2>
        <ul className="mastery-list">
          {content.topics.map((t) => (
            <li key={t.id}>
              <Link to={`/apprendre/${t.id}`} className="mastery-link">
                <ProgressBar pct={mastery.get(t.id)?.pct ?? 0} label={t.title} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="card-title">Progression sur 30 jours</h2>
        {progress.attempts.length ? (
          <>
            <h3 className="small-title">Maîtrise globale (%)</h3>
            <LineChart title="Maîtrise globale sur 30 jours" points={masteryTimeline(content.questions, progress.attempts, 30, now).map((p) => ({ day: p.day, value: p.pct }))} />
            <h3 className="small-title">Réponses par jour (14 derniers jours)</h3>
            <BarChart title="Réponses par jour" points={dailyActivity(progress.attempts, 14, now).map((d) => ({ day: d.day, value: d.count, secondary: d.correct }))} />
          </>
        ) : (
          <EmptyState>Les courbes apparaîtront après vos premières réponses.</EmptyState>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">Erreurs fréquentes</h2>
        {groups.length ? (
          <ol>
            {groups.map((g) => (
              <li key={g.topicId}>
                <strong>{content.topicById.get(g.topicId)?.title ?? g.topicId}</strong> : {g.count} (surtout {causeLabel(g.causes[0]?.cause ?? '').toLowerCase()})
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Aucune erreur non résolue.</p>
        )}
        <Link className="btn btn-secondary btn-sm" to="/erreurs">
          Ouvrir le journal des erreurs
        </Link>
      </section>

      <section className="card">
        <h2 className="card-title">Temps passé</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Activité</th>
                <th scope="col">Durée</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Leçons', time.lessons],
                  ['QCM', time.qcm],
                  ['Exercices de code', time.code],
                  ['Examens blancs', time.exams],
                  ['Total', time.total],
                ] as [string, number][]
              ).map(([label, sec]) => (
                <tr key={label}>
                  <td>{label}</td>
                  <td>{formatDuration(sec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">Leçons : temps compté quand vous marquez la leçon comme lue. QCM et exercices : temps de réponse.</p>
      </section>

      <section className="card">
        <h2 className="card-title">Historique des examens blancs</h2>
        {sessions.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Historique des examens">
            <table>
              <thead>
                <tr>
                  {['Date', 'Sujet', 'Complétion', 'Note estimée', 'Durée'].map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => {
                  const exam = content.examById.get(s.examId);
                  return (
                    <tr key={s.id}>
                      <td>{formatDate(s.startedAt)}</td>
                      <td>
                        <Link to={`/session/${s.id}`}>{exam?.title ?? s.examId}</Link>
                      </td>
                      <td>{exam ? `${examCompletion(exam, s).pct} %` : '—'}</td>
                      <td>{exam && s.endedAt ? `${examScore(exam, s).sur20}/20` : 'En cours'}</td>
                      <td>{formatDuration(sessionTotalSec(s, now))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Aucun examen blanc pour l’instant.</p>
        )}
      </section>
    </>
  );
}
