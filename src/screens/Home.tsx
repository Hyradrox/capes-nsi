import { Link } from 'react-router';
import { DEFAULT_ECRITS_DATE, EXPORT_REMINDER_DAYS } from '../config';
import { useAuth } from '../cloud/auth';
import { useContent } from '../content/content';
import { useMeta, useNow, useProgress } from '../hooks';
import { DAY_MS, daysUntil, dueReviews, globalMastery, masteryByTopic } from '../stats/stats';
import { Loading, ProgressBar, useDocumentTitle } from '../ui/components/basics';
import { PlanSummary } from '../ui/components/PlanSummary';
import { formatDate, formatLongDate, plural } from '../ui/format';

const PRIORITY_ORDER: Record<string, number> = { 'très haute': 0, haute: 1, moyenne: 2, basse: 3 };

export default function Home() {
  useDocumentTitle('Accueil');
  const auth = useAuth();
  const content = useContent();
  const progress = useProgress();
  const ecritsDate = useMeta('ecritsDate', DEFAULT_ECRITS_DATE);
  const lastRoute = useMeta('lastRoute', '');
  const lastExport = useMeta('lastExportAt', '');
  const now = useNow();
  if (!progress || ecritsDate === undefined || lastRoute === undefined || lastExport === undefined) return <Loading />;

  const days = daysUntil(String(ecritsDate), now);
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const global = globalMastery(mastery);
  const due = dueReviews(progress.reviews, now).filter((r) => content.questionById.has(r.questionId));
  const openErrors = progress.errors.filter((e) => !e.resolved).length;

  let continueTo = typeof lastRoute === 'string' && lastRoute.startsWith('/') ? lastRoute : '';
  let continueLabel = 'Reprendre là où vous en étiez';
  if (!continueTo) {
    const next = [...content.topics].sort(
      (a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) || (mastery.get(a.id)?.pct ?? 0) - (mastery.get(b.id)?.pct ?? 0),
    )[0];
    continueTo = next ? `/apprendre/${next.id}` : '/apprendre';
    continueLabel = next ? `Commencer par : ${next.title}` : 'Choisir un thème';
  }

  const countdown = days === null ? '—' : days > 0 ? `J-${days}` : days === 0 ? 'Jour J' : 'Écrits passés';
  const hasData = progress.attempts.length + progress.errors.length + progress.lessonReads.length + progress.examSessions.length > 0;
  const lastExportMs = lastExport ? Date.parse(String(lastExport)) : NaN;
  // En mode connecté, la base en ligne garde tout : pas besoin d'exporter.
  const needsExport = !auth && hasData && (Number.isNaN(lastExportMs) || now - lastExportMs > EXPORT_REMINDER_DAYS * DAY_MS);

  return (
    <>
      <h1 className="sr-only" tabIndex={-1}>
        Accueil
      </h1>
      <section className="hero" aria-labelledby="hero-title">
        <p className="hero-kicker" id="hero-title">
          Écrits du CAPES NSI 2027
        </p>
        <p className="hero-count">{countdown}</p>
        <p className="hero-date">
          1re épreuve : {formatLongDate(String(ecritsDate))}. <Link to="/reglages">Modifier la date</Link>
        </p>
      </section>
      <Link className="btn btn-primary btn-block btn-lg" to={continueTo}>
        <span>Continuer</span>
        <span className="btn-sub">{continueLabel}</span>
      </Link>
      <PlanSummary progress={progress} now={now} />
      <section className="card" aria-labelledby="review-title">
        <h2 id="review-title" className="card-title">
          À revoir aujourd’hui
        </h2>
        {due.length ? (
          <>
            <p>{plural(due.length, 'question ratée revient', 'questions ratées reviennent')} aujourd’hui (répétition espacée).</p>
            <Link className="btn btn-secondary" to="/entrainement?mode=revoir">
              Réviser maintenant ({due.length})
            </Link>
          </>
        ) : (
          <p className="muted">Rien à revoir pour l’instant. Les questions ratées reviendront ici à intervalles croissants.</p>
        )}
      </section>
      <section className="kpis kpis-compact" aria-label="Résumé">
        <Link className="kpi" to="/bilan">
          <span className="kpi-value">{global.pct} %</span>
          <span className="kpi-label">Maîtrise globale</span>
        </Link>
        <Link className="kpi" to="/erreurs">
          <span className="kpi-value">{openErrors}</span>
          <span className="kpi-label">Erreurs à retravailler</span>
        </Link>
      </section>
      <ProgressBar pct={global.pct} label={`${global.mastered} questions maîtrisées sur ${global.total}`} />
      {needsExport ? (
        <div className="notice notice-warn" role="note">
          <p>{Number.isNaN(lastExportMs) ? 'Vous n’avez jamais sauvegardé vos données.' : `Dernière sauvegarde le ${formatDate(String(lastExport))}.`}</p>
          <p>Le navigateur peut effacer ses données. Exportez une copie chaque semaine.</p>
          <Link className="btn btn-secondary btn-sm" to="/reglages">
            Exporter mes données
          </Link>
        </div>
      ) : null}
    </>
  );
}
