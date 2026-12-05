import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { isPractice, useContent, type Content } from '../content/content';
import { loadProgress, logError, recordAttempt, updateError } from '../db/repo';
import { secondsSince } from '../hooks';
import { dueReviews, lastAttempts, percent } from '../stats/stats';
import type { ErrorEntry, Question } from '../types';
import { Breadcrumb, EmptyState, Loading, PageHeader, ProgressBar, UnvalidatedBadge, Verdict } from '../ui/components/basics';
import { ErrorEditor } from '../ui/components/ErrorEditor';
import { InlineMarkdown, Markdown } from '../ui/components/Markdown';
import { firstLine, plural } from '../ui/format';
import NotFound from './NotFound';

interface Setup {
  questions: Question[];
  title: string;
  crumbs: { label: string; to?: string }[];
  back: string;
  openErrors: Map<string, ErrorEntry[]>;
}

/**
 * Série de QCM : par thème (/qcm/:topicId), révision du jour (/entrainement?mode=revoir)
 * ou liste de questions (/entrainement?ids=a,b&titre=...).
 */
export default function Quiz() {
  const location = useLocation();
  return <QuizRunner key={location.key} />;
}

function buildSetup(content: Content, progress: Awaited<ReturnType<typeof loadProgress>>, topicId: string | undefined, params: URLSearchParams): Setup | 'not-found' {
  const last = lastAttempts(progress.attempts);
  const openErrors = new Map<string, ErrorEntry[]>();
  for (const e of progress.errors) {
    if (e.resolved || !e.questionId) continue;
    openErrors.set(e.questionId, [...(openErrors.get(e.questionId) ?? []), e]);
  }
  if (topicId) {
    const topic = content.topicById.get(topicId);
    if (!topic) return 'not-found';
    let questions = content.questions.filter((q) => q.topicId === topic.id && !isPractice(q));
    if (params.get('filtre') === 'non-maitrisees') questions = questions.filter((q) => !last.get(q.id)?.correct);
    return {
      questions,
      title: `QCM : ${topic.title}`,
      back: `/apprendre/${topic.id}`,
      crumbs: [{ label: 'Apprendre', to: '/apprendre' }, { label: topic.title, to: `/apprendre/${topic.id}` }, { label: 'QCM' }],
      openErrors,
    };
  }
  if (params.get('mode') === 'revoir') {
    const questions = dueReviews(progress.reviews, Date.now())
      .map((r) => content.questionById.get(r.questionId))
      .filter((q): q is Question => q !== undefined);
    return { questions, title: 'Révision du jour', back: '/', crumbs: [{ label: 'Accueil', to: '/' }, { label: 'Révision du jour' }], openErrors };
  }
  const ids = (params.get('ids') ?? '').split(',').filter(Boolean);
  const title = (params.get('titre') ?? 'Retravailler mes erreurs').slice(0, 80);
  return {
    questions: ids.map((id) => content.questionById.get(id)).filter((q): q is Question => q !== undefined),
    title,
    back: '/erreurs',
    crumbs: [{ label: 'Erreurs', to: '/erreurs' }, { label: title }],
    openErrors,
  };
}

function QuizRunner() {
  const { topicId } = useParams();
  const [params] = useSearchParams();
  const content = useContent();
  const [setup, setSetup] = useState<Setup | 'not-found' | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<{ q: Question; correct: boolean }[]>([]);

  useEffect(() => {
    let alive = true;
    loadProgress().then((progress) => {
      if (alive) setSetup(buildSetup(content, progress, topicId, params));
    });
    return () => {
      alive = false;
    };
    // La série est figée à l'ouverture : elle ne doit pas changer pendant qu'on répond.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (setup === 'not-found') return <NotFound />;
  if (!setup) return <Loading />;
  const { questions, title, crumbs, back, openErrors } = setup;

  const header = (
    <>
      <Breadcrumb items={crumbs} />
      <PageHeader title={title} />
    </>
  );
  if (!questions.length) {
    return (
      <>
        {header}
        <EmptyState action={<Link className="btn btn-secondary" to={back}>Retour</Link>}>Aucune question à proposer ici pour le moment.</EmptyState>
      </>
    );
  }

  const next = (correct: boolean | null) => {
    if (correct !== null) setResults((r) => [...r, { q: questions[index], correct }]);
    setIndex((i) => i + 1);
    window.scrollTo(0, 0);
  };

  if (index >= questions.length) {
    return (
      <>
        {header}
        <Summary results={results} back={back} />
      </>
    );
  }

  const q = questions[index];
  return (
    <>
      {header}
      <div className="quiz-head">
        <p className="quiz-counter">
          Question {index + 1} sur {questions.length} <UnvalidatedBadge validated={q.validated} />
        </p>
        <div className="progress progress-thin" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${percent(index, questions.length)}%` }} />
        </div>
      </div>
      {isPractice(q) ? (
        <section className="card">
          <h2 className="card-title">Exercice : {q.title ?? q.id}</h2>
          <p>Cet exercice s’ouvre dans l’éditeur de code.</p>
          <div className="button-row">
            <Link className="btn btn-primary" to={`/exercice/${q.id}`}>
              Ouvrir l’exercice
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => next(null)}>
              Passer
            </button>
          </div>
        </section>
      ) : (
        <QuestionCard key={q.id} q={q} isLast={index + 1 === questions.length} openErrors={openErrors.get(q.id) ?? []} onNext={next} />
      )}
    </>
  );
}

function QuestionCard({ q, isLast, openErrors, onNext }: { q: Question; isLast: boolean; openErrors: ErrorEntry[]; onNext: (correct: boolean) => void }) {
  const uid = useId();
  const [shownAt] = useState(() => Date.now());
  const [selected, setSelected] = useState<string[]>([]);
  const [answer, setAnswer] = useState<{ correct: boolean; entry: ErrorEntry | null } | null>(null);
  const [manualEntry, setManualEntry] = useState<ErrorEntry | null>(null);
  const [resolved, setResolved] = useState(false);
  const titleRef = useRef<HTMLParagraphElement>(null);
  const multiple = q.kind === 'multiple';
  const choices = q.choices ?? [];
  const good = choices.filter((c) => c.correct).map((c) => c.id);

  useEffect(() => {
    if (answer) titleRef.current?.focus();
  }, [answer]);

  const toggle = (id: string, checked: boolean) => {
    setSelected((s) => (multiple ? (checked ? [...s, id] : s.filter((x) => x !== id)) : [id]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (answer || !selected.length) return;
    const correct = selected.length === good.length && selected.every((id) => good.includes(id));
    setAnswer({ correct, entry: null });
    await recordAttempt({ question: q, correct, answer: selected, timeSec: secondsSince(shownAt) });
    if (!correct) {
      const entry = await logError({ topicId: q.topicId, questionId: q.id, cause: 'concept' });
      setAnswer({ correct, entry });
    }
  };

  return (
    <form className="quiz-form" noValidate onSubmit={submit}>
      <div className="quiz-prompt">
        <Markdown text={q.prompt} />
      </div>
      <p id={`${uid}-hint`} className="muted small">
        {multiple ? 'Plusieurs réponses possibles : cochez toutes les réponses justes.' : 'Une seule réponse juste.'}
      </p>
      <fieldset className="choices" aria-describedby={`${uid}-hint`}>
        <legend className="sr-only">Réponses proposées</legend>
        {choices.map((c) => {
          const isSel = selected.includes(c.id);
          const isGood = good.includes(c.id);
          const cls = answer ? (isGood ? ' is-correct' : isSel ? ' is-wrong' : '') : '';
          return (
            <label key={c.id} className={`choice${cls}`} htmlFor={`${uid}-${c.id}`}>
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`${uid}-choice`}
                id={`${uid}-${c.id}`}
                value={c.id}
                checked={isSel}
                disabled={answer !== null}
                onChange={(e) => toggle(c.id, e.target.checked)}
              />
              <span className="choice-text">
                <InlineMarkdown text={c.text} />
              </span>
              {answer && (isGood || isSel) ? (
                <span className="choice-mark">
                  {isGood ? <Verdict ok>{isSel ? 'Votre réponse, juste' : 'Réponse juste'}</Verdict> : <Verdict ok={false}>Votre réponse, fausse</Verdict>}
                </span>
              ) : null}
            </label>
          );
        })}
      </fieldset>

      {answer ? (
        <section className={`feedback ${answer.correct ? 'feedback-ok' : 'feedback-ko'}`} aria-label="Correction">
          <p className="feedback-title" tabIndex={-1} ref={titleRef}>
            <Verdict ok={answer.correct}>{answer.correct ? 'Bonne réponse' : 'Réponse incorrecte'}</Verdict>
          </p>
          <div className="feedback-expl">
            <h3 className="small-title">Explication</h3>
            <Markdown text={q.explanation} />
          </div>
          {!answer.correct && answer.entry ? <ErrorEditor entry={answer.entry} intro="Erreur ajoutée au journal. Précisez sa cause :" /> : null}
          {answer.correct && !manualEntry ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => setManualEntry(await logError({ topicId: q.topicId, questionId: q.id, cause: 'inattention' }))}
            >
              Ajouter quand même au journal des erreurs
            </button>
          ) : null}
          {manualEntry ? <ErrorEditor entry={manualEntry} intro="Ajouté au journal (par exemple, réponse trouvée au hasard) :" /> : null}
          {answer.correct && openErrors.length ? (
            resolved ? (
              <p className="small">
                <Verdict ok>Erreurs marquées comme résolues.</Verdict>
              </p>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  for (const e of openErrors) await updateError(e, { resolved: true });
                  setResolved(true);
                }}
              >
                Marquer {plural(openErrors.length, 'erreur précédente', 'erreurs précédentes')} comme résolue{openErrors.length > 1 ? 's' : ''}
              </button>
            )
          ) : null}
        </section>
      ) : null}

      <div className="actionbar">
        {answer ? (
          <button type="button" className="btn btn-primary" onClick={() => onNext(answer.correct)}>
            {isLast ? 'Voir le bilan' : 'Suivant'}
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={!selected.length}>
            Valider
          </button>
        )}
      </div>
    </form>
  );
}

function Summary({ results, back }: { results: { q: Question; correct: boolean }[]; back: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const ok = results.filter((r) => r.correct).length;
  const wrong = results.filter((r) => !r.correct).map((r) => r.q);
  return (
    <section className="card summary">
      <h2 tabIndex={-1} ref={ref}>
        Bilan de la série
      </h2>
      <p className="summary-score">
        {ok} / {results.length}
      </p>
      <ProgressBar pct={percent(ok, results.length)} label="Réponses justes" />
      {wrong.length ? (
        <div>
          <h3>Questions ratées</h3>
          <ul>
            {wrong.map((q) => (
              <li key={q.id}>
                <InlineMarkdown text={firstLine(q.prompt)} />
              </li>
            ))}
          </ul>
        </div>
      ) : results.length ? (
        <p>
          <Verdict ok>Tout est juste. Bravo !</Verdict>
        </p>
      ) : null}
      <div className="button-row">
        {wrong.length ? (
          <Link className="btn btn-primary" to={`/entrainement?ids=${wrong.map((q) => q.id).join(',')}&titre=${encodeURIComponent('Refaire les questions ratées')}`}>
            Refaire les questions ratées
          </Link>
        ) : null}
        <Link className="btn btn-secondary" to={back}>
          Retour
        </Link>
        <Link className="btn btn-secondary" to="/erreurs">
          Journal des erreurs
        </Link>
      </div>
    </section>
  );
}
