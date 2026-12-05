/** Résumé du planning sur l'accueil : minimum par jour, choix de l'utilisateur, temps fait aujourd'hui. */
import { Link } from 'react-router';
import { DEFAULT_ECRITS_DATE } from '../../config';
import { useContent } from '../../content/content';
import { useMeta } from '../../hooks';
import { DEFAULT_PLAN, estimateWorkload, forecast, formatMinutes, minutesOn, readPlanSettings } from '../../stats/plan';
import { dayKey } from '../../stats/stats';
import type { Progress } from '../../types';
import { ProgressBar, Verdict } from './basics';

export function PlanSummary({ progress, now }: { progress: Progress; now: number }) {
  const content = useContent();
  const ecritsDate = useMeta('ecritsDate', DEFAULT_ECRITS_DATE);
  const dailyMinutes = useMeta<unknown>('dailyMinutes', DEFAULT_PLAN.dailyMinutes);
  const daysPerWeek = useMeta<unknown>('daysPerWeek', DEFAULT_PLAN.daysPerWeek);
  const bufferDays = useMeta<unknown>('bufferDays', DEFAULT_PLAN.bufferDays);
  if (ecritsDate === undefined || dailyMinutes === undefined || daysPerWeek === undefined || bufferDays === undefined) return null;

  const s = readPlanSettings({ dailyMinutes, daysPerWeek, bufferDays });
  const w = estimateWorkload(content, progress);
  const f = forecast(w.remainingMinutes, String(ecritsDate), s, now);
  const spent = minutesOn(progress, dayKey(now));

  return (
    <section className="card stack" aria-labelledby="plan-home-title">
      <h2 id="plan-home-title" className="card-title">
        Mon planning
      </h2>
      {w.remainingMinutes === 0 ? (
        <p>
          <Verdict ok>Programme de l’application terminé.</Verdict>
        </p>
      ) : f.requiredDaily === null ? (
        <p>
          <Verdict ok={false}>Plus de jour de révision avant l’objectif.</Verdict> Ajustez la marge dans le planning.
        </p>
      ) : (
        <p>
          <Verdict ok={f.ok}>{f.ok ? 'Dans les temps.' : 'Pas assez de temps prévu.'}</Verdict> Il faut au moins <strong>{formatMinutes(f.requiredDaily)}</strong> par jour ({s.daysPerWeek} jours sur 7) ; vous avez choisi{' '}
          <strong>{formatMinutes(s.dailyMinutes)}</strong>.
        </p>
      )}
      <ProgressBar pct={(spent / s.dailyMinutes) * 100} label={`Aujourd’hui : ${formatMinutes(spent)} sur ${formatMinutes(s.dailyMinutes)}`} />
      <div className="button-row">
        <Link className="btn btn-secondary btn-sm" to="/planning">
          Programme du jour et temps par jour
        </Link>
      </div>
    </section>
  );
}
