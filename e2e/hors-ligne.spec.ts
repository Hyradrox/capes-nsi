import { expect, test } from '@playwright/test';
import { open } from './helpers';

test('après une première visite, l’application fonctionne sans réseau', async ({ page, context }) => {
  await open(page, '/');
  // Attendre que le service worker ait tout mis en cache et contrôle la page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.locator('main h1')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await open(page, '/lecon/maths-2-automates');
  await expect(page.locator('main h1')).toHaveText('Automates et expressions rationnelles');
  await open(page, '/qcm/algo');
  await expect(page.locator('.choice')).toHaveCount(4);
  await open(page, '/exercice/bdd-sql01');
  await page.getByRole('button', { name: 'Exécuter et vérifier' }).click();
  await expect(page.getByText('Exercice échoué')).toBeVisible();
  await context.setOffline(false);
});
