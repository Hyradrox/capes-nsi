/**
 * Mode connecté (version construite avec .env.e2e-auth) : la base Supabase est simulée ici,
 * en interceptant les appels réseau. Rien ne part sur Internet.
 */
import { expect, test, type Page, type Request } from '@playwright/test';
import { expectAccessible } from './helpers';

const API = 'http://127.0.0.1:54321';
const USER_ID = '5e5e5e5e-0000-4000-8000-000000000001';
const EMAIL = 'candidat@example.org';
const PASSWORD = 'une-phrase-de-passe-solide';

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

function session() {
  const now = Math.floor(Date.now() / 1000);
  const jwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: USER_ID, email: EMAIL, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600 })}.signature-factice`;
  return {
    access_token: jwt,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: 'jeton-de-rafraichissement-factice',
    user: {
      id: USER_ID,
      aud: 'authenticated',
      role: 'authenticated',
      email: EMAIL,
      email_confirmed_at: new Date().toISOString(),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      identities: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };

/** Fausse base : authentification par mot de passe, API REST vide, enregistrement des envois. */
async function mockSupabase(page: Page) {
  const sent: { table: string; rows: Record<string, unknown>[] }[] = [];
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = (status: number, body: unknown) => route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) });

    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const body = req.postDataJSON() as { email: string; password: string };
      if (body.email === EMAIL && body.password === PASSWORD) return json(200, session());
      return json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (url.pathname === '/auth/v1/recover') return json(200, {});
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname === '/auth/v1/user') return json(200, session().user);
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.slice('/rest/v1/'.length);
      if (req.method() === 'GET') return json(200, []);
      if (req.method() === 'POST') {
        sent.push({ table, rows: req.postDataJSON() as Record<string, unknown>[] });
        return route.fulfill({ status: 201, headers: CORS, body: '' });
      }
    }
    return json(404, { message: 'non simulé' });
  });
  return sent;
}

async function countLocal(page: Page, store: string): Promise<number> {
  return page.evaluate(
    (name) =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('capes-nsi');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const dbh = open.result;
          if (!dbh.objectStoreNames.contains(name)) return resolve(0);
          const c = dbh.transaction(name).objectStore(name).count();
          c.onsuccess = () => {
            resolve(c.result);
            dbh.close();
          };
        };
      }),
    store,
  );
}

test('la page de connexion protège l’application ; mauvais mot de passe refusé', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toHaveCount(0);
  await expect(page).toHaveTitle(/Connexion · CAPES NSI/);
  await expectAccessible(page);

  // Même une adresse interne affiche la connexion.
  await page.goto('./#/erreurs');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');

  await page.getByLabel('Adresse e-mail').fill(EMAIL);
  await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais-mot-de-passe');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toHaveText('Adresse e-mail ou mot de passe incorrect.');
});

test('connexion, enregistrement envoyé à la base en ligne, puis déconnexion qui efface l’appareil', async ({ page }) => {
  const sent = await mockSupabase(page);
  await page.goto('./');
  await page.getByLabel('Adresse e-mail').fill(EMAIL);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();

  await expect(page.locator('main h1')).toHaveText('Accueil');
  await expect(page.locator('.sync-side')).toHaveText('Synchronisé');

  await page.goto('./#/lecon/algo-0-partir-de-zero');
  await expect(page.locator('main h1')).toHaveText('Partir de zéro : lire, suivre et écrire un algorithme');
  const upsert = page.waitForRequest((r: Request) => r.url().startsWith(`${API}/rest/v1/lesson_reads`) && r.method() === 'POST');
  await page.getByRole('button', { name: 'Marquer comme lue' }).click();
  await upsert;
  await expect.poll(() => sent.find((s) => s.table === 'lesson_reads')?.rows[0]).toMatchObject({
    user_id: USER_ID,
    lesson_id: 'algo-0-partir-de-zero',
    topic_id: 'algo',
    deleted: false,
  });
  expect(await countLocal(page, 'lessonReads')).toBe(1);

  await page.goto('./#/reglages');
  const account = page.getByRole('region', { name: 'Compte et base en ligne' });
  await expect(account).toContainText(EMAIL);
  await expectAccessible(page);
  await account.getByRole('button', { name: 'Se déconnecter' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
  await expect(page.getByRole('main').getByRole('status')).toContainText('Vous êtes déconnecté');
  expect(await countLocal(page, 'lessonReads')).toBe(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
});

test('mot de passe oublié : réponse identique que le compte existe ou non', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mot de passe oublié');
  const recover = page.waitForRequest((r: Request) => r.url().startsWith(`${API}/auth/v1/recover`));
  await page.getByLabel('Adresse e-mail').fill('inconnu@example.org');
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  const req = await recover;
  expect(req.postDataJSON()).toMatchObject({ email: 'inconnu@example.org' });
  await expect(page.getByRole('main').getByRole('status')).toContainText('Si un compte existe pour cette adresse');
  await page.getByRole('button', { name: '← Retour à la connexion' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion');
});
