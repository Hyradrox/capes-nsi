/** Graphiques SVG légers, lisibles sur petit écran, avec tableau de données dépliable (accessibilité). */

const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function DataTable({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <details className="chart-data">
      <summary>Voir les données</summary>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col">Jour</th>
              <th scope="col">Valeur</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([a, b]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function LineChart({ title, points, max = 100, unit = ' %' }: { title: string; points: { day: string; value: number }[]; max?: number; unit?: string }) {
  const W = 360;
  const H = 180;
  const pad = { l: 34, r: 10, t: 12, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = points.length;
  const x = (i: number) => pad.l + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v: number) => pad.t + ih - (Math.min(Math.max(v, 0), max) / max) * ih;
  const step = Math.max(1, Math.ceil(n / 6));
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={title}>
        {[0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={pad.l - 6} y={y(v) + 4} className="chart-axis" textAnchor="end">
              {Math.round(v)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % step === 0 || i === n - 1 ? (
            <text key={p.day} x={x(i)} y={H - 8} className="chart-axis" textAnchor="middle">
              {shortDay(p.day)}
            </text>
          ) : null,
        )}
        {n > 0 ? (
          <>
            <path d={`${d} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`} className="chart-area" />
            <path d={d} className="chart-line" />
            <circle cx={x(n - 1)} cy={y(points[n - 1].value)} r={3.5} className="chart-dot" />
          </>
        ) : null}
      </svg>
      <DataTable title={title} rows={points.map((p) => [shortDay(p.day), `${p.value}${unit}`])} />
    </figure>
  );
}

export function BarChart({ title, points }: { title: string; points: { day: string; value: number; secondary?: number }[] }) {
  const W = 360;
  const H = 160;
  const pad = { l: 28, r: 8, t: 10, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = points.length;
  const max = Math.max(1, ...points.map((p) => p.value));
  const bw = n ? (iw / n) * 0.7 : 0;
  const x = (i: number) => pad.l + (i + 0.15) * (iw / Math.max(n, 1));
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const step = Math.max(1, Math.ceil(n / 6));
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={title}>
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} className="chart-grid" />
        <text x={pad.l - 5} y={y(max) + 4} className="chart-axis" textAnchor="end">
          {max}
        </text>
        <text x={pad.l - 5} y={y(0) + 4} className="chart-axis" textAnchor="end">
          0
        </text>
        {points.map((p, i) => (
          <g key={p.day}>
            {p.value > 0 ? <rect x={x(i)} y={y(p.value)} width={bw} height={y(0) - y(p.value)} className="chart-bar" rx={2} /> : null}
            {p.secondary ? <rect x={x(i)} y={y(p.secondary)} width={bw} height={y(0) - y(p.secondary)} className="chart-bar-2" rx={2} /> : null}
            {i % step === 0 || i === n - 1 ? (
              <text x={x(i) + bw / 2} y={H - 8} className="chart-axis" textAnchor="middle">
                {shortDay(p.day)}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <p className="chart-legend">
        <span className="legend-swatch legend-1" aria-hidden="true" />
        Réponses
        <span className="legend-swatch legend-2" aria-hidden="true" />
        Justes
      </p>
      <DataTable title={title} rows={points.map((p) => [shortDay(p.day), `${p.value} (${p.secondary ?? 0} justes)`])} />
    </figure>
  );
}
