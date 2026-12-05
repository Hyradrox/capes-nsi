import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SANDBOX_KEY } from '../config';
import { useContent } from '../content/content';
import { runPython, type RunOutcome } from '../python/runner';
import { extractSchema, type QueryOutcome } from '../sql/engine';
import { runSql } from '../sql/runner';
import { PageHeader, Verdict } from '../ui/components/basics';
import { CodeEditor } from '../ui/components/CodeEditor';
import { Markdown } from '../ui/components/Markdown';
import { readPref, writePref } from '../ui/preferences';

const SANDBOX_SQL_KEY = 'capes-nsi:sandbox-sql';

const DEFAULT_PYTHON = `# Écrivez du Python ici, puis cliquez sur « Exécuter ».
# Tout s'exécute dans votre navigateur : rien à installer.

def carre(x):
    return x * x

for i in range(5):
    print(i, carre(i))
`;

const DEFAULT_SQL = `-- Base « médiathèque » : Auteur, Livre, Adherent, Emprunt
SELECT titre, annee
FROM Livre
ORDER BY annee;`;

/** Code envoyé par le bouton « Essayer dans Python » d'une leçon : il devient le contenu du bac à sable. */
function takeLessonCode(): string | null {
  try {
    const code = sessionStorage.getItem(SANDBOX_KEY);
    if (code === null) return null;
    sessionStorage.removeItem(SANDBOX_KEY);
    writePref(SANDBOX_KEY, code);
    return code;
  } catch {
    return null;
  }
}

export default function Sandbox() {
  const [params] = useSearchParams();
  const tab = params.get('onglet') === 'sql' ? 'sql' : 'python';
  return (
    <>
      <PageHeader title="Bac à sable" subtitle="Pour essayer les exemples des leçons et s’entraîner librement. Python et SQL s’exécutent dans votre navigateur, rien à installer." />
      <nav className="tabs" aria-label="Langage">
        <Link to="/bac-a-sable" replace aria-current={tab === 'python' ? 'page' : undefined} className={`tab${tab === 'python' ? ' tab-on' : ''}`}>
          Python
        </Link>
        <Link to="/bac-a-sable?onglet=sql" replace aria-current={tab === 'sql' ? 'page' : undefined} className={`tab${tab === 'sql' ? ' tab-on' : ''}`}>
          SQL
        </Link>
      </nav>
      {tab === 'python' ? <PythonSandbox /> : <SqlSandbox />}
    </>
  );
}

function PythonSandbox() {
  const [code, setCode] = useState(() => takeLessonCode() ?? readPref(SANDBOX_KEY) ?? DEFAULT_PYTHON);
  const [status, setStatus] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const onChange = (v: string) => {
    setCode(v);
    writePref(SANDBOX_KEY, v);
  };
  const run = async () => {
    setOutcome(null);
    setStatus('Chargement de Python… (environ 12 Mo la première fois, ensuite disponible hors ligne)');
    const r = await runPython(code, [], { onStatus: (s) => s === 'running' && setStatus('Exécution…') });
    setStatus(null);
    setOutcome(r);
  };
  return (
    <section aria-label="Python">
      <div className="notice">
        <p>
          <strong>Conseil :</strong> ajoutez des <code>print(...)</code> pour voir ce que fait votre code, ou des <code>assert</code> pour le tester. Pour suivre l’exécution ligne par ligne, collez le code dans{' '}
          <a href="https://pythontutor.com/python-compiler.html" target="_blank" rel="noopener noreferrer">
            Python Tutor<span className="sr-only"> (nouvel onglet)</span>
          </a>
          .
        </p>
      </div>
      <CodeEditor value={code} onChange={onChange} language="python" label="Code Python du bac à sable" />
      <div className="actionbar">
        <button type="button" className="btn btn-primary" onClick={run} disabled={status !== null}>
          Exécuter
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => onChange(DEFAULT_PYTHON)}>
          Exemple de départ
        </button>
      </div>
      <div className="run-output" aria-live="polite">
        {status ? (
          <p className="status">
            <span className="spinner" aria-hidden="true" /> {status}
          </p>
        ) : null}
        {outcome?.status === 'timeout' ? <Verdict ok={false}>Temps dépassé : le code tourne trop longtemps (boucle infinie ?).</Verdict> : null}
        {outcome?.status === 'fatal' ? <p className="notice notice-warn">{outcome.message}</p> : null}
        {outcome?.status === 'ok' ? (
          <>
            {outcome.result.error ? (
              <>
                <p className="run-verdict">
                  <Verdict ok={false}>Erreur ({outcome.result.errorType})</Verdict>
                </p>
                <pre className="run-error">{outcome.result.error}</pre>
              </>
            ) : (
              <p className="run-verdict">
                <Verdict ok>Exécution terminée</Verdict>
              </p>
            )}
            <div className="stdout">
              <p className="small-title">Sortie</p>
              <pre>{outcome.result.stdout || '(rien n’a été affiché : utilisez print)'}</pre>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

function SqlSandbox() {
  const content = useContent();
  const names = Object.keys(content.sqlDatabases);
  const [db, setDb] = useState(names[0] ?? '');
  const [query, setQuery] = useState(() => readPref(SANDBOX_SQL_KEY) ?? DEFAULT_SQL);
  const [running, setRunning] = useState(false);
  const [outcome, setOutcome] = useState<QueryOutcome | { ok: false; error: string } | null>(null);
  const schema = content.sqlDatabases[db] ?? '';
  const schemaText = useMemo(() => extractSchema(schema), [schema]);
  const onChange = (v: string) => {
    setQuery(v);
    writePref(SANDBOX_SQL_KEY, v);
  };
  const run = async () => {
    setRunning(true);
    const r = await runSql(schema, [query]);
    setRunning(false);
    setOutcome(r.status === 'ok' ? r.results[0] : { ok: false, error: r.status === 'timeout' ? 'Temps dépassé.' : r.message });
  };
  return (
    <section aria-label="SQL">
      <div className="field-row">
        <div className="field">
          <label htmlFor="sandbox-db">Base de données</label>
          <select id="sandbox-db" value={db} onChange={(e) => setDb(e.target.value)}>
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>
      <details className="card">
        <summary>Schéma de la base</summary>
        <Markdown text={`\`\`\`sql\n${schemaText}\n\`\`\``} />
      </details>
      <CodeEditor value={query} onChange={onChange} language="sql" label="Requête SQL du bac à sable" />
      <div className="actionbar">
        <button type="button" className="btn btn-primary" onClick={run} disabled={running}>
          Exécuter
        </button>
      </div>
      <div className="run-output" aria-live="polite">
        {outcome && !outcome.ok ? <pre className="run-error">{outcome.error}</pre> : null}
        {outcome && outcome.ok ? (
          outcome.table ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Résultat de la requête">
              <table>
                <thead>
                  <tr>
                    {outcome.table.columns.map((c, i) => (
                      <th key={`${c}-${i}`} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {outcome.table.rows.slice(0, 100).map((r, i) => (
                    <tr key={i}>
                      {r.map((v, j) => (
                        <td key={j}>{v === null ? <span className="muted">NULL</span> : String(v)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              <Verdict ok>Requête exécutée (aucun tableau de résultats).</Verdict>
            </p>
          )
        ) : null}
        <p className="small muted">Chaque exécution repart d’une base neuve : vos INSERT ou DELETE ne sont pas conservés.</p>
      </div>
    </section>
  );
}
