/** Animations pas à pas : les étapes doivent refléter exactement l'algorithme. */
import { describe, expect, it } from 'vitest';
import {
  DEMO_GRAPH,
  dichotomieFrames,
  factorielleFrames,
  insertionFrames,
  largeurFrames,
  neighbours,
  pileFileFrames,
  profondeurFrames,
  selectionFrames,
  VIZ,
  type ArrayFrame,
} from '../src/viz/steps';

const T = [3, 8, 12, 17, 21, 26, 33, 40, 47];
const last = <F>(frames: F[]): F => frames[frames.length - 1];

describe('dichotomie', () => {
  it('trouve un élément présent au bon indice, en au plus log2(n)+1 tours', () => {
    for (const [i, x] of T.entries()) {
      const frames = dichotomieFrames(T, x);
      const end = last(frames);
      expect(end.marks[i], `x = ${x}`).toBe('found');
      expect(Number(end.vars.tours)).toBeLessThanOrEqual(Math.floor(Math.log2(T.length)) + 1);
    }
  });

  it('conclut à l’absence avec une zone vide', () => {
    for (const x of [0, 10, 50]) {
      const end = last(dichotomieFrames(T, x));
      expect(end.text).toContain("n'est pas dans le tableau");
      expect(Number(end.vars.g)).toBeGreaterThan(Number(end.vars.d));
    }
  });

  it('chaque tour compare la case du milieu de la zone', () => {
    const tours = dichotomieFrames(T, 10).filter((f) => f.vars.m !== undefined && f.line === 3);
    for (const f of tours) expect(f.vars.m).toBe(Math.floor((Number(f.vars.g) + Number(f.vars.d)) / 2));
  });
});

describe('tris', () => {
  const cases = [
    [5, 2, 9, 1, 6],
    [5, 4, 3, 2, 1],
    [1, 2, 3, 4, 5],
    [29, 10, 14, 37, 13],
    [2, 2, 1],
  ];

  it('le tri par insertion se termine sur le tableau trié', () => {
    for (const c of cases) {
      const end = last(insertionFrames(c));
      expect(end.values).toEqual([...c].sort((a, b) => a - b));
      expect(Object.values(end.marks).every((m) => m === 'sorted')).toBe(true);
    }
  });

  it('le tri par insertion ne fait aucun décalage sur un tableau déjà trié (meilleur cas)', () => {
    const decalages = (c: number[]) => insertionFrames(c).filter((f: ArrayFrame) => f.line === 5).length;
    expect(decalages([1, 2, 3, 4, 5])).toBe(0);
    expect(decalages([5, 4, 3, 2, 1])).toBe(10); // n(n-1)/2
  });

  it('le tri par sélection se termine sur le tableau trié et fait n(n-1)/2 comparaisons', () => {
    for (const c of cases) {
      const frames = selectionFrames(c);
      expect(last(frames).values).toEqual([...c].sort((a, b) => a - b));
      expect(frames.filter((f) => f.line === 5).length).toBe((c.length * (c.length - 1)) / 2);
    }
  });

  it('ne modifie pas le tableau passé en paramètre', () => {
    const c = [3, 1, 2];
    insertionFrames(c);
    selectionFrames(c);
    expect(c).toEqual([3, 1, 2]);
  });
});

describe('récursivité', () => {
  it('fact(4) empile 5 cadres puis renvoie 24', () => {
    const frames = factorielleFrames(4);
    expect(Math.max(...frames.map((f) => f.items.length))).toBe(5);
    const end = last(frames);
    expect(end.items).toEqual([]);
    expect(end.vars['résultat']).toBe(24);
  });
});

describe('pile et file', () => {
  it('la pile rend le dernier arrivé, la file le premier', () => {
    const frames = pileFileFrames();
    const firstRemoval = frames.find((f) => f.text.startsWith('On retire'));
    expect(firstRemoval?.text).toContain('la pile rend 3');
    expect(firstRemoval?.text).toContain('la file rend 1');
    const end = last(frames);
    expect(end.pile).toEqual(['1']);
    expect(end.file).toEqual(['4']);
  });
});

describe('parcours de graphe', () => {
  it('voisins triés, graphe non orienté', () => {
    expect(neighbours(DEMO_GRAPH, 'A')).toEqual(['B', 'C']);
    expect(neighbours(DEMO_GRAPH, 'G')).toEqual(['E', 'F']);
  });

  it('largeur : visite par distance croissante, distances exactes', () => {
    const end = last(largeurFrames(DEMO_GRAPH, 'A'));
    expect(end.visited).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(end.dist).toEqual({ A: 0, B: 1, C: 1, D: 2, E: 2, F: 2, G: 3 });
  });

  it('profondeur : s’enfonce dans une branche avant de revenir', () => {
    const end = last(profondeurFrames(DEMO_GRAPH, 'A'));
    expect(end.visited).toEqual(['A', 'B', 'D', 'E', 'G', 'F', 'C']);
  });

  it('chaque sommet est visité une seule fois', () => {
    for (const frames of [largeurFrames(DEMO_GRAPH, 'A'), profondeurFrames(DEMO_GRAPH, 'D')]) {
      const v = last(frames).visited;
      expect(new Set(v).size).toBe(v.length);
      expect(v.length).toBe(DEMO_GRAPH.nodes.length);
    }
  });
});

describe('catalogue', () => {
  it('chaque animation a un identifiant cohérent, des variantes et des étapes expliquées', () => {
    for (const [id, make] of Object.entries(VIZ)) {
      const viz = make();
      expect(viz.id).toBe(id);
      expect(viz.variants.length).toBeGreaterThan(0);
      for (const v of viz.variants) {
        expect(v.frames.length, `${id} / ${v.label}`).toBeGreaterThan(2);
        for (const f of v.frames) expect(f.text.trim().length).toBeGreaterThan(10);
        if (viz.code) {
          for (const f of v.frames) {
            if ('line' in f && f.line !== undefined) expect(f.line).toBeLessThan(viz.code.length);
          }
        }
      }
    }
  });
});
