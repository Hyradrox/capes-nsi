/**
 * Planning : temps à accorder chaque jour pour finir le programme avant les écrits.
 * Le temps par jour, les jours par semaine et la marge se changent à tout moment ;
 * tout se recalcule avec ce qui reste réellement à faire.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { DEFAULT_ECRITS_DATE } from '../config';
import { useContent } from '../content/content';
import { setMeta } from '../db/write';
import { useMeta, useNow, useProgress } from '../hooks';
import {
  averageDaily,
  DEFAULT_PLAN,
  ESTIMATE,
  estimateWorkload,
  forecast,
  formatMinutes,
  minutesOn,
  PLAN_LIMITS,
  readPlanSettings,
  todayPlan,
  type PlanSettings,
  type TaskKind,
} from '../stats/plan';
import { dayKey, dueReviews } from '../stats/stats';
import { Loading, PageHeader, ProgressBar, Verdict } from '../ui/components/basics';
import { formatLongDate, plural } from '../ui/format';

const PRESETS = [15, 30, 45, 60, 90, 120, 180];
const DAYS_LABELS: Record<number, string> = {
  7: '7 jours sur 7',
  6: '6 jours (1 jour de repos)',
  5: '5 jours (2 jours de repos)',
  4: '4 jours',
  3: '3 jours',
  2: '2 jours',
  1: '1 jour',
};
const BUFFERS = [0, 3, 7, 14, 21, 30];
const KIND_LABELS: Record<TaskKind, string> = { lesson: 'Leçon', qcm: 'QCM', exercise: 'Exercice', exam: 'Examen blanc' };

const longDate = (ms: number) => formatLongDate(dayKey(ms));
const roundUp5 = (n: number) => Math.max(PLAN_LIMITS.minDaily, Math.ceil(n / 5) * 5);

function DailyInput({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  const [unit, setUnit] = useState<'min' | 'h'>(value >= 60 && value % 15 === 0 ? 'h' : 'min');
  const show = (v: number, u: 'min' | 'h') => String(u === 'h' ? Math.round((v / 60) * 100) / 100 : v).replace('.', ',');
  const [draft, setDraft] = useState(() => show(value, unit));
  const [error, setError] = useState<string | null>(null);
  // Valeur changée ailleurs (bouton rapide, minimum, autre appareil) : le champ suit.
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(show(value, unit));
    setError(null);
  }

  const commit = () => {
    const n = Number(draft.replace(',', '.'));
    const minutes = Math.round(unit === 'h' ? n * 60 : n);
    if (!draft.trim() || !Number.isFinite(n) || minutes < PLAN_LIMITS.minDaily || minutes > PLAN_LIMITS.maxDaily) {
      setError(`Indiquez entre ${PLAN_LIMITS.minDaily} min et ${PLAN_LIMITS.maxDaily / 60} h par jour.`);
      return;
    }
    setError(null);
    if (minutes !== value) onChange(minutes);
  };

  return (
    <form
      className="field"
      onSubmit={(e) => {
        e.preventDefault();
        commit();
      }}
    >
      <label htmlFor="plan-daily">Ou précisément</label>
      <div className="field-inline plan-daily">
        <input
          id="plan-daily"
          type="text"
          inputMode="decimal"
          value={draft}
          aria-describedby={error ? 'plan-daily-error' : 'plan-daily-help'}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
        />
        <select
          aria-label="Unité"
          value={unit}
          onChange={(e) => {
            const u = e.target.value as 'min' | 'h';
            setUnit(u);
            setError(null);
            setDraft(show(value, u));
          }}
        >
          <option value="min">minutes par jour</option>
          <option value="h">heures par jour</option>
        </select>
        <button type="submit" className="btn btn-secondary btn-sm">
          Valider
        </button>
      </div>
      {error ? (
        <p id="plan-daily-error" className="small notice notice-ko" role="alert">
          {error}
        </p>
      ) : (
        <p id="plan-daily-help" className="small muted">
          Par exemple 50 (minutes) ou 1,5 (heures).
        </p>
      )}
    </form>
  );
}

export default function Planning() {
  const content = useContent();
  const progress = useProgress();
  const now = useNow();
  const ecritsDate = useMeta('ecritsDate', DEFAULT_ECRITS_DATE);
  const dailyMinutes = useMeta<unknown>('dailyMinutes', DEFAULT_PLAN.dailyMinutes);
  const daysPerWeek = useMeta<unknown>('daysPerWeek', DEFAULT_PLAN.daysPerWeek);
  const bufferDays = useMeta<unknown>('bufferDays', DEFAULT_PLAN.bufferDays);
  if (!progress || ecritsDate === undefined || dailyMinutes === undefined || daysPerWeek === undefined || bufferDays === undefined) {
    return (
      <>
        <PageHeader title="Planning" />
        <Loading />
      </>
    );
  }

  const s = readPlanSettings({ dailyMinutes, daysPerWeek, bufferDays });
  const save = (key: keyof PlanSettings, value: number) => void setMeta(key, value);
  const w = estimateWorkload(content, progress);
  const f = forecast(w.remainingMinutes, String(ecritsDate), s, now);
  const spentToday = minutesOn(progress, dayKey(now));
  const due = dueReviews(progress.reviews, now).length;
  const today = todayPlan(w.tasks, due, s.dailyMinutes, spentToday);
  // Objectif du jour déjà atteint : on montre quand même la suite.
  const shown = today.items.length ? today.items : todayPlan(w.tasks, due, s.dailyMinutes, 0).items.slice(0, 2);
  const average = averageDaily(progress, 7, now);
  const minimum = f.requiredDaily === null ? null : roundUp5(f.requiredDaily);
  const rows: [TaskKind, string][] = [
    ['lesson', 'Leçons à étudier'],
    ['qcm', 'Questions de QCM à maîtriser'],
    ['exercise', 'Exercices Python et SQL à réussir'],
    ['exam', 'Examens blancs à faire'],
  ];

  return (
    <>
      <PageHeader title="Planning" subtitle="Combien de temps accorder chaque jour pour tout finir avant les écrits. Changez vos réglages quand vous voulez : tout se recalcule avec ce qui vous reste." />

      <section className="card stack" aria-labelledby="verdict-title">
        <h2 id="verdict-title" className="card-title">
          Où vous en êtes
        </h2>
        {f.daysToExam === null ? (
          <p className="notice notice-warn">
            Date des écrits invalide : <Link to="/reglages">corrigez-la dans les réglages</Link>.
          </p>
        ) : (
          <p>
            Écrits dans <strong>{plural(Math.max(0, f.daysToExam), 'jour', 'jours')}</strong> ({formatLongDate(String(ecritsDate))}, <Link to="/reglages">modifier</Link>).
            {f.targetMs !== null && s.bufferDays > 0 ? <> Objectif : tout finir le {longDate(f.targetMs)}, {plural(s.bufferDays, 'jour', 'jours')} avant.</> : null}
          </p>
        )}
        <div className="kpis kpis-compact">
          <div className="kpi">
            <span className="kpi-value">{f.requiredDaily === null ? '—' : formatMinutes(f.requiredDaily)}</span>
            <span className="kpi-label">minimum par jour de révision</span>
          </div>
          <div className="kpi">
            <span className="kpi-value">{formatMinutes(s.dailyMinutes)}</span>
            <span className="kpi-label">votre choix, {s.daysPerWeek} j/7</span>
          </div>
        </div>
        {w.remainingMinutes === 0 ? (
          <p>
            <Verdict ok>Tout le programme de l’application est fait.</Verdict> Continuez avec les questions à revoir, les annales officielles et de nouveaux examens blancs.
          </p>
        ) : f.requiredDaily === null ? (
          <p>
            <Verdict ok={false}>Plus de jour de révision avant la date visée.</Verdict> Réduisez la marge ou vérifiez la date des écrits.
          </p>
        ) : f.ok ? (
          <p>
            <Verdict ok>Dans les temps.</Verdict> À ce rythme, vous finissez le <strong>{longDate(f.finishMs)}</strong>
            {f.marginDays ? `, ${plural(f.marginDays, 'jour', 'jours')} avant l’objectif` : ', pile à l’objectif'}.
          </p>
        ) : (
          <p>
            <Verdict ok={false}>Pas assez.</Verdict> À ce rythme, vous finiriez le <strong>{longDate(f.finishMs)}</strong>, {plural(-(f.marginDays ?? 0), 'jour', 'jours')} après l’objectif. Il faut au moins{' '}
            <strong>{formatMinutes(f.requiredDaily)}</strong> par jour, ou plus de jours par semaine.
          </p>
        )}
        {f.ok && f.spareDaily >= 10 ? (
          <p className="small">
            Il vous reste environ <strong>{formatMinutes(f.spareDaily)} par jour</strong> en plus du nécessaire : utilisez-les pour les annales officielles, les manuels et les questions à revoir.
          </p>
        ) : null}
        {minimum !== null && minimum !== s.dailyMinutes && w.remainingMinutes > 0 ? (
          <div className="button-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => save('dailyMinutes', minimum)}>
              Choisir le minimum ({formatMinutes(minimum)} par jour)
            </button>
          </div>
        ) : null}
      </section>

      <section className="card stack" aria-labelledby="reglage-title">
        <h2 id="reglage-title" className="card-title">
          Mon temps de révision
        </h2>
        <fieldset className="segmented">
          <legend>Temps par jour de révision</legend>
          {PRESETS.map((m) => (
            <span key={m} className="segment">
              <input type="radio" name="plan-preset" id={`plan-${m}`} checked={s.dailyMinutes === m} onChange={() => save('dailyMinutes', m)} />
              <label htmlFor={`plan-${m}`}>{formatMinutes(m)}</label>
            </span>
          ))}
        </fieldset>
        <DailyInput value={s.dailyMinutes} onChange={(m) => save('dailyMinutes', m)} />
        <div className="field-row">
          <div className="field field-grow">
            <label htmlFor="plan-days">Jours de révision par semaine</label>
            <select id="plan-days" value={s.daysPerWeek} onChange={(e) => save('daysPerWeek', Number(e.target.value))}>
              {[7, 6, 5, 4, 3, 2, 1].map((d) => (
                <option key={d} value={d}>
                  {DAYS_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div className="field field-grow">
            <label htmlFor="plan-buffer">Finir le programme</label>
            <select id="plan-buffer" value={s.bufferDays} onChange={(e) => save('bufferDays', Number(e.target.value))}>
              {(BUFFERS.includes(s.bufferDays) ? BUFFERS : [...BUFFERS, s.bufferDays].sort((a, b) => a - b)).map((b) => (
                <option key={b} value={b}>
                  {b === 0 ? 'la veille des écrits' : `${b} jours avant les écrits`}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="small muted">Ces réglages sont enregistrés tout de suite et suivent votre compte sur tous vos appareils en mode connecté.</p>
      </section>

      <section className="card stack" aria-labelledby="today-title">
        <h2 id="today-title" className="card-title">
          Aujourd’hui
        </h2>
        <p className="small">
          Déjà travaillé aujourd’hui : <strong>{formatMinutes(spentToday)}</strong> sur {formatMinutes(s.dailyMinutes)}. Moyenne des 7 derniers jours : {formatMinutes(average)} par jour.
        </p>
        {w.remainingMinutes > 0 && today.available === 0 ? (
          <p>
            <Verdict ok>Objectif du jour atteint.</Verdict> Si vous continuez, la suite est ci-dessous.
          </p>
        ) : null}
        {shown.length ? (
          <ol className="plan-list">
            {shown.map(({ task, minutes, partial }) => (
              <li key={task.id}>
                <Link to={task.to} className="plan-item">
                  <span className="plan-kind">{task.id === 'revoir' ? 'À revoir' : KIND_LABELS[task.kind]}</span>
                  <span className="plan-title">{task.title}</span>
                  <span className="plan-min">{partial ? `${formatMinutes(minutes)} sur ${formatMinutes(task.minutes)}` : formatMinutes(minutes)}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
        {today.items.some((i) => i.task.kind === 'exam') ? (
          <p className="small muted">Un examen blanc se fait d’une traite : prévoyez un jour plus long, par exemple le week-end.</p>
        ) : null}
        <p className="small muted">Le temps compté est celui mesuré par l’application (réponses, leçons marquées comme lues, examens blancs).</p>
      </section>

      <section className="card stack" aria-labelledby="reste-title">
        <h2 id="reste-title" className="card-title">
          Ce qui reste
        </h2>
        <ProgressBar pct={w.donePct} label={`Avancement estimé : ${w.donePct} % (${formatMinutes(w.totalMinutes - w.remainingMinutes)} faites sur ${formatMinutes(w.totalMinutes)})`} />
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Travail restant estimé</caption>
            <thead>
              <tr>
                <th scope="col">À faire</th>
                <th scope="col">Nombre</th>
                <th scope="col">Temps estimé</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, label]) => (
                <tr key={k}>
                  <th scope="row">{label}</th>
                  <td>{w.remaining[k].count}</td>
                  <td>{formatMinutes(w.remaining[k].minutes)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Révisions espacées et relecture (+{Math.round(ESTIMATE.revisionShare * 100)} %)</th>
                <td>—</td>
                <td>{formatMinutes(w.revisionMinutes)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total restant</th>
                <td>—</td>
                <td>
                  <strong>{formatMinutes(w.remainingMinutes)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <details>
          <summary>Comment c’est calculé</summary>
          <ul className="small">
            <li>Leçon : {ESTIMATE.lessonFactor} fois son temps de lecture (lire, refaire les exemples, les animations et le Python).</li>
            <li>QCM : {ESTIMATE.qcmMin} min par question pas encore réussie à la dernière tentative.</li>
            <li>
              Exercice : {ESTIMATE.exerciseMin[1]}, {ESTIMATE.exerciseMin[2]} ou {ESTIMATE.exerciseMin[3]} min selon la difficulté, tant qu’il n’est pas réussi.
            </li>
            <li>Examen blanc : sa durée, plus {Math.round(ESTIMATE.examCorrectionFactor * 100)} % pour la correction, tant qu’il n’est pas terminé.</li>
            <li>Révisions espacées et relecture : {Math.round(ESTIMATE.revisionShare * 100)} % de plus.</li>
            <li>
              Minimum par jour = temps restant ÷ jours de révision d’ici l’objectif ({plural(f.studyDaysAvailable, 'jour', 'jours')} à {s.daysPerWeek} jours par semaine).
            </li>
          </ul>
          <p className="small">
            Ce sont des moyennes : si une leçon vous prend plus longtemps, augmentez votre temps par jour. Le programme de l’application ne couvre pas tout le concours : gardez du temps pour les annales officielles et les manuels.
          </p>
        </details>
      </section>
    </>
  );
}
