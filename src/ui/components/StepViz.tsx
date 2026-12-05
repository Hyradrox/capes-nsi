import { useEffect, useId, useMemo, useState } from 'react';
import { VIZ, neighbours, type ArrayFrame, type Frame, type GraphFrame, type PileFileFrame, type StackFrame } from '../../viz/steps';

const MARK_LABEL: Record<string, string> = {
  compare: 'comparé',
  active: 'actif',
  sorted: 'trié',
  found: 'trouvé',
  out: 'écarté',
  min: 'min',
  key: 'clé',
};

function ArrayView({ f }: { f: ArrayFrame }) {
  return (
    <div className="viz-array" role="img" aria-label={`Tableau : ${f.values.join(', ')}`}>
      {f.values.map((v, i) => {
        const mark = f.marks[i];
        const ptrs = f.pointers.filter((p) => p.index === i).map((p) => p.label);
        return (
          <div key={i} className={`viz-cell${mark ? ` viz-${mark}` : ''}`}>
            <span className="viz-ptr">{ptrs.join(' ')}</span>
            <span className="viz-box">{v}</span>
            <span className="viz-index">{i}</span>
            <span className="viz-tag">{mark && mark !== 'out' ? MARK_LABEL[mark] : ''}</span>
          </div>
        );
      })}
    </div>
  );
}

function StackView({ f }: { f: StackFrame }) {
  return (
    <div className="viz-stack" aria-label="Pile d'appels">
      <p className="viz-caption">Pile d’appels (le dessus est en haut)</p>
      {f.items.length ? (
        [...f.items].reverse().map((it, i) => (
          <div key={`${it}-${i}`} className={`viz-frame${i === 0 ? ' viz-top' : ''}`}>
            {it}
          </div>
        ))
      ) : (
        <div className="viz-frame viz-empty">(vide)</div>
      )}
    </div>
  );
}

function PileFileView({ f }: { f: PileFileFrame }) {
  return (
    <div className="viz-pilefile">
      <div>
        <p className="viz-caption">Pile (on ajoute et retire en haut)</p>
        <div className="viz-pile">
          {f.pile.length ? [...f.pile].reverse().map((v, i) => <div key={`${v}-${i}`} className={`viz-frame${i === 0 ? ' viz-top' : ''}`}>{v}</div>) : <div className="viz-frame viz-empty">(vide)</div>}
        </div>
      </div>
      <div>
        <p className="viz-caption">File (on ajoute à droite, on retire à gauche)</p>
        <div className="viz-file">
          {f.file.length ? f.file.map((v, i) => <div key={`${v}-${i}`} className={`viz-box-q${i === 0 ? ' viz-top' : ''}`}>{v}</div>) : <div className="viz-box-q viz-empty">(vide)</div>}
        </div>
      </div>
    </div>
  );
}

function GraphView({ f }: { f: GraphFrame }) {
  const pos = new Map(f.graph.nodes.map((n) => [n.id, n]));
  return (
    <div className="viz-graph">
      <svg viewBox="0 0 290 280" className="viz-graph-svg" role="img" aria-label={`Graphe. Visités : ${f.visited.join(', ') || 'aucun'}`}>
        {f.graph.edges.map(([a, b]) => {
          const p = pos.get(a);
          const q = pos.get(b);
          return p && q ? <line key={`${a}${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="viz-edge" /> : null;
        })}
        {f.graph.nodes.map((n) => {
          const state = f.current === n.id ? 'current' : f.visited.includes(n.id) ? 'visited' : f.container.includes(n.id) ? 'waiting' : 'new';
          return (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={17} className={`viz-node viz-node-${state}`} />
              <text x={n.x} y={n.y + 5} textAnchor="middle" className="viz-node-label">
                {n.id}
              </text>
              {f.dist && f.dist[n.id] !== undefined ? (
                <text x={n.x + 22} y={n.y - 14} className="viz-node-dist">
                  d={f.dist[n.id]}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="viz-graph-side">
        <p>
          <strong>{f.containerLabel} :</strong> {f.container.length ? f.container.join(' · ') : '(vide)'}
        </p>
        <p>
          <strong>Visités :</strong> {f.visited.length ? f.visited.join(', ') : '(aucun)'}
        </p>
        <p className="viz-legend">
          <span className="viz-dot viz-node-current" /> en cours <span className="viz-dot viz-node-visited" /> visité <span className="viz-dot viz-node-waiting" /> en attente
        </p>
        <p className="small muted">Voisins (ordre alphabétique) : {f.graph.nodes.map((n) => `${n.id}→${neighbours(f.graph, n.id).join('')}`).join('  ')}</p>
      </div>
    </div>
  );
}

function FrameView({ frame }: { frame: Frame }) {
  switch (frame.kind) {
    case 'array':
      return <ArrayView f={frame} />;
    case 'stack':
      return <StackView f={frame} />;
    case 'pilefile':
      return <PileFileView f={frame} />;
    case 'graph':
      return <GraphView f={frame} />;
  }
}

/** Animation pas à pas d'un algorithme (boutons, lecture automatique, code surligné). */
export function StepViz({ id }: { id: string }) {
  const uid = useId();
  const viz = useMemo(() => VIZ[id]?.(), [id]);
  const [variant, setVariant] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const frames = viz?.variants[variant]?.frames ?? [];
  const last = frames.length - 1;

  useEffect(() => {
    if (!playing) return undefined;
    const t = setTimeout(() => {
      if (step >= last) setPlaying(false);
      else setStep((s) => s + 1);
    }, 1600);
    return () => clearTimeout(t);
  }, [playing, step, last]);

  if (!viz) return <p className="notice notice-warn">Animation inconnue : {id}</p>;
  const frame = frames[Math.min(step, last)];
  const line = 'line' in frame ? frame.line : undefined;
  const vars = 'vars' in frame ? Object.entries(frame.vars) : [];

  return (
    <section className="viz card" aria-labelledby={`${uid}-t`}>
      <div className="viz-head">
        <h3 id={`${uid}-t`} className="viz-title">
          <span aria-hidden="true">▶ </span>Pas à pas : {viz.title}
        </h3>
        {viz.variants.length > 1 ? (
          <label className="viz-variant">
            <span className="sr-only">Exemple</span>
            <select
              value={variant}
              onChange={(e) => {
                setVariant(Number(e.target.value));
                setStep(0);
                setPlaying(false);
              }}
            >
              {viz.variants.map((v, i) => (
                <option key={v.label} value={i}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className={`viz-body${viz.code ? ' viz-with-code' : ''}`}>
        <div className="viz-stage">
          <FrameView frame={frame} />
          {vars.length ? (
            <p className="viz-vars">
              {vars.map(([k, v]) => (
                <span key={k} className="viz-var">
                  {k} = {String(v)}
                </span>
              ))}
            </p>
          ) : null}
        </div>
        {viz.code ? (
          <pre className="viz-code" aria-label="Code Python de l'algorithme">
            {viz.code.map((l, i) => (
              <span key={i} className={`viz-line${i === line ? ' viz-line-on' : ''}`}>
                {l || ' '}
                {'\n'}
              </span>
            ))}
          </pre>
        ) : null}
      </div>
      <p className="viz-text" aria-live="polite">
        {frame.text}
      </p>
      <div className="viz-controls">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setStep(0); setPlaying(false); }} disabled={step === 0}>
          ⏮ Début
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          ◀ Précédent
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep((s) => Math.min(last, s + 1))} disabled={step >= last}>
          Suivant ▶
        </button>
        <button type="button" className="btn btn-ghost btn-sm" aria-pressed={playing} onClick={() => (step >= last ? (setStep(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {playing ? '⏸ Pause' : '⏯ Lecture auto'}
        </button>
        <span className="viz-count small muted">
          Étape {Math.min(step, last) + 1} / {frames.length}
        </span>
      </div>
    </section>
  );
}
