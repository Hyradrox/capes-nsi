// @ts-check
/**
 * Graphiques SVG légers (sans bibliothèque), lisibles sur petit écran.
 * Chaque graphique est accompagné d'un tableau de données dépliable (accessibilité).
 */
import { h } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';

/** @param {string} tag @param {Record<string, string | number>} attrs @param {...(SVGElement|string)} children */
function s(tag, attrs, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const c of children) el.append(c);
  return el;
}

/** @param {string} day AAAA-MM-JJ */
const shortDay = (day) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/**
 * Courbe (valeurs en %) sur une série de jours.
 * @param {{title: string, points: {day: string, value: number}[], unit?: string, max?: number}} opts
 */
export function lineChart({ title, points, unit = ' %', max = 100 }) {
  const W = 360;
  const H = 180;
  const pad = { l: 34, r: 10, t: 12, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = points.length;
  /** @param {number} i */
  const x = (i) => pad.l + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  /** @param {number} v */
  const y = (v) => pad.t + ih - (Math.min(Math.max(v, 0), max) / max) * ih;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': title });
  for (const v of [0, max / 2, max]) {
    svg.append(
      s('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), class: 'chart-grid' }),
      s('text', { x: pad.l - 6, y: y(v) + 4, class: 'chart-axis', 'text-anchor': 'end' }, `${Math.round(v)}`),
    );
  }
  const step = Math.max(1, Math.ceil(n / 6));
  points.forEach((p, i) => {
    if (i % step === 0 || i === n - 1) svg.append(s('text', { x: x(i), y: H - 8, class: 'chart-axis', 'text-anchor': 'middle' }, shortDay(p.day)));
  });
  if (n > 0) {
    const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    svg.append(
      s('path', { d: `${d} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`, class: 'chart-area' }),
      s('path', { d, class: 'chart-line' }),
      s('circle', { cx: x(n - 1), cy: y(points[n - 1].value), r: 3.5, class: 'chart-dot' }),
    );
  }
  return h('figure', { class: 'chart' }, svg, dataTable(title, points.map((p) => [shortDay(p.day), `${p.value}${unit}`])));
}

/**
 * Histogramme simple (nombre par jour).
 * @param {{title: string, points: {day: string, value: number, secondary?: number}[], legend?: [string, string]}} opts
 */
export function barChart({ title, points, legend = ['Réponses', 'Justes'] }) {
  const W = 360;
  const H = 160;
  const pad = { l: 28, r: 8, t: 10, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const n = points.length;
  const max = Math.max(1, ...points.map((p) => p.value));
  const bw = n ? (iw / n) * 0.7 : 0;
  /** @param {number} i */
  const x = (i) => pad.l + (i + 0.15) * (iw / Math.max(n, 1));
  /** @param {number} v */
  const y = (v) => pad.t + ih - (v / max) * ih;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': title });
  svg.append(
    s('line', { x1: pad.l, x2: W - pad.r, y1: y(0), y2: y(0), class: 'chart-grid' }),
    s('text', { x: pad.l - 5, y: y(max) + 4, class: 'chart-axis', 'text-anchor': 'end' }, String(max)),
    s('text', { x: pad.l - 5, y: y(0) + 4, class: 'chart-axis', 'text-anchor': 'end' }, '0'),
  );
  const step = Math.max(1, Math.ceil(n / 6));
  points.forEach((p, i) => {
    if (p.value > 0) svg.append(s('rect', { x: x(i), y: y(p.value), width: bw, height: y(0) - y(p.value), class: 'chart-bar', rx: 2 }));
    if (p.secondary) svg.append(s('rect', { x: x(i), y: y(p.secondary), width: bw, height: y(0) - y(p.secondary), class: 'chart-bar-2', rx: 2 }));
    if (i % step === 0 || i === n - 1) svg.append(s('text', { x: x(i) + bw / 2, y: H - 8, class: 'chart-axis', 'text-anchor': 'middle' }, shortDay(p.day)));
  });
  const legendEl = h(
    'p',
    { class: 'chart-legend' },
    h('span', { class: 'legend-swatch legend-1', 'aria-hidden': 'true' }),
    legend[0],
    ' ',
    h('span', { class: 'legend-swatch legend-2', 'aria-hidden': 'true' }),
    legend[1],
  );
  return h(
    'figure',
    { class: 'chart' },
    svg,
    legendEl,
    dataTable(title, points.map((p) => [shortDay(p.day), `${p.value} (${p.secondary ?? 0} justes)`])),
  );
}

/** @param {string} title @param {string[][]} rows */
function dataTable(title, rows) {
  return h(
    'details',
    { class: 'chart-data' },
    h('summary', {}, 'Voir les données'),
    h(
      'div',
      { class: 'table-wrap' },
      h(
        'table',
        {},
        h('caption', { class: 'sr-only' }, title),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Jour'), h('th', { scope: 'col' }, 'Valeur'))),
        h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c))))),
      ),
    ),
  );
}
