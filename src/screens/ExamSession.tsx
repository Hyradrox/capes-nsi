import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useContent } from '../content/content';
import { db } from '../db/db';
import { saveExamSession } from '../db/repo';
import { examCompletion, examScore, finishSession, nextPhase, pauseSession, phaseElapsedSec, resumeSession } from '../stats/stats';
import type { AnswerStatus, Exam, ExamQuestion, ExamSession } from '../types';
import { Badge, Breadcrumb, Loading, PageHeader, ProgressBar } from '../ui/components/basics';
import { useConfirm, useToast } from '../ui/components/feedback';
import { Markdown } from '../ui/components/Markdown';
import { formatClock, formatDuration } from '../ui/format';
import { KIND_LABELS } from './Exams';
import NotFound from './NotFound';

const STATUS_OPTIONS: [AnswerStatus, string][] = [
  ['fait', 'Fait'],
  ['partiel', 'Partiel'],
  ['non-fait', 'Non fait'],
];

async function save(exam: Exam, next: ExamSession) {
  await saveExamSession({ ...next, selfScore: examScore(exam, next).sur20 });
}

export default function ExamSessionPage() {
  const { sessionId = '' } = useParams();
  const content = useContent();
  const session = useLiveQuery(() => db.examSessions.get(sessionId).then((s) => s ?? null), [sessionId]);
  if (session === undefined) return <Loading />;
  const exam = session ? content.examById.get(session.examId) : undefined;
  if (!session || !exam) return <NotFound />;
  return <SessionView exam={exam} session={session} />;
}

function Timer({ exam, session }: { exam: Exam; session: ExamSession }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const c = examCompletion(exam, session);
  const phase = exam.phases[session.phaseIndex] ?? exam.phases[exam.phases.length - 1];
  const remaining = phase.min * 60 - phaseElapsedSec(session, now);
  const overtime = !session.endedAt && remaining < 0;
  const message = overtime ? `Temps écoulé pour la phase « ${phase.label} ».` : '';

  return (
    <div className="exam-bar">
      <div className="exam-bar-row">
        <span className="timer">
          {session.endedAt ? (
            <>
              <span className="timer-phase">Terminé · durée </span>
              <span className="timer-clock">{formatClock(session.totalSec)}</span>
            </>
          ) : (
            <>
              <span className="timer-phase">
                {phase.label}
                {exam.phases.length > 1 ? ` (${session.phaseIndex + 1}/${exam.phases.length})` : ''} ·{' '}
              </span>
              <span className={`timer-clock${overtime ? ' overtime' : ''}`} role="timer" aria-label={remaining >= 0 ? `Temps restant ${formatClock(remaining)}` : `Dépassement ${formatClock(-remaining)}`}>
                {remaining >= 0 ? formatClock(remaining) : `+${formatClock(-remaining)}`}
              </span>
            </>
          )}
        </span>
        {!session.endedAt ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => save(exam, session.runningSince ? pauseSession(session, Date.now()) : resumeSession(session, Date.now()))}
          >
            {session.runningSince ? 'Pause' : 'Reprendre'}
          </button>
        ) : null}
      </div>
      <div className="exam-completion">
        <ProgressBar pct={c.pct} label={`Complétion : ${c.done}/${c.total} questions traitées`} />
      </div>
      <p className="sr-only" aria-live="assertive">
        {message}
      </p>
    </div>
  );
}

function ScoreInput({ exam, session, q }: { exam: Exam; session: ExamSession; q: ExamQuestion }) {
  const [value, setValue] = useState(session.scores[q.id] !== undefined ? String(session.scores[q.id]) : '');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(session);
  useEffect(() => {
    latest.current = session;
  }, [session]);
  const id = `score-${q.id}`;
  const onChange = (v: string) => {
    setValue(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const n = v.trim() === '' ? NaN : Number(v.replace(',', '.'));
      const scores = { ...latest.current.scores };
      if (Number.isFinite(n)) scores[q.id] = Math.min(Math.max(n, 0), q.points);
      else delete scores[q.id];
      void save(exam, { ...latest.current, scores });
    }, 300);
  };
  return (
    <div className="field field-inline">
      <label htmlFor={id}>Points obtenus (sur {q.points})</label>
      <input id={id} type="number" min={0} max={q.points} step={0.25} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function SessionView({ exam, session }: { exam: Exam; session: ExamSession }) {
  const confirm = useConfirm();
  const toast = useToast();
  const finished = Boolean(session.endedAt);
  const [consignesOpen] = useState(() => !finished && Object.keys(session.answered).length === 0);
  const c = examCompletion(exam, session);
  const sc = examScore(exam, session);

  const finish = async () => {
    const ok = await confirm({ title: 'Terminer l’épreuve ?', message: 'Le chronomètre s’arrête et le corrigé s’affiche pour l’auto-évaluation.', confirmLabel: 'Terminer' });
    if (!ok) return;
    await save(exam, finishSession(session, Date.now()));
    toast('Épreuve terminée. Notez-vous avec le corrigé.');
    window.scrollTo(0, 0);
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Examens blancs', to: '/examens' }, { label: exam.title }]} />
      <PageHeader title={exam.title} subtitle={KIND_LABELS[exam.kind]} />
      <Timer exam={exam} session={session} />
      {finished ? (
        <section className="card summary" aria-label="Résultat">
          <h2 className="card-title">Résultat</h2>
          <div className="kpis">
            <div className="kpi">
              <span className="kpi-value">{c.pct} %</span>
              <span className="kpi-label">Complétion</span>
            </div>
            <div className="kpi">
              <span className="kpi-value">{sc.sur20}/20</span>
              <span className="kpi-label">Note estimée</span>
            </div>
            <div className="kpi">
              <span className="kpi-value">{formatDuration(session.totalSec)}</span>
              <span className="kpi-label">Durée</span>
            </div>
          </div>
          <p className="small muted">
            Auto-évaluation : {sc.graded}/{sc.total} questions notées ({sc.points}/{sc.max} points). Comparez votre copie au corrigé et saisissez vos points.
          </p>
        </section>
      ) : null}
      <details className="card" open={consignesOpen}>
        <summary>Consignes</summary>
        <Markdown text={exam.intro} />
      </details>
      {exam.documents ? (
        <details className="card documents">
          <summary>Documents annexes</summary>
          <Markdown text={exam.documents} copyButtons />
        </details>
      ) : null}
      {exam.parts.map((part, pi) => (
        <section key={part.id} className="exam-part">
          <h2>{part.title}</h2>
          {part.intro ? <Markdown text={part.intro} /> : null}
          {part.questions.map((q, qi) => (
            <article key={q.id} className="card exam-question" id={`q-${q.id}`}>
              <h3 className="exam-q-title">
                Question {pi + 1}.{qi + 1} <Badge variant="info">{`${q.points} pt${q.points > 1 ? 's' : ''}`}</Badge>
              </h3>
              <Markdown text={q.prompt} />
              <fieldset className="segmented" aria-label={`Statut de la question ${pi + 1}.${qi + 1}`}>
                {STATUS_OPTIONS.map(([value, label]) => {
                  const id = `st-${q.id}-${value}`;
                  return (
                    <span key={value} className="segment">
                      <input
                        type="radio"
                        name={`st-${q.id}`}
                        id={id}
                        value={value}
                        checked={session.answered[q.id] === value}
                        onChange={() => save(exam, { ...session, answered: { ...session.answered, [q.id]: value } })}
                      />
                      <label htmlFor={id}>{label}</label>
                    </span>
                  );
                })}
              </fieldset>
              {finished ? (
                <>
                  <details className="corrige" open>
                    <summary>Corrigé et barème</summary>
                    <Markdown text={q.corrige} copyButtons />
                  </details>
                  <ScoreInput exam={exam} session={session} q={q} />
                </>
              ) : null}
            </article>
          ))}
        </section>
      ))}
      <div className="actionbar">
        {finished ? (
          <>
            <Link className="btn btn-secondary" to="/examens">
              Retour aux examens
            </Link>
            <Link className="btn btn-secondary" to="/bilan">
              Voir le bilan
            </Link>
          </>
        ) : (
          <>
            {session.phaseIndex < exam.phases.length - 1 ? (
              <button type="button" className="btn btn-secondary" onClick={() => save(exam, nextPhase(session, exam, Date.now()))}>
                Phase suivante : {exam.phases[session.phaseIndex + 1].label}
              </button>
            ) : null}
            <button type="button" className="btn btn-primary" onClick={finish}>
              Terminer l’épreuve
            </button>
          </>
        )}
      </div>
    </>
  );
}
