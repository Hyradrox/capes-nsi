/** Contexte d'authentification partagé par les écrans (null en mode local). */
import { createContext, useContext } from 'react';

export interface AuthApi {
  email: string;
  userId: string;
  /** Session non vérifiée faute de réseau : l'application fonctionne sur la copie locale. */
  offline: boolean;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  changePassword: (password: string) => Promise<string | null>;
}

export const AuthContext = createContext<AuthApi | null>(null);

/** Compte connecté, ou null en mode local (aucune base en ligne configurée). */
export function useAuth(): AuthApi | null {
  return useContext(AuthContext);
}

export const MIN_PASSWORD_LENGTH = 10;
/** Posé quand on demande un lien de réinitialisation : au retour du lien, on affiche « nouveau mot de passe ». */
export const LS_RECOVERY = 'capes-nsi:reinitialisation';

/** Messages d'erreur d'authentification, en français et sans détail technique. */
export function authMessage(error: { message?: string; code?: string; status?: number; name?: string } | null | undefined): string {
  if (!error) return 'Une erreur est survenue. Réessayez.';
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  if (error.name === 'AuthRetryableFetchError' || error.status === 0 || /fetch|network|load failed/.test(msg)) {
    return 'Connexion impossible : vérifiez votre accès à Internet. Si le problème continue, la base en ligne est peut-être en pause (voir le guide d’hébergement).';
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.';
  if (code === 'email_not_confirmed') return 'Adresse e-mail pas encore confirmée : ouvrez le lien reçu par e-mail.';
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || error.status === 429) {
    return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  }
  if (code === 'weak_password') return `Mot de passe trop faible : au moins ${MIN_PASSWORD_LENGTH} caractères, en mélangeant lettres, chiffres et symboles.`;
  if (code === 'same_password') return 'Le nouveau mot de passe doit être différent de l’ancien.';
  if (code === 'signup_disabled' || code === 'user_not_found') return 'Adresse e-mail ou mot de passe incorrect.';
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
