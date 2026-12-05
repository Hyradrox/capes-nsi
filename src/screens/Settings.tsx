import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MIN_PASSWORD_LENGTH, useAuth, type AuthApi } from '../cloud/auth';
import { db } from '../db/db';
import { APP_VERSION, DEFAULT_ECRITS_DATE, LS_FONT_SCALE, LS_THEME } from '../config';
import { exportAll } from '../db/db';
import { replaceAll, setMeta } from '../db/write';
import { buildBackup, describeData, emptyData, MAX_BACKUP_BYTES, mergeData, validateBackup } from '../db/backup';
import { useMeta } from '../hooks';
import { preloadPython } from '../python/runner';
import type { AppData } from '../types';
import { Loading, PageHeader } from '../ui/components/basics';
import { syncLabel, useSyncStatus } from '../ui/components/SyncBadge';
import { useConfirm, useToast } from '../ui/components/feedback';
import { formatDate, formatLongDate } from '../ui/format';
import { applyFontScale, applyTheme, readPref, writePref } from '../ui/preferences';

function AccountSection({ auth }: { auth: AuthApi }) {
  const toast = useToast();
  const status = useSyncStatus();
  const pending = useLiveQuery(() => db.outbox.count(), []) ?? 0;
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { text } = syncLabel(status, pending, auth.offline);

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < MIN_PASSWORD_LENGTH) return setPwError(`Au moins ${MIN_PASSWORD_LENGTH} caractères.`);
    if (pw !== pw2) return setPwError('Les deux mots de passe ne sont pas identiques.');
    setBusy(true);
    const err = await auth.changePassword(pw);
    setBusy(false);
    setPwError(err);
    if (!err) {
      setPw('');
      setPw2('');
      toast('Mot de passe modifié.');
    }
  };

  return (
    <section className="card stack" id="compte" aria-labelledby="compte-titre">
      <h2 className="card-title" id="compte-titre">
        Compte et base en ligne
      </h2>
      <p>
        Connecté : <strong>{auth.email || 'compte enregistré sur cet appareil'}</strong>
      </p>
      <p>
        Synchronisation : <strong>{text}</strong>
        {status.lastSyncAt ? <span className="small muted"> · dernière le {formatDate(status.lastSyncAt)}</span> : null}
      </p>
      {status.message ? <p className={`notice ${status.phase === 'offline' ? 'notice-warn' : 'notice-ko'}`}>{status.message}</p> : null}
      <p className="small">
        Chaque réponse, erreur, leçon lue et examen blanc est enregistré sur cet appareil puis envoyé automatiquement à votre base de données en ligne. Sur un autre appareil, connectez-vous avec le même compte : tout y est.
      </p>
      <div className="button-row">
        <button type="button" className="btn btn-secondary" onClick={() => void auth.syncNow()} disabled={auth.offline || status.phase === 'syncing'}>
          Synchroniser maintenant
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void auth.signOut()}>
          Se déconnecter
        </button>
      </div>
      <p className="small muted">La déconnexion efface les données de cet appareil (elles restent en ligne). Pensez-y sur un ordinateur partagé.</p>
      <details>
        <summary>Changer de mot de passe</summary>
        <form className="auth-form" onSubmit={changePassword}>
          <div className="field">
            <label htmlFor="pw-new">Nouveau mot de passe</label>
            <input id="pw-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={MIN_PASSWORD_LENGTH} maxLength={200} />
          </div>
          <div className="field">
            <label htmlFor="pw-confirm">Confirmer</label>
            <input id="pw-confirm" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required maxLength={200} />
          </div>
          {pwError ? (
            <p className="notice notice-ko" role="alert">
              {pwError}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy || auth.offline}>
            {busy ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </form>
      </details>
    </section>
  );
}

type ImportState = { kind: 'error'; lines: string[] } | { kind: 'ready'; data: AppData } | { kind: 'done'; text: string } | null;

export default function Settings() {
  const auth = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const ecritsDate = useMeta('ecritsDate', DEFAULT_ECRITS_DATE);
  const lastExport = useMeta('lastExportAt', '');
  const [date, setDate] = useState<string | null>(null);
  const [theme, setTheme] = useState(() => readPref(LS_THEME) ?? 'auto');
  const [scale, setScale] = useState(() => readPref(LS_FONT_SCALE) ?? '1');
  const [importState, setImportState] = useState<ImportState>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [python, setPython] = useState<'idle' | 'loading' | 'ok' | 'ko'>('idle');

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null));
  }, []);

  if (ecritsDate === undefined || lastExport === undefined) return <><PageHeader title="Réglages" /><Loading /></>;
  const dateValue = date ?? String(ecritsDate);

  const doExport = async () => {
    const now = new Date().toISOString();
    const blob = new Blob([JSON.stringify(buildBackup(await exportAll(), now), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capes-nsi-sauvegarde-${now.slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    await setMeta('lastExportAt', now);
    toast('Fichier de sauvegarde créé.');
  };

  const onFile = async (file: File | undefined) => {
    setImportState(null);
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setImportState({ kind: 'error', lines: ['Fichier trop volumineux (plus de 20 Mo) : import refusé.'] });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setImportState({ kind: 'error', lines: ['Ce fichier n’est pas un JSON lisible : import refusé.'] });
      return;
    }
    const check = validateBackup(parsed);
    if (!check.ok) {
      setImportState({ kind: 'error', lines: [`Fichier invalide : import refusé (${check.total} problème${check.total > 1 ? 's' : ''}). Vos données n’ont pas été modifiées.`, ...check.errors] });
      return;
    }
    setImportState({ kind: 'ready', data: check.data });
  };

  return (
    <>
      <PageHeader title="Réglages" />

      {auth ? <AccountSection auth={auth} /> : null}

      <section className="card">
        <h2 className="card-title">Date des écrits</h2>
        <form
          className="field-row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
              toast('Date invalide.');
              return;
            }
            await setMeta('ecritsDate', dateValue);
            toast(`Date enregistrée : ${formatLongDate(dateValue)}.`);
          }}
        >
          <div className="field">
            <label htmlFor="ecrits-date">Date de la 1re épreuve écrite</label>
            <input id="ecrits-date" type="date" value={dateValue} onChange={(e) => setDate(e.target.value)} />
          </div>
          <button className="btn btn-secondary" type="submit">
            Enregistrer
          </button>
        </form>
        <p className="small muted">Par défaut : 16 mars 2027 (première épreuve NSI, calendrier officiel de la session 2027). Vérifiez votre convocation sur Cyclades.</p>
      </section>

      <section className="card stack">
        <h2 className="card-title">Affichage</h2>
        <fieldset className="segmented">
          <legend>Thème</legend>
          {[
            ['auto', 'Automatique'],
            ['light', 'Clair'],
            ['dark', 'Sombre'],
          ].map(([value, label]) => (
            <span key={value} className="segment">
              <input
                type="radio"
                name="theme"
                id={`theme-${value}`}
                value={value}
                checked={theme === value}
                onChange={() => {
                  setTheme(value);
                  writePref(LS_THEME, value);
                  applyTheme(value);
                }}
              />
              <label htmlFor={`theme-${value}`}>{label}</label>
            </span>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="font-scale">Taille du texte</label>
          <select
            id="font-scale"
            value={scale}
            onChange={(e) => {
              setScale(e.target.value);
              writePref(LS_FONT_SCALE, e.target.value);
              applyFontScale(e.target.value);
            }}
          >
            <option value="0.9">90 %</option>
            <option value="1">100 % (par défaut)</option>
            <option value="1.15">115 %</option>
            <option value="1.3">130 %</option>
            <option value="1.5">150 %</option>
          </select>
        </div>
      </section>

      <section className="card stack">
        <h2 className="card-title">{auth ? 'Copie de sauvegarde (facultatif)' : 'Sauvegarde et transfert PC ↔ téléphone'}</h2>
        <p className="small">
          {auth
            ? 'Vos données sont déjà enregistrées en ligne. Vous pouvez quand même en garder une copie dans un fichier. Un import s’applique aussi à la base en ligne.'
            : 'Vos données restent dans ce navigateur. Exportez-les pour les garder ou les passer sur un autre appareil, puis importez le fichier là-bas.'}
        </p>
        <button type="button" className="btn btn-primary" onClick={doExport}>
          Exporter mes données (JSON)
        </button>
        <p className="small muted">{lastExport ? `Dernier export : ${formatDate(String(lastExport))}.` : 'Aucun export pour l’instant.'}</p>
        <div className="field">
          <label htmlFor="import-file">Importer une sauvegarde</label>
          <input id="import-file" type="file" accept="application/json,.json" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <div aria-live="polite">
          {importState?.kind === 'error' ? (
            <div className="notice notice-ko">
              <p>{importState.lines[0]}</p>
              {importState.lines.length > 1 ? (
                <ul>
                  {importState.lines.slice(1).map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {importState?.kind === 'ready' ? (
            <div className="notice">
              <p>Fichier valide. Il contient :</p>
              <ul>
                {Object.entries(describeData(importState.data)).map(([k, v]) => (
                  <li key={k}>
                    {v} {k}
                  </li>
                ))}
              </ul>
              <p className="small">Fusionner : garde vos données et ajoute celles du fichier (utile entre PC et téléphone).</p>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    await replaceAll(mergeData(await exportAll(), importState.data));
                    setImportState({ kind: 'done', text: 'Données fusionnées.' });
                    toast('Import terminé (fusion).');
                  }}
                >
                  Fusionner avec mes données
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={async () => {
                    if (!(await confirm({ title: 'Remplacer toutes vos données ?', message: 'Vos données actuelles seront effacées et remplacées par celles du fichier.', confirmLabel: 'Remplacer', danger: true }))) return;
                    await replaceAll(importState.data);
                    setImportState({ kind: 'done', text: 'Données remplacées.' });
                    toast('Import terminé (remplacement).');
                  }}
                >
                  Remplacer mes données
                </button>
              </div>
            </div>
          ) : null}
          {importState?.kind === 'done' ? <p className="notice notice-ok">{importState.text}</p> : null}
        </div>
        {persisted !== null ? (
          <div>
            <p className="small muted">{persisted ? 'Le navigateur protège vos données contre l’effacement automatique.' : 'Demandez au navigateur de ne pas effacer vos données quand l’espace manque.'}</p>
            {!persisted ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={async () => setPersisted(await navigator.storage.persist())}>
                Demander un stockage persistant
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="card stack">
        <h2 className="card-title">Mode hors ligne</h2>
        <p className="small">Leçons, QCM et examens sont disponibles hors ligne dès la première visite. Python (≈ 12 Mo) se télécharge au premier exercice ; vous pouvez le préparer maintenant, en Wi-Fi.</p>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={python === 'loading' || python === 'ok'}
          onClick={async () => {
            setPython('loading');
            setPython((await preloadPython()) ? 'ok' : 'ko');
          }}
        >
          {python === 'loading' ? 'Téléchargement…' : python === 'ok' ? 'Python est prêt hors ligne' : 'Préparer Python pour le hors ligne'}
        </button>
        {python === 'ko' ? <p className="notice notice-warn">Téléchargement impossible. Vérifiez la connexion et réessayez.</p> : null}
      </section>

      <section className="card stack">
        <h2 className="card-title">Zone sensible</h2>
        <button
          type="button"
          className="btn btn-danger"
          onClick={async () => {
            const message = auth
              ? 'Réponses, erreurs, examens et réglages seront supprimés de cet appareil ET de votre base en ligne, donc de tous vos appareils. Exportez d’abord si besoin.'
              : 'Réponses, erreurs, examens et réglages seront supprimés de cet appareil. Exportez d’abord si besoin.';
            if (!(await confirm({ title: 'Effacer toutes les données ?', message, confirmLabel: 'Tout effacer', danger: true }))) return;
            await replaceAll(emptyData());
            toast('Toutes les données ont été effacées.');
          }}
        >
          Effacer toutes mes données
        </button>
      </section>

      <section className="card">
        <h2 className="card-title">À propos</h2>
        <p className="small">
          Version {APP_VERSION}.{' '}
          {auth
            ? 'Vos données de révision sont enregistrées dans votre propre base Supabase, protégée par votre compte. Aucun cookie publicitaire, aucun suivi, aucune statistique envoyée ailleurs.'
            : 'Mode local : aucun compte, aucun cookie, aucun suivi, aucune statistique envoyée. Tout reste sur cet appareil.'}{' '}
          Python et SQLite s’exécutent dans le navigateur.
        </p>
        <p className="small">Les leçons, QCM et sujets sont des contenus originaux rédigés avec une IA ; ils portent la mention « À relire » tant qu’ils n’ont pas été vérifiés.</p>
      </section>
    </>
  );
}
