import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalScroll, open } from './helpers';

const PAGES: [string, string][] = [
  ['/', 'Accueil'],
  ['/apprendre', 'Apprendre'],
  ['/apprendre/algo', 'Algorithmique'],
  ['/lecon/sd-2-arbres-graphes', 'Arbres, arbres binaires de recherche et graphes'],
  ['/lecon/algo-0-partir-de-zero', 'Partir de zéro : lire, suivre et écrire un algorithme'],
  ['/bac-a-sable', 'Bac à sable'],
  ['/bac-a-sable?onglet=sql', 'Bac à sable'],
  ['/qcm/maths', 'QCM : Mathématiques pour l’informatique'.replace('’', "'")],
  ['/exercice/sd-ex01', 'Parenthèses bien équilibrées (pile)'],
  ['/exercice/bdd-sql03', 'Regrouper et filtrer les groupes'],
  ['/examens', 'Examens blancs'],
  ['/examen/ecrit2-blanc-1', 'Écrit 2 blanc n° 1 : un réseau de vélos en libre-service'],
  ['/erreurs', 'Journal des erreurs'],
  ['/bilan', 'Bilan'],
  ['/planning', 'Planning'],
  ['/reglages', 'Réglages'],
  ['/page/inexistante', 'Page introuvable'],
];

for (const [path, title] of PAGES) {
  test(`${path} : un seul h1, accessible, sans débordement`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, path);
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(page).toHaveTitle(/CAPES NSI/);
    await expectNoHorizontalScroll(page);
    await expectAccessible(page);
    expect(errors).toEqual([]);
  });
}

test('la navigation principale mène aux cinq écrans et signale la page active', async ({ page, isMobile }) => {
  await open(page, '/');
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  for (const [label, title] of [
    ['Apprendre', 'Apprendre'],
    ['Examens', 'Examens blancs'],
    ['Erreurs', 'Journal des erreurs'],
    ['Bilan', 'Bilan'],
    ['Accueil', 'Accueil'],
  ]) {
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
  }
  if (isMobile) await expect(nav).toHaveCSS('position', 'fixed');
});

test('aucune ressource chargée depuis un autre domaine', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol.startsWith('http')) external.push(r.url());
  });
  await open(page, '/');
  await open(page, '/lecon/algo-1-complexite-preuves');
  await open(page, '/exercice/bdd-sql01');
  expect(external).toEqual([]);
});
