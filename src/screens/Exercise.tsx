import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { LS_DRAFT_PREFIX } from '../config';
import { useContent } from '../content/content';
import { logError, recordAttempt } from '../db/repo';
import { runPython, type RunOutcome } from '../python/runner';
import { compareTables, extractSchema, type QueryTable } from '../sql/engine';
import { runSql } from '../sql/runner';
import type { ErrorCause, ErrorEntry, Question } from '../types';
import { Breadcrumb, PageHeader, UnvalidatedBadge, Verdict } from '../ui/components/basics';
import { CodeEditor } from '../ui/components/CodeEditor';
import { ErrorEditor } from '../ui/components/ErrorEditor';
import { useConfirm } from '../ui/components/feedback';
import { Markdown } from '../ui/components/Markdown';
import { readPref, writePref } from '../ui/preferences';
import NotFound from './NotFound';

const SYNTAX_ERRORS = ['SyntaxError', 'IndentationError', 'TabError', 'NameError'];

type Outcome =
  | { kind: 'status'; text: string }
  | { kind: 'fatal'; text: string }
  | { kind: 'python'; outcome: RunOutcome }
  | { kind: 'sql'; ok: boolean; error?: string; reason?: string; table: QueryTable | null; timeout?: boolean };

export default function Exercise() {
  const { questionId = '' } = useParams();
  const content = useContent();
  const q = content.questionById.get(questionId);
  if (!q || (q.kind !== 'code' && q.kind !== 'sql')) return <NotFound />;
  return <ExerciseView key={q.id} q={q} schema={q.database ? (content.sqlDatabases[q.database] ?? '') : ''} topicTitle={content.topicById.get(q.topicId)?.title ?? 'Thème'} />;
}

function ExerciseView({ q, schema, topicTitle }: { q: Question; schema: string; topicTitle: string }) {
  const confirm = useConfirm();
  const isSql = q.kind === 'sql';
  const draftKey = `${LS_DRAFT_PREFIX}${q.id}`;
  const [code, setCode] = useState(() => readPref(draftKey) ?? q.starter ?? '');
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [failed, setFailed] = useState<ErrorCause | null>(null);
  const [entry, setEntry] = useState<ErrorEntry | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [lastRunAt, setLastRunAt] = useState(() => Date.now());
  const schemaText = useMemo(() => (isSql ? extractSchema(schema) : ''), [isSql, schema]);

  const onChange = (v: string) => {
    setCode(v);
    writePref(draftKey, v);
  };

  const finish = async (passed: boolean, cause: ErrorCause) => {
    const now = Date.now();
    await recordAttempt({ question: q, correct: passed, answer: code.slice(0, 20000), timeSec: (now - lastRunAt) / 1000 });
    setLastRunAt(now);
    setEntry(null);
    if (passed) {
      setSucceeded(true);
      setFailed(null);
    } else setFailed(cause);
  };

  const runPy = async () => {
    setRunning(true);
    setOutcome({ kind: 'status', text: 'Chargement de Python… (environ 12 Mo la première fois, ensuite disponible hors ligne)' });
    const r = await runPython(code, q.tests ?? [], { onStatus: (s) => s === 'running' && setOutcome({ kind: 'status', text: 'Exécution des tests…' }) });
    setRunning(false);
    if (r.status === 'fatal') {
      setOutcome({ kind: 'fatal', text: r.message });
      return;
    }
    setOutcome({ kind: 'python', outcome: r });
    if (r.status === 'timeout') await finish(false, 'complexité');
    else await finish(r.result.passed, SYNTAX_ERRORS.includes(r.result.errorType ?? '') ? 'syntaxe' : 'concept');
  };

  const runQuery = async () => {
    setRunning(true);
    setOutcome({ kind: 'status', text: 'Exécution de la requête…' });
    const r = await runSql(schema, [code, q.solution ?? '']);
    setRunning(false);
    if (r.status === 'timeout') {
      setOutcome({ kind: 'sql', ok: false, timeout: true, table: null, error: 'Temps dépassé : la requête tourne trop longtemps.' });
      await finish(false, 'complexité');
      return;
    }
    if (r.status === 'fatal') {
      setOutcome({ kind: 'fatal', text: r.message });
      return;
    }
    const [mine, expected] = r.results;
    if (!mine.ok) {
      setOutcome({ kind: 'sql', ok: false, error: mine.error, table: null });
      await finish(false, 'syntaxe');
      return;
    }
    const cmp = expected.ok ? compareTables(mine.table, expected.table, q.ordered === true) : { equal: false, reason: 'Correction indisponible.' };
    setOutcome({ kind: 'sql', ok: cmp.equal, reason: cmp.reason, table: mine.table });
    await finish(cmp.equal, 'concept');
  };

  const revealSolution = async () => {
    if (!succeeded) {
      const ok = await confirm({ title: 'Afficher la correction ?', message: 'Conseil : cherchez encore un peu, puis comparez. Afficher maintenant ?', confirmLabel: 'Afficher' });
      if (!ok) return;
    }
    setShowSolution(true);
  };

  const reset = async () => {
    const ok = await confirm({ title: 'Réinitialiser le code ?', message: 'Votre code actuel sera remplacé par le code de départ.', confirmLabel: 'Réinitialiser', danger: true });
    if (ok) onChange(q.starter ?? '');
  };

  return (
    <>
      <Breadcrumb items={[{ label: 'Apprendre', to: '/apprendre' }, { label: topicTitle, to: `/apprendre/${q.topicId}` }, { label: q.title ?? 'Exercice' }]} />
      <PageHeader title={q.title ?? 'Exercice'}>
        <p>
          <span className="badge badge-info">{isSql ? 'SQL' : 'Python'}</span> <UnvalidatedBadge validated={q.validated} />
        </p>
      </PageHeader>
      <section className="card statement" aria-label="Énoncé">
        <Markdown text={q.prompt} copyButtons />
      </section>
      {isSql ? (
        <details className="card">
          <summary>Schéma de la base</summary>
          <Markdown text={`\`\`\`sql\n${schemaText}\n\`\`\``} />
        </details>
      ) : null}
      <p className="muted small mobile-only">Astuce : les exercices longs sont plus confortables sur ordinateur.</p>
      <CodeEditor value={code} onChange={onChange} language={isSql ? 'sql' : 'python'} label={isSql ? 'Votre requête SQL' : 'Votre code Python'} />
      <div className="actionbar">
        <button type="button" className="btn btn-primary" disabled={running} onClick={isSql ? runQuery : runPy}>
          {isSql ? 'Exécuter et vérifier' : 'Exécuter les tests'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          Réinitialiser
        </button>
      </div>
      <div className="run-output" aria-live="polite">
        {outcome ? <OutcomeView outcome={outcome} /> : null}
        {failed && !entry ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={async () => setEntry(await logError({ topicId: q.topicId, questionId: q.id, cause: failed }))}>
            Ajouter au journal des erreurs
          </button>
        ) : null}
        {entry ? <ErrorEditor entry={entry} intro="Erreur ajoutée au journal :" /> : null}
      </div>
      {!showSolution ? (
        <p>
          <button type="button" className="btn btn-ghost" onClick={revealSolution}>
            Voir la correction
          </button>
        </p>
      ) : null}
      {showSolution ? (
        <section className="card solution">
          <h2 className="card-title">Correction proposée</h2>
          <Markdown text={`\`\`\`${isSql ? 'sql' : 'python'}\n${q.solution ?? ''}\n\`\`\`\n\n${q.explanation}`} copyButtons />
        </section>
      ) : null}
    </>
  );
}

function ResultTable({ table }: { table: QueryTable }) {
  const rows = table.rows.slice(0, 50);
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Résultat de la requête">
      <table>
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={`${c}-${i}`} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v === null ? <span className="muted">NULL</span> : String(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table.rows.length > rows.length ? <p className="small muted">… {table.rows.length - rows.length} lignes de plus.</p> : null}
    </div>
  );
}

function OutcomeView({ outcome }: { outcome: Outcome }) {
  if (outcome.kind === 'status') {
    return (
      <p className="status">
        <span className="spinner" aria-hidden="true" /> {outcome.text}
      </p>
    );
  }
  if (outcome.kind === 'fatal') {
    return (
      <div className="notice notice-warn">
        <p>{outcome.text}</p>
      </div>
    );
  }
  if (outcome.kind === 'sql') {
    return (
      <>
        <p className="run-verdict">
          <Verdict ok={outcome.ok}>{outcome.ok ? 'Exercice réussi : le résultat est celui attendu' : 'Exercice échoué'}</Verdict>
        </p>
        {outcome.error ? <pre className="run-error">{outcome.error}</pre> : null}
        {outcome.reason ? <p>{outcome.reason}</p> : null}
        {outcome.table ? <ResultTable table={outcome.table} /> : null}
      </>
    );
  }
  const r = outcome.outcome;
  if (r.status === 'timeout') {
    return (
      <p className="run-verdict">
        <Verdict ok={false}>Temps dépassé : le code tourne trop longtemps (boucle infinie ?). Python a été redémarré.</Verdict>
      </p>
    );
  }
  if (r.status !== 'ok') return null;
  const res = r.result;
  const nOk = res.results.filter((t) => t.ok).length;
  return (
    <>
      <p className="run-verdict">
        {res.error ? (
          <Verdict ok={false}>Exercice échoué : erreur à l’exécution ({res.errorType})</Verdict>
        ) : (
          <Verdict ok={res.passed}>
            {res.passed ? 'Exercice réussi' : 'Exercice échoué'} : {nOk}/{res.results.length} tests passés
          </Verdict>
        )}
      </p>
      {res.error ? <pre className="run-error">{res.error}</pre> : null}
      {res.results.length ? (
        <ul className="test-list">
          {res.results.map((t) => (
            <li key={t.name}>
              <Verdict ok={t.ok}>{t.name}</Verdict>
              {t.message ? <span className="test-msg"> : {t.message}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {res.stdout ? (
        <details className="stdout" open>
          <summary>Sortie de print()</summary>
          <pre>{res.stdout}</pre>
        </details>
      ) : null}
    </>
  );
}
