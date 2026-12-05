/** Variables fournies à la construction (fichier .env.local en développement, variables GitHub en production). */
interface ImportMetaEnv {
  /** Adresse du projet Supabase, par exemple https://abcdefgh.supabase.co. Vide : mode local. */
  readonly VITE_SUPABASE_URL?: string;
  /** Clé PUBLIQUE du projet (sb_publishable_… ou ancienne clé anon). Jamais la clé secrète. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
