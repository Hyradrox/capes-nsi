/**
 * Connexion à Supabase (base PostgreSQL + authentification), chargée seulement en mode connecté.
 *
 * L'adresse du projet et sa clé PUBLIQUE (« publishable », ou l'ancienne clé « anon ») sont fournies
 * au moment de la construction (variables VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY).
 * Cette clé est faite pour être visible dans le navigateur : ce sont les règles RLS de
 * supabase/schema.sql qui protègent les données. Ne jamais mettre ici une clé secrète.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const url = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

/** Mode connecté (base en ligne) si l'adresse et la clé sont fournies ; sinon mode local. */
export const cloudEnabled = Boolean(url && key);

export const AUTH_STORAGE_KEY = 'capes-nsi-auth';

let client: Promise<SupabaseClient> | null = null;

export function getClient(): Promise<SupabaseClient> {
  if (!cloudEnabled) return Promise.reject(new Error('Base en ligne non configurée.'));
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: AUTH_STORAGE_KEY,
      },
    }),
  );
  return client;
}

/** Adresse de retour des liens envoyés par e-mail (réinitialisation du mot de passe). */
export function siteUrl(): string {
  return new URL('./', document.baseURI).href;
}
