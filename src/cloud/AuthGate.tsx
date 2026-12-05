/**
 * Portail d'accès : en mode connecté, l'application ne s'affiche qu'après connexion.
 * En mode local (aucune base en ligne configurée), il laisse tout passer.
 *
 * Hors ligne avec une session expirée, on garde l'accès à la copie locale du dernier compte
 * connecté sur cet appareil ; la synchronisation reprend au retour du réseau.
 */
import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LS_DRAFT_PREFIX, SANDBOX_KEY } from '../config';
import { db } from '../db/db';
import { setTracking, wipeLocal } from '../db/write';
import { Connexion } from '../screens/Connexion';
import { Loading } from '../ui/components/basics';
import { useConfirm } from '../ui/components/feedback';
import { authMessage, AuthContext, LS_RECOVERY, type AuthApi } from './auth';
import { cloudEnabled, getClient } from './client';
import { syncController } from './controller';
import { supabaseRemote } from './remote';
import { localUser } from './sync';

type View =
  | { kind: 'loading' }
  | { kind: 'signed-out'; notice?: string }
  | { kind: 'recovery' }
  | { kind: 'signed-in'; userId: string; email: string; offline: boolean }
  | { kind: 'error'; message: string };

/** Adresse ouverte depuis un lien envoyé par e-mail (`?code=`), lue avant que Supabase ne la nettoie. */
const codeInUrl = new URLSearchParams(window.location.search).has('code');

/** Retour d'un lien de réinitialisation demandé sur cet appareil depuis moins d'un jour. */
const recoveryFromLink = (() => {
  try {
    const asked = Number(localStorage.getItem(LS_RECOVERY) ?? 0);
    return codeInUrl && Date.now() - asked < 24 * 3600_000;
  } catch {
    return false;
  }
})();

/** Erreur réseau (et non session refusée) : test fait ici pour ne pas charger Supabase au démarrage en mode local. */
const isNetworkError = (e: unknown): boolean => (e as { name?: string } | null)?.name === 'AuthRetryableFetchError';

const signedIn = (s: Session): View => ({ kind: 'signed-in', userId: s.user.id, email: s.user.email ?? '', offline: false });

/** Efface les brouillons de code gardés dans le navigateur (données personnelles). */
function clearDrafts(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(LS_DRAFT_PREFIX) || k.startsWith(SANDBOX_KEY)) localStorage.removeItem(k);
    sessionStorage.removeItem(SANDBOX_KEY);
  } catch {
    /* stockage indisponible */
  }
}

export function AuthGate({ children }: { children: ReactNode }) {
  if (!cloudEnabled) return <>{children}</>;
  return <CloudGate>{children}</CloudGate>;
}

function CloudGate({ children }: { children: ReactNode }) {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const confirm = useConfirm();

  // Session au démarrage et changements ultérieurs (connexion, expiration, lien de réinitialisation).
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    (async () => {
      try {
        const client = await getClient();
        const { data: sub } = client.auth.onAuthStateChange((event, session) => {
          // Pas d'appel à Supabase ici (recommandation de la bibliothèque) : on met seulement l'écran à jour.
          if (event === 'PASSWORD_RECOVERY') setView({ kind: 'recovery' });
          else if (event === 'SIGNED_OUT') setView((v) => (v.kind === 'signed-out' ? v : { kind: 'signed-out' }));
          else if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')) {
            setView((v) => (v.kind === 'recovery' ? v : v.kind === 'signed-in' && v.userId === session.user.id && !v.offline ? v : signedIn(session)));
          }
        });
        unsubscribe = () => sub.subscription.unsubscribe();
        const { data, error } = await client.auth.getSession();
        if (cancelled) return;
        if (data.session) {
          setView((v) => (v.kind === 'recovery' ? v : recoveryFromLink ? { kind: 'recovery' } : signedIn(data.session as Session)));
          return;
        }
        const known = await localUser();
        if (known && ((error && isNetworkError(error)) || navigator.onLine === false)) {
          setView({ kind: 'signed-in', userId: known.userId, email: known.email, offline: true });
          return;
        }
        const notice = codeInUrl ? 'Ce lien a expiré, a déjà servi ou a été ouvert dans un autre navigateur : refaites une demande depuis « Mot de passe oublié ? ».' : undefined;
        setView((v) => (v.kind === 'loading' ? { kind: 'signed-out', notice } : v));
      } catch (e) {
        console.error(e);
        if (!cancelled) setView({ kind: 'error', message: authMessage(e as { message?: string }) });
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  // Hors ligne avec une session à vérifier : on réessaie au retour du réseau.
  const offline = view.kind === 'signed-in' && view.offline;
  useEffect(() => {
    if (!offline) return undefined;
    const retry = () => {
      void getClient().then(async (client) => {
        const { data, error } = await client.auth.getSession();
        if (data.session) setView(signedIn(data.session));
        else if (!error || !isNetworkError(error)) setView({ kind: 'signed-out', notice: 'Votre session a expiré : reconnectez-vous.' });
      });
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [offline]);

  // Synchronisation tant qu'un compte est connecté.
  const userId = view.kind === 'signed-in' ? view.userId : null;
  const email = view.kind === 'signed-in' ? view.email : '';
  useEffect(() => {
    if (!userId) return undefined;
    let stopped = false;
    void getClient().then((client) => {
      if (!stopped) void syncController.start(supabaseRemote(client, userId), userId, email);
    });
    return () => {
      stopped = true;
      syncController.stop();
    };
  }, [userId, email]);

  const signOut = useCallback(async () => {
    await syncController.flush(8000);
    const pending = await db.outbox.count();
    if (
      pending &&
      !(await confirm({
        title: 'Changements non envoyés',
        message: `${pending} changement(s) n’ont pas pu être envoyés à la base en ligne (pas de réseau ?). Si vous vous déconnectez maintenant, ils seront perdus. Se déconnecter quand même ?`,
        confirmLabel: 'Se déconnecter et perdre ces changements',
        danger: true,
      }))
    ) {
      return;
    }
    syncController.stop();
    setTracking(false);
    await wipeLocal();
    clearDrafts();
    // Écran de connexion d'abord : l'événement SIGNED_OUT qui suit ne le remplace pas.
    setView({ kind: 'signed-out', notice: 'Vous êtes déconnecté. Les données de cet appareil ont été effacées ; elles restent dans votre base en ligne.' });
    try {
      const client = await getClient();
      await client.auth.signOut({ scope: 'local' });
    } catch (e) {
      console.warn(e);
    }
  }, [confirm]);

  const api: AuthApi | null = useMemo(() => {
    if (view.kind !== 'signed-in') return null;
    return {
      email: view.email,
      userId: view.userId,
      offline: view.offline,
      signOut,
      syncNow: () => syncController.request('full'),
      changePassword: async (password: string) => {
        const client = await getClient();
        const { error } = await client.auth.updateUser({ password });
        return error ? authMessage(error) : null;
      },
    };
  }, [view, signOut]);

  switch (view.kind) {
    case 'loading':
      return (
        <div className="auth-page">
          <main id="main" className="auth-card">
            <Loading />
          </main>
        </div>
      );
    case 'error':
      return (
        <div className="auth-page">
          <main id="main" className="auth-card">
            <h1>Connexion impossible</h1>
            <p className="notice notice-ko" role="alert">
              {view.message}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Réessayer
            </button>
          </main>
        </div>
      );
    case 'signed-out':
      return <Connexion key={view.notice ?? 'login'} notice={view.notice} />;
    case 'recovery':
      return (
        <Connexion
          key="recovery"
          initialMode="recovery"
          onRecovered={() => {
            void getClient().then(async (client) => {
              const { data } = await client.auth.getSession();
              setView(data.session ? signedIn(data.session) : { kind: 'signed-out', notice: 'Mot de passe enregistré : connectez-vous.' });
            });
          }}
        />
      );
    case 'signed-in':
      return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
  }
}
