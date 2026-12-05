/**
 * Page de connexion (mode connecté seulement) : se connecter, demander un lien de
 * réinitialisation, choisir un nouveau mot de passe au retour de ce lien.
 * Aucune création de compte ici : le compte est créé par le propriétaire dans Supabase
 * (voir docs/HEBERGEMENT.md), et les inscriptions publiques y sont désactivées.
 */
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { authMessage, LS_RECOVERY, MIN_PASSWORD_LENGTH } from '../cloud/auth';
import { getClient, siteUrl } from '../cloud/client';
import { useDocumentTitle } from '../ui/components/basics';

type Mode = 'login' | 'forgot' | 'recovery';

function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div className="auth-page">
      <main id="main" className="auth-card" tabIndex={-1}>
        <p className="auth-brand">
          <img src="./icons/icon.svg" alt="" width={36} height={36} />
          <span>
            CAPES NSI<small>Révisions 2027</small>
          </span>
        </p>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, show }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; show: boolean }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        minLength={autoComplete === 'new-password' ? MIN_PASSWORD_LENGTH : undefined}
        maxLength={200}
      />
    </div>
  );
}

function ShowPassword({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="check-row">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id}>Afficher le mot de passe</label>
    </div>
  );
}

export function Connexion({ initialMode = 'login', notice, onRecovered }: { initialMode?: Mode; notice?: string; onRecovered?: () => void }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(notice ?? null);

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
    setPassword('');
    setConfirmPw('');
  };

  const run = async (e: FormEvent, action: () => Promise<void>) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error(err);
      setError(authMessage(err as { message?: string }));
    } finally {
      setBusy(false);
    }
  };

  const login = (e: FormEvent) =>
    run(e, async () => {
      const client = await getClient();
      const { error: err } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        setError(authMessage(err));
        return;
      }
      try {
        localStorage.removeItem(LS_RECOVERY);
      } catch {
        /* stockage indisponible */
      }
    });

  const forgot = (e: FormEvent) =>
    run(e, async () => {
      const client = await getClient();
      try {
        localStorage.setItem(LS_RECOVERY, String(Date.now()));
      } catch {
        /* stockage indisponible : l'événement PASSWORD_RECOVERY suffit */
      }
      const { error: err } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
      if (err && (err.status === 429 || err.name === 'AuthRetryableFetchError')) {
        setError(authMessage(err));
        return;
      }
      // Même réponse que le compte existe ou non : on ne révèle pas quelles adresses ont un compte.
      setInfo('Si un compte existe pour cette adresse, un e-mail avec un lien vient d’être envoyé. Ouvrez-le sur CET appareil, dans ce navigateur (le lien expire au bout d’une heure).');
    });

  const recover = (e: FormEvent) =>
    run(e, async () => {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`);
        return;
      }
      if (password !== confirmPw) {
        setError('Les deux mots de passe ne sont pas identiques.');
        return;
      }
      const client = await getClient();
      const { error: err } = await client.auth.updateUser({ password });
      if (err) {
        setError(authMessage(err));
        return;
      }
      try {
        localStorage.removeItem(LS_RECOVERY);
      } catch {
        /* stockage indisponible */
      }
      onRecovered?.();
    });

  const messages = (
    <>
      {error ? (
        <p className="notice notice-ko" role="alert">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="notice notice-ok" role="status">
          {info}
        </p>
      ) : null}
    </>
  );

  if (mode === 'recovery') {
    return (
      <AuthLayout title="Nouveau mot de passe">
        <p>Choisissez un nouveau mot de passe d’au moins {MIN_PASSWORD_LENGTH} caractères. Une phrase de plusieurs mots est facile à retenir et difficile à deviner.</p>
        {messages}
        <form className="auth-form" onSubmit={recover}>
          <PasswordField id="new-password" label="Nouveau mot de passe" value={password} onChange={setPassword} autoComplete="new-password" show={show} />
          <PasswordField id="confirm-password" label="Confirmer le mot de passe" value={confirmPw} onChange={setConfirmPw} autoComplete="new-password" show={show} />
          <ShowPassword checked={show} onChange={setShow} />
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
          </button>
        </form>
      </AuthLayout>
    );
  }

  if (mode === 'forgot') {
    return (
      <AuthLayout title="Mot de passe oublié">
        <p>Indiquez votre adresse e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.</p>
        {messages}
        <form className="auth-form" onSubmit={forgot}>
          <div className="field">
            <label htmlFor="forgot-email">Adresse e-mail</label>
            <input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required maxLength={254} />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Envoi…' : 'Recevoir le lien'}
          </button>
        </form>
        <p className="auth-switch">
          <button type="button" className="btn btn-ghost" onClick={() => go('login')}>
            ← Retour à la connexion
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Connexion">
      <p>Vos révisions sont enregistrées dans votre base de données en ligne et synchronisées entre vos appareils. Connectez-vous pour y accéder.</p>
      {messages}
      <form className="auth-form" onSubmit={login}>
        <div className="field">
          <label htmlFor="login-email">Adresse e-mail</label>
          <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required maxLength={254} />
        </div>
        <PasswordField id="login-password" label="Mot de passe" value={password} onChange={setPassword} autoComplete="current-password" show={show} />
        <ShowPassword checked={show} onChange={setShow} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
      <p className="auth-switch">
        <button type="button" className="btn btn-ghost" onClick={() => go('forgot')}>
          Mot de passe oublié ?
        </button>
      </p>
    </AuthLayout>
  );
}
