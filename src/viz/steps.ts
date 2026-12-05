/**
 * Animations « pas à pas » des leçons : chaque algorithme produit une suite d'étapes (fonctions pures,
 * testées dans tests/viz.test.ts). Le composant StepViz les affiche une par une.
 */

export type Mark = 'compare' | 'active' | 'sorted' | 'found' | 'out' | 'min' | 'key';

export interface ArrayFrame {
  kind: 'array';
  values: (number | string)[];
  marks: Record<number, Mark>;
  pointers: { label: string; index: number }[];
  vars: Record<string, string | number>;
  text: string;
  line?: number;
}

export interface StackFrame {
  kind: 'stack';
  /** Du bas vers le haut de la pile. */
  items: string[];
  vars: Record<string, string | number>;
  text: string;
  line?: number;
}

export interface PileFileFrame {
  kind: 'pilefile';
  pile: string[];
  file: string[];
  text: string;
}

export interface GraphDef {
  nodes: { id: string; x: number; y: number }[];
  edges: [string, string][];
}

export interface GraphFrame {
  kind: 'graph';
  graph: GraphDef;
  visited: string[];
  current: string | null;
  container: string[];
  containerLabel: 'File' | 'Pile';
  dist?: Record<string, number>;
  text: string;
}

export type Frame = ArrayFrame | StackFrame | PileFileFrame | GraphFrame;

export interface Viz {
  id: string;
  title: string;
  code?: string[];
  variants: { label: string; frames: Frame[] }[];
}

/* ------------------------------ Dichotomie ------------------------------ */

export const DICHOTOMIE_CODE = [
  'def dichotomie(t, x):',
  '    g, d = 0, len(t) - 1',
  '    while g <= d:',
  '        m = (g + d) // 2',
  '        if t[m] == x:',
  '            return m',
  '        elif t[m] < x:',
  '            g = m + 1',
  '        else:',
  '            d = m - 1',
  '    return -1',
];

export function dichotomieFrames(t: number[], x: number): ArrayFrame[] {
  const frames: ArrayFrame[] = [];
  const marksFor = (g: number, d: number, extra: Record<number, Mark> = {}) => {
    const marks: Record<number, Mark> = {};
    t.forEach((_, i) => {
      if (i < g || i > d) marks[i] = 'out';
    });
    return { ...marks, ...extra };
  };
  let g = 0;
  let d = t.length - 1;
  let tours = 0;
  frames.push({
    kind: 'array',
    values: t,
    marks: marksFor(g, d),
    pointers: [
      { label: 'g', index: g },
      { label: 'd', index: d },
    ],
    vars: { x, g, d },
    text: `On cherche ${x}. Le tableau est trié. Au départ, la zone de recherche est tout le tableau : de g = ${g} à d = ${d} (${d - g + 1} cases).`,
    line: 1,
  });
  while (g <= d) {
    tours += 1;
    const m = Math.floor((g + d) / 2);
    frames.push({
      kind: 'array',
      values: t,
      marks: marksFor(g, d, { [m]: 'compare' }),
      pointers: [
        { label: 'g', index: g },
        { label: 'm', index: m },
        { label: 'd', index: d },
      ],
      vars: { x, g, d, m, tour: tours },
      text: `Tour ${tours} : on regarde le milieu, m = (${g} + ${d}) // 2 = ${m}. La case vaut ${t[m]}.`,
      line: 3,
    });
    if (t[m] === x) {
      frames.push({
        kind: 'array',
        values: t,
        marks: marksFor(g, d, { [m]: 'found' }),
        pointers: [{ label: 'm', index: m }],
        vars: { x, m, tours },
        text: `${t[m]} = ${x} : trouvé à l'indice ${m}, en ${tours} tour${tours > 1 ? 's' : ''}. Une recherche case par case en aurait demandé ${m + 1}.`,
        line: 5,
      });
      return frames;
    }
    if (t[m] < x) {
      const ng = m + 1;
      frames.push({
        kind: 'array',
        values: t,
        marks: marksFor(ng, d),
        pointers: [
          { label: 'g', index: ng },
          { label: 'd', index: d },
        ],
        vars: { x, g: ng, d },
        text: `${t[m]} < ${x} : comme le tableau est trié, ${x} ne peut être qu'à droite. On jette la moitié gauche : g = ${ng}.`,
        line: 7,
      });
      g = ng;
    } else {
      const nd = m - 1;
      frames.push({
        kind: 'array',
        values: t,
        marks: marksFor(g, nd),
        pointers: [
          { label: 'g', index: g },
          { label: 'd', index: Math.max(nd, 0) },
        ],
        vars: { x, g, d: nd },
        text: `${t[m]} > ${x} : ${x} ne peut être qu'à gauche. On jette la moitié droite : d = ${nd}.`,
        line: 9,
      });
      d = nd;
    }
  }
  frames.push({
    kind: 'array',
    values: t,
    marks: marksFor(1, 0),
    pointers: [],
    vars: { x, g, d },
    text: `g = ${g} > d = ${d} : la zone est vide, ${x} n'est pas dans le tableau. On renvoie -1 après ${tours} tours.`,
    line: 10,
  });
  return frames;
}

/* --------------------------- Tri par insertion --------------------------- */

export const INSERTION_CODE = [
  'def tri_insertion(t):',
  '    for i in range(1, len(t)):',
  '        cle = t[i]',
  '        j = i - 1',
  '        while j >= 0 and t[j] > cle:',
  '            t[j + 1] = t[j]',
  '            j -= 1',
  '        t[j + 1] = cle',
];

export function insertionFrames(input: number[]): ArrayFrame[] {
  const t = [...input];
  const frames: ArrayFrame[] = [];
  const sortedUpTo = (k: number, extra: Record<number, Mark> = {}) => {
    const marks: Record<number, Mark> = {};
    for (let i = 0; i <= k; i += 1) marks[i] = 'sorted';
    return { ...marks, ...extra };
  };
  frames.push({
    kind: 'array',
    values: [...t],
    marks: sortedUpTo(0),
    pointers: [],
    vars: {},
    text: 'Idée : comme pour trier des cartes en main. La partie gauche (en vert) est toujours triée ; au début, elle ne contient que la première case.',
    line: 0,
  });
  for (let i = 1; i < t.length; i += 1) {
    const cle = t[i];
    let j = i - 1;
    frames.push({
      kind: 'array',
      values: [...t],
      marks: sortedUpTo(i - 1, { [i]: 'key' }),
      pointers: [{ label: 'i', index: i }],
      vars: { i, cle },
      text: `On prend la carte suivante : cle = t[${i}] = ${cle}. Il faut l'insérer à sa place dans la partie triée t[0..${i - 1}].`,
      line: 2,
    });
    while (j >= 0 && t[j] > cle) {
      frames.push({
        kind: 'array',
        values: [...t],
        marks: sortedUpTo(i, { [j]: 'compare' }),
        pointers: [{ label: 'j', index: j }],
        vars: { i, j, cle },
        text: `t[${j}] = ${t[j]} > ${cle} : on décale ${t[j]} d'une case vers la droite pour faire de la place.`,
        line: 5,
      });
      t[j + 1] = t[j];
      j -= 1;
    }
    t[j + 1] = cle;
    frames.push({
      kind: 'array',
      values: [...t],
      marks: sortedUpTo(i, { [j + 1]: 'found' }),
      pointers: [{ label: 'place', index: j + 1 }],
      vars: { i, cle },
      text:
        j >= 0
          ? `t[${j}] = ${t[j]} ≤ ${cle} : on s'arrête et on pose ${cle} à l'indice ${j + 1}. La partie t[0..${i}] est triée.`
          : `On est arrivé au début du tableau : on pose ${cle} à l'indice 0. La partie t[0..${i}] est triée.`,
      line: 7,
    });
  }
  frames.push({
    kind: 'array',
    values: [...t],
    marks: sortedUpTo(t.length - 1),
    pointers: [],
    vars: {},
    text: 'Toutes les cartes ont été insérées : le tableau est trié. Dans le pire cas (tableau à l’envers), il faut environ n²/2 décalages.',
  });
  return frames;
}

/* --------------------------- Tri par sélection --------------------------- */

export const SELECTION_CODE = [
  'def tri_selection(t):',
  '    n = len(t)',
  '    for i in range(n - 1):',
  '        i_min = i',
  '        for j in range(i + 1, n):',
  '            if t[j] < t[i_min]:',
  '                i_min = j',
  '        t[i], t[i_min] = t[i_min], t[i]',
];

export function selectionFrames(input: number[]): ArrayFrame[] {
  const t = [...input];
  const n = t.length;
  const frames: ArrayFrame[] = [];
  const sortedBefore = (k: number, extra: Record<number, Mark> = {}) => {
    const marks: Record<number, Mark> = {};
    for (let i = 0; i < k; i += 1) marks[i] = 'sorted';
    return { ...marks, ...extra };
  };
  frames.push({
    kind: 'array',
    values: [...t],
    marks: {},
    pointers: [],
    vars: {},
    text: 'Idée : à chaque tour, on cherche le plus petit élément de la partie non triée et on le met au début de cette partie.',
    line: 0,
  });
  for (let i = 0; i < n - 1; i += 1) {
    let iMin = i;
    frames.push({
      kind: 'array',
      values: [...t],
      marks: sortedBefore(i, { [i]: 'min' }),
      pointers: [{ label: 'i', index: i }],
      vars: { i, i_min: iMin },
      text: `Tour ${i + 1} : on cherche le minimum de t[${i}..${n - 1}]. Pour l'instant, le plus petit vu est t[${i}] = ${t[i]}.`,
      line: 3,
    });
    for (let j = i + 1; j < n; j += 1) {
      const smaller = t[j] < t[iMin];
      frames.push({
        kind: 'array',
        values: [...t],
        marks: sortedBefore(i, { [iMin]: 'min', [j]: 'compare' }),
        pointers: [
          { label: 'i_min', index: iMin },
          { label: 'j', index: j },
        ],
        vars: { i, j, i_min: iMin },
        text: smaller ? `t[${j}] = ${t[j]} < ${t[iMin]} : c'est le nouveau minimum.` : `t[${j}] = ${t[j]} ≥ ${t[iMin]} : le minimum ne change pas.`,
        line: 5,
      });
      if (smaller) iMin = j;
    }
    [t[i], t[iMin]] = [t[iMin], t[i]];
    frames.push({
      kind: 'array',
      values: [...t],
      marks: sortedBefore(i + 1),
      pointers: [{ label: 'i', index: i }],
      vars: { i, i_min: iMin },
      text: iMin === i ? `Le minimum est déjà à sa place (indice ${i}).` : `On échange t[${i}] et t[${iMin}] : le minimum ${t[i]} est maintenant à sa place définitive.`,
      line: 7,
    });
  }
  frames.push({
    kind: 'array',
    values: [...t],
    marks: sortedBefore(n),
    pointers: [],
    vars: {},
    text: 'Le tableau est trié. Le tri par sélection fait toujours environ n²/2 comparaisons, même si le tableau était déjà trié.',
  });
  return frames;
}

/* ------------------------- Récursivité : pile d'appels ------------------------- */

export const FACT_CODE = ['def fact(n):', '    if n == 0:', '        return 1', '    return n * fact(n - 1)'];

export function factorielleFrames(n: number): StackFrame[] {
  const frames: StackFrame[] = [];
  const stack: string[] = [];
  for (let k = n; k >= 0; k -= 1) {
    stack.push(k === 0 ? 'fact(0)' : `fact(${k}) attend ${k} × fact(${k - 1})`);
    frames.push({
      kind: 'stack',
      items: [...stack],
      vars: { n: k },
      text:
        k === n
          ? `On appelle fact(${n}). Python crée un « cadre » pour cet appel et le pose sur la pile d'appels.`
          : k === 0
            ? 'fact(0) : c’est le cas de base, il ne fait aucun nouvel appel. Il renvoie 1.'
            : `fact(${k + 1}) ne peut pas finir tout de suite : il a besoin de fact(${k}). Nouvel appel, nouveau cadre posé sur la pile.`,
      line: k === 0 ? 2 : 3,
    });
  }
  let value = 1;
  stack.pop();
  frames.push({
    kind: 'stack',
    items: [...stack],
    vars: { 'valeur renvoyée': 1 },
    text: 'fact(0) a fini : son cadre est retiré de la pile, et la valeur 1 est renvoyée à l’appel du dessous.',
    line: 2,
  });
  for (let k = 1; k <= n; k += 1) {
    const before = value;
    value *= k;
    stack.pop();
    frames.push({
      kind: 'stack',
      items: [...stack],
      vars: { 'valeur renvoyée': value },
      text: `fact(${k}) reçoit ${before} et calcule ${k} × ${before} = ${value}. Son cadre est retiré : il renvoie ${value}.`,
      line: 3,
    });
  }
  frames.push({
    kind: 'stack',
    items: [],
    vars: { résultat: value },
    text: `La pile est vide : fact(${n}) = ${value}. La pile a contenu jusqu'à ${n + 1} cadres en même temps : c’est le coût en mémoire de la récursivité (Python s’arrête vers 1000).`,
  });
  return frames;
}

/* ------------------------------- Pile et file ------------------------------- */

export function pileFileFrames(): PileFileFrame[] {
  const ops: ({ op: 'ajout'; v: string } | { op: 'retrait' })[] = [
    { op: 'ajout', v: '1' },
    { op: 'ajout', v: '2' },
    { op: 'ajout', v: '3' },
    { op: 'retrait' },
    { op: 'ajout', v: '4' },
    { op: 'retrait' },
    { op: 'retrait' },
  ];
  const pile: string[] = [];
  const file: string[] = [];
  const frames: PileFileFrame[] = [
    { kind: 'pilefile', pile: [], file: [], text: 'On fait les mêmes opérations sur une pile (comme des assiettes empilées) et sur une file (comme une file d’attente).' },
  ];
  for (const o of ops) {
    if (o.op === 'ajout') {
      pile.push(o.v);
      file.push(o.v);
      frames.push({ kind: 'pilefile', pile: [...pile], file: [...file], text: `On ajoute ${o.v} : sur le dessus de la pile, en fin de file.` });
    } else {
      const p = pile.pop();
      const f = file.shift();
      frames.push({
        kind: 'pilefile',
        pile: [...pile],
        file: [...file],
        text: `On retire un élément : la pile rend ${p} (le dernier arrivé), la file rend ${f} (le premier arrivé).`,
      });
    }
  }
  return frames;
}

/* ------------------------------ Parcours de graphe ------------------------------ */

export const DEMO_GRAPH: GraphDef = {
  nodes: [
    { id: 'A', x: 160, y: 30 },
    { id: 'B', x: 80, y: 100 },
    { id: 'C', x: 240, y: 100 },
    { id: 'D', x: 30, y: 175 },
    { id: 'E', x: 130, y: 175 },
    { id: 'F', x: 250, y: 175 },
    { id: 'G', x: 190, y: 245 },
  ],
  edges: [
    ['A', 'B'],
    ['A', 'C'],
    ['B', 'D'],
    ['B', 'E'],
    ['C', 'F'],
    ['E', 'G'],
    ['F', 'G'],
  ],
};

export function neighbours(g: GraphDef, u: string): string[] {
  return g.edges
    .filter(([a, b]) => a === u || b === u)
    .map(([a, b]) => (a === u ? b : a))
    .sort();
}

export function largeurFrames(g: GraphDef, start: string): GraphFrame[] {
  const frames: GraphFrame[] = [];
  const dist: Record<string, number> = { [start]: 0 };
  const seen = new Set([start]);
  const file = [start];
  const visited: string[] = [];
  frames.push({ kind: 'graph', graph: g, visited: [], current: null, container: [...file], containerLabel: 'File', dist: { ...dist }, text: `Parcours en largeur depuis ${start} : on met ${start} dans la file (distance 0).` });
  while (file.length) {
    const u = file.shift() as string;
    visited.push(u);
    const added = neighbours(g, u).filter((v) => !seen.has(v));
    for (const v of added) {
      seen.add(v);
      dist[v] = dist[u] + 1;
      file.push(v);
    }
    frames.push({
      kind: 'graph',
      graph: g,
      visited: [...visited],
      current: u,
      container: [...file],
      containerLabel: 'File',
      dist: { ...dist },
      text: added.length
        ? `On sort ${u} de la file (premier arrivé). Ses voisins pas encore vus : ${added.join(', ')}. On les met en fin de file, à distance ${dist[u] + 1}.`
        : `On sort ${u} de la file. Tous ses voisins sont déjà vus : rien à ajouter.`,
    });
  }
  frames.push({ kind: 'graph', graph: g, visited: [...visited], current: null, container: [], containerLabel: 'File', dist: { ...dist }, text: `La file est vide : ordre de visite ${visited.join(', ')}. Les sommets sont visités par distance croissante depuis ${start}.` });
  return frames;
}

export function profondeurFrames(g: GraphDef, start: string): GraphFrame[] {
  const frames: GraphFrame[] = [];
  const visited: string[] = [];
  const pile = [start];
  frames.push({ kind: 'graph', graph: g, visited: [], current: null, container: [...pile], containerLabel: 'Pile', text: `Parcours en profondeur depuis ${start} : on met ${start} sur la pile.` });
  while (pile.length) {
    const u = pile.pop() as string;
    if (visited.includes(u)) {
      frames.push({ kind: 'graph', graph: g, visited: [...visited], current: null, container: [...pile], containerLabel: 'Pile', text: `On retire ${u} du dessus de la pile, mais il est déjà visité : on l'ignore.` });
      continue;
    }
    visited.push(u);
    // Voisins empilés dans l'ordre inverse pour visiter d'abord le plus petit (ordre alphabétique).
    const toPush = neighbours(g, u)
      .filter((v) => !visited.includes(v))
      .reverse();
    pile.push(...toPush);
    frames.push({
      kind: 'graph',
      graph: g,
      visited: [...visited],
      current: u,
      container: [...pile],
      containerLabel: 'Pile',
      text: toPush.length
        ? `On retire ${u} du dessus de la pile (dernier arrivé) et on le visite. On empile ses voisins non visités : ${[...toPush].reverse().join(', ')}. On ira d'abord le plus loin possible.`
        : `On retire ${u} et on le visite. Aucun voisin nouveau : on revient en arrière grâce à la pile.`,
    });
  }
  frames.push({ kind: 'graph', graph: g, visited: [...visited], current: null, container: [], containerLabel: 'Pile', text: `La pile est vide : ordre de visite ${visited.join(', ')}. On s'est enfoncé dans une branche avant d'explorer les autres.` });
  return frames;
}

/* ------------------------------ Catalogue ------------------------------ */

const SORTED = [3, 8, 12, 17, 21, 26, 33, 40, 47];

export const VIZ: Record<string, () => Viz> = {
  dichotomie: () => ({
    id: 'dichotomie',
    title: 'Recherche dichotomique',
    code: DICHOTOMIE_CODE,
    variants: [
      { label: 'Chercher 33 (présent)', frames: dichotomieFrames(SORTED, 33) },
      { label: 'Chercher 10 (absent)', frames: dichotomieFrames(SORTED, 10) },
      { label: 'Chercher 3 (premier)', frames: dichotomieFrames(SORTED, 3) },
    ],
  }),
  insertion: () => ({
    id: 'insertion',
    title: 'Tri par insertion',
    code: INSERTION_CODE,
    variants: [
      { label: '[5, 2, 9, 1, 6]', frames: insertionFrames([5, 2, 9, 1, 6]) },
      { label: 'Pire cas : [5, 4, 3, 2, 1]', frames: insertionFrames([5, 4, 3, 2, 1]) },
      { label: 'Meilleur cas : [1, 2, 3, 4, 5]', frames: insertionFrames([1, 2, 3, 4, 5]) },
    ],
  }),
  selection: () => ({
    id: 'selection',
    title: 'Tri par sélection',
    code: SELECTION_CODE,
    variants: [{ label: '[29, 10, 14, 37, 13]', frames: selectionFrames([29, 10, 14, 37, 13]) }],
  }),
  recursivite: () => ({
    id: 'recursivite',
    title: 'Récursivité : la pile d’appels de fact(4)',
    code: FACT_CODE,
    variants: [{ label: 'fact(4)', frames: factorielleFrames(4) }],
  }),
  pilefile: () => ({ id: 'pilefile', title: 'Pile et file : les mêmes opérations', variants: [{ label: 'Démonstration', frames: pileFileFrames() }] }),
  largeur: () => ({ id: 'largeur', title: 'Parcours en largeur (file)', variants: [{ label: 'Depuis A', frames: largeurFrames(DEMO_GRAPH, 'A') }] }),
  profondeur: () => ({ id: 'profondeur', title: 'Parcours en profondeur (pile)', variants: [{ label: 'Depuis A', frames: profondeurFrames(DEMO_GRAPH, 'A') }] }),
};
