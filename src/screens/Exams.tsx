import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router';
import { useContent } from '../content/content';
import { db, uid } from '../db/db';
import { saveExamSession } from '../db/repo';
import { useNow } from '../hooks';
import { examCompletion, examQuestions, examScore, newSession, sessionTotalSec } from '../stats/stats';
import type { Exam, ExamKind, ExamSession } from '../types';
import { Badge, Breadcrumb, EmptyState, Loading, PageHeader, UnvalidatedBadge } from '../ui/components/basics';
import { Markdown } from '../ui/components/Markdown';
import { formatDate, formatDuration, plural } from '../ui/format';
import NotFound from './NotFound';

export const KIND_LABELS: Record<ExamKind, string> = {
  ecrit1: 'Écrit 1 · épreuve disciplinaire · 4 h · coefficient 3',
  ecrit2: 'Écrit 2 · épreuve disciplinaire appliquée · 4 h · coefficient 2',
  oral1: 'Oral 1 · exposé disciplinaire · préparation 2 h 30 puis 1 h · coefficient 5',
  oral2: 'Oral 2 · entretien avec le jury · 35 min · coefficient 3',
};

const OFFICIAL_LINKS: [string, string][] = [
  ['Sujets zéro et sujets officiels (devenirenseignant.gouv.fr)', 'https://www.devenirenseignant.gouv.fr/exemples-de-sujets-des-concours-externes-bac3-de-recrutement-d-enseignants-1405'],
  ['Programme NSI de la session 2027', 'https://www.devenirenseignant.gouv.fr/les-programmes-des-concours-externes-bac3-de-recrutement-d-enseignants-du-second-degre-de-la-session-1781'],
  ['Calendrier de la session 2027', 'https://www.devenirenseignant.gouv.fr/le-calendrier-des-concours-de-recrutement-d-enseignants-du-second-degre-de-la-session-2027-1562'],
  ['Site du jury du CAPES NSI', 'https://capes-nsi.org'],
];

const minutes = (m: number) => (m >= 60 ? formatDuration(m * 60) : `${m} min`);

function sessionsOf(sessions: ExamSession[], examId: string) {
  return sessions.filter((s) => s.examId === examId).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

function ExamCard({ exam, sessions }: { exam: Exam; sessions: ExamSession[] }) {
  const now = useNow();
  const mine = sessionsOf(sessions, exam.id);
  const running = mine.find((s) => !s.endedAt);
  const lastDone = mine.find((s) => s.endedAt);
  return (
    <li>
      <article className="card exam-card">
        <h3 className="card-title">{exam.title}</h3>
        <p className="muted small">
          {KIND_LABELS[exam.kind]} <UnvalidatedBadge validated={exam.validated} />
        </p>
        <p className="small">
          {plural(examQuestions(exam).length, 'question', 'questions')} · {minutes(exam.durationMin)}
        </p>
        {lastDone ? (
          <p className="small">
            Dernière fois le {formatDate(lastDone.startedAt)} : complétion {examCompletion(exam, lastDone).pct} %, note estimée {examScore(exam, lastDone).sur20}/20.
          </p>
        ) : null}
        <div className="button-row">
          {running ? (
            <Link className="btn btn-primary" to={`/session/${running.id}`}>
              Reprendre ({formatDuration(sessionTotalSec(running, now))} écoulées)
            </Link>
          ) : (
            <Link className="btn btn-primary" to={`/examen/${exam.id}`}>
              Commencer
            </Link>
          )}
          {lastDone ? (
            <Link className="btn btn-secondary" to={`/session/${lastDone.id}`}>
              Voir la correction
            </Link>
          ) : null}
        </div>
      </article>
    </li>
  );
}

export function ExamsList() {
  const content = useContent();
  const sessions = useLiveQuery(() => db.examSessions.toArray(), []);
  const header = <PageHeader title="Examens blancs" subtitle="Sujets originaux construits sur le format officiel 2027, avec chronomètre et auto-évaluation." />;
  if (!sessions) return <>{header}<Loading /></>;
  const ecrits = content.exams.filter((e) => e.kind === 'ecrit1' || e.kind === 'ecrit2');
  const oraux = content.exams.filter((e) => e.kind === 'oral1' || e.kind === 'oral2');
  return (
    <>
      {header}
      <h2>Épreuves écrites</h2>
      {ecrits.length ? <ul className="card-list">{ecrits.map((e) => <ExamCard key={e.id} exam={e} sessions={sessions} />)}</ul> : <EmptyState>Aucun sujet écrit.</EmptyState>}
      <h2>Épreuves orales</h2>
      {oraux.length ? <ul className="card-list">{oraux.map((e) => <ExamCard key={e.id} exam={e} sessions={sessions} />)}</ul> : <EmptyState>Aucun sujet oral.</EmptyState>}
      <section className="card">
        <h2 className="card-title">Sujets officiels</h2>
        <p className="small">Entraînez-vous aussi sur les sujets publiés (sujets zéro, session 2026). Ils ne sont pas recopiés ici : ouvrez-les sur le site officiel, puis notez vos erreurs dans le journal.</p>
        <ul>
          {OFFICIAL_LINKS.map(([label, url]) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                {label}
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function ExamIntro() {
  const { examId = '' } = useParams();
  const content = useContent();
  const navigate = useNavigate();
  const sessions = useLiveQuery(() => db.examSessions.where('examId').equals(examId).toArray(), [examId]);
  const exam = content.examById.get(examId);
  if (!exam) return <NotFound />;
  const total = examQuestions(exam).reduce((s, q) => s + q.points, 0);
  const mine = sessionsOf(sessions ?? [], exam.id);

  const start = async () => {
    const session = newSession(exam, uid(), new Date().toISOString());
    await saveExamSession(session);
    navigate(`/session/${session.id}`);
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Examens blancs', to: '/examens' }, { label: exam.title }]} />
      <PageHeader title={exam.title} subtitle={KIND_LABELS[exam.kind]}>
        <p>
          <UnvalidatedBadge validated={exam.validated} />
        </p>
      </PageHeader>
      <section className="card">
        <Markdown text={exam.intro} />
      </section>
      <section className="card">
        <h2 className="card-title">Déroulement</h2>
        <ol>
          {exam.phases.map((p) => (
            <li key={p.label}>
              {p.label} : {minutes(p.min)}
            </li>
          ))}
        </ol>
        <p className="small">
          {plural(examQuestions(exam).length, 'question', 'questions')}, barème total {total} points (ramené sur 20). <Badge variant="info">Corrigé visible à la fin</Badge>
        </p>
        <p className="small muted">Conseil : composez sur papier, sans document, comme le jour de l’épreuve. Marquez chaque question « fait », « partiel » ou « non fait » au fil de l’eau.</p>
      </section>
      <div className="actionbar">
        <button type="button" className="btn btn-primary btn-lg" onClick={start}>
          Lancer le chronomètre
        </button>
      </div>
      {mine.length ? (
        <section>
          <h2>Vos passages</h2>
          <ul className="item-list">
            {mine.map((s) => (
              <li key={s.id}>
                <Link className="item" to={`/session/${s.id}`}>
                  <span className="item-main">Le {formatDate(s.startedAt)}</span>
                  <span className="item-meta">{s.endedAt ? `Complétion ${examCompletion(exam, s).pct} % · ${examScore(exam, s).sur20}/20` : 'En cours'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
