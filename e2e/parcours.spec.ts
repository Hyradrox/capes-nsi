import { expect, test } from '@playwright/test';
import algoExercises from '../content/questions/algo-exercices.json' with { type: 'json' };
import sqlExercises from '../content/questions/bdd-sql.json' with { type: 'json' };
import { expectAccessible, open, setEditor } from './helpers';

test('QCM : une réponse fausse affiche la correction et alimente le journal et le bilan', async ({ page }) => {
  await open(page, '/qcm/repr');
  // Première question : 101101 en décimal ; « 41 » est faux.
  await page.getByLabel('41', { exact: true }).check();
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByText('Réponse incorrecte')).toBeVisible();
  await expect(page.locator('.choice.is-correct')).toContainText('Réponse juste');
  await expect(page.locator('.choice.is-wrong')).toContainText('Votre réponse, fausse');
  await expect(page.getByText('Erreur ajoutée au journal')).toBeVisible();
  await page.getByLabel('Type d’erreur').selectOption('inattention');
  await expect(page.getByText('Enregistré.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByText('Question 2 sur')).toBeVisible();

  await open(page, '/erreurs');
  await expect(page.locator('.error-group')).toHaveCount(1);
  await expect(page.locator('.chip')).toHaveText('Inattention × 1');

  await open(page, '/bilan');
  await expect(page.locator('.kpi', { hasText: 'Questions tentées' }).locator('.kpi-value')).toHaveText(/^1\//);

  await open(page, '/');
  await expect(page.getByRole('link', { name: /Réviser maintenant \(1\)/ })).toBeVisible();
});

test('exercice Python : verdict sans serveur, puis boucle infinie arrêtée', async ({ page }) => {
  test.setTimeout(120_000);
  const ex = algoExercises.questions.find((q) => q.id === 'algo-ex01')!;
  await open(page, '/exercice/algo-ex01');
  await page.getByRole('button', { name: 'Exécuter les tests' }).click();
  await expect(page.getByText(/Exercice échoué/)).toBeVisible({ timeout: 90_000 });

  await setEditor(page, ex.solution);
  await page.getByRole('button', { name: 'Exécuter les tests' }).click();
  await expect(page.getByText(/Exercice réussi : 6\/6 tests passés/)).toBeVisible({ timeout: 60_000 });

  await setEditor(page, 'def dichotomie(t, x):\n    while True:\n        pass\n');
  await page.getByRole('button', { name: 'Exécuter les tests' }).click();
  await expect(page.getByText(/Temps dépassé/)).toBeVisible({ timeout: 60_000 });
});

test('exercice SQL : requête vérifiée sur une vraie base', async ({ page }) => {
  const ex = sqlExercises.questions.find((q) => q.id === 'bdd-sql04')!;
  await open(page, '/exercice/bdd-sql04');
  await page.getByRole('button', { name: 'Exécuter et vérifier' }).click();
  await expect(page.getByText('Exercice échoué')).toBeVisible();
  await expect(page.getByText(/Nombre de lignes/)).toBeVisible();

  await setEditor(page, ex.solution);
  await page.getByRole('button', { name: 'Exécuter et vérifier' }).click();
  await expect(page.getByText('Exercice réussi : le résultat est celui attendu')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'La Mare au diable' })).toBeVisible();

  await setEditor(page, 'SELEC titre FROM Livre');
  await page.getByRole('button', { name: 'Exécuter et vérifier' }).click();
  await expect(page.locator('.run-error')).toContainText('syntax error');
});

test('examen blanc : complétion pendant l’épreuve, note estimée à la fin', async ({ page }) => {
  await open(page, '/examen/ecrit1-blanc-1');
  await page.getByRole('button', { name: 'Lancer le chronomètre' }).click();
  await expect(page.locator('.timer-clock')).toHaveText(/^(3:59|4:00)/);
  await page.locator('#q-q1-1').getByText('Fait', { exact: true }).click();
  await expect(page.locator('.exam-completion')).toContainText('1/19');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Reprendre' })).toBeVisible();

  await page.getByRole('button', { name: 'Terminer l’épreuve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByRole('heading', { name: 'Résultat' })).toBeVisible();
  await page.getByLabel('Points obtenus (sur 1)').first().fill('1');
  await expect(page.locator('.kpi', { hasText: 'Note estimée' }).locator('.kpi-value')).toHaveText('1/20');
});

test('sauvegarde : export puis import par fusion', async ({ page }) => {
  await open(page, '/qcm/web');
  await page.locator('.choice').first().click();
  await page.getByRole('button', { name: 'Valider' }).click();
  await open(page, '/reglages');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter mes données (JSON)' }).click();
  const file = await (await download).path();
  await page.getByLabel('Importer une sauvegarde').setInputFiles(file);
  await expect(page.getByText('Fichier valide')).toBeVisible();
  await page.getByRole('button', { name: 'Fusionner avec mes données' }).click();
  await expect(page.getByText('Données fusionnées.')).toBeVisible();

  await page.getByLabel('Importer une sauvegarde').setInputFiles({ name: 'faux.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":"autre"}') });
  await expect(page.getByText(/Fichier invalide : import refusé/)).toBeVisible();
});

test('leçon pour débutant : animation pas à pas, puis exemple exécuté dans le bac à sable', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, '/lecon/algo-0-partir-de-zero');
  await expect(page.getByText(/Cette leçon contient des exemples Python/)).toBeVisible();

  const viz = page.locator('section.viz').first();
  await expect(viz.getByRole('heading', { name: /Recherche dichotomique/ })).toBeVisible();
  await expect(viz.getByText(/^Étape 1 \//)).toBeVisible();
  await viz.getByRole('button', { name: 'Suivant ▶' }).click();
  await expect(viz.getByText(/^Étape 2 \//)).toBeVisible();
  await expect(viz.locator('.viz-text')).toContainText('on regarde le milieu');
  await viz.getByRole('combobox').selectOption({ label: 'Chercher 10 (absent)' });
  await expect(viz.getByText(/^Étape 1 \//)).toBeVisible();

  await page.getByRole('button', { name: /Essayer dans Python/ }).first().click();
  await expect(page.locator('main h1')).toHaveText('Bac à sable');
  await expect(page.locator('.cm-content')).toContainText('def plus_grand(t):');
  await page.getByRole('button', { name: 'Exécuter' }).click();
  await expect(page.locator('.stdout pre')).toHaveText('9', { timeout: 90_000 });

  // Le code reste dans le bac à sable après un rechargement.
  await page.reload();
  await expect(page.locator('.cm-content')).toContainText('def plus_grand(t):');

  await page.getByRole('link', { name: 'SQL', exact: true }).click();
  await page.getByRole('button', { name: 'Exécuter' }).click();
  await expect(page.getByRole('region', { name: 'Résultat de la requête' })).toBeVisible();
});
