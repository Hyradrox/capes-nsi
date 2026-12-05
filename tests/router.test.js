// @ts-check
import { describe, it, eq } from './harness.js';
import { resolveRoute, NOT_FOUND } from '../src/router.js';

describe('Navigation', () => {
  it('accueil par défaut', () => {
    eq(resolveRoute('').route.nav, 'accueil');
    eq(resolveRoute('#/').route.nav, 'accueil');
  });

  it('paramètres de chemin', () => {
    const r = resolveRoute('#/lecon/algo-1-complexite-preuves');
    eq(r.route.nav, 'apprendre');
    eq(r.params, { lessonId: 'algo-1-complexite-preuves' });
  });

  it('paramètres de requête', () => {
    const r = resolveRoute('#/entrainement?ids=a,b&titre=Refaire%20les%20erreurs');
    eq(r.query, { ids: 'a,b', titre: 'Refaire les erreurs' });
  });

  it('page inconnue', () => {
    eq(resolveRoute('#/nimporte/quoi').route, NOT_FOUND);
    eq(resolveRoute('#/lecon/../../etc').route, NOT_FOUND);
  });

  it('les cinq entrées de navigation existent', () => {
    for (const [hash, nav] of [['#/', 'accueil'], ['#/apprendre', 'apprendre'], ['#/examens', 'examens'], ['#/erreurs', 'erreurs'], ['#/bilan', 'bilan']]) {
      eq(resolveRoute(hash).route.nav, nav, hash);
    }
  });
});
