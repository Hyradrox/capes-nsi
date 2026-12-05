/**
 * Planification de la synchronisation et état affiché à l'écran.
 *
 * Quand : à la connexion, au retour du réseau, quand l'onglet redevient visible, toutes les
 * 5 minutes, et 1,5 s après chaque modification locale (envoi seulement).
 * Une seule synchronisation à la fois ; en cas d'échec, nouvel essai de plus en plus espacé.
 */
import { onLocalChange, setTracking } from '../db/write';
import { beginSession, pushPending, RemoteError, syncOnce, type Remote } from './sync';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  lastSyncAt: string | null;
  message: string | null;
  rejected: number;
}

const INTERVAL_MS = 5 * 60_000;
const DEBOUNCE_MS = 1500;

function describe(e: unknown): { phase: SyncPhase; message: string } {
  if (e instanceof RemoteError) {
    if (e.kind === 'network') return { phase: 'offline', message: 'Hors ligne : vos changements sont gardés sur cet appareil et seront envoyés au retour du réseau.' };
    if (e.kind === 'auth') return { phase: 'error', message: 'Session expirée ou refusée : déconnectez-vous puis reconnectez-vous.' };
    if (e.kind === 'server') return { phase: 'error', message: 'La base en ligne ne répond pas (projet en pause ou en maintenance ?). Nouvel essai automatique.' };
    return { phase: 'error', message: 'Certaines données ont été refusées par la base en ligne.' };
  }
  return { phase: 'error', message: 'Synchronisation impossible pour le moment. Nouvel essai automatique.' };
}

export class SyncController {
  private status: SyncStatus = { phase: 'idle', lastSyncAt: null, message: null, rejected: 0 };
  private listeners = new Set<() => void>();
  private remote: Remote | null = null;
  private running: Promise<void> | null = null;
  private again: 'push' | 'full' | null = null;
  private timers: number[] = [];
  private debounce: number | undefined;
  private retry: number | undefined;
  private failures = 0;
  private cleanup: (() => void)[] = [];

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = (): SyncStatus => this.status;

  private set(next: Partial<SyncStatus>): void {
    this.status = { ...this.status, ...next };
    for (const fn of this.listeners) fn();
  }

  get active(): boolean {
    return this.remote !== null;
  }

  async start(remote: Remote, userId: string, email: string): Promise<void> {
    this.stop();
    this.remote = remote;
    // Suivi actif tout de suite : une écriture faite pendant la préparation sera aussi envoyée.
    setTracking(true);
    await beginSession(userId, email);
    if (this.remote !== remote) return; // arrêté entre-temps
    const onOnline = () => this.request('full');
    const onOffline = () => this.set({ phase: 'offline', message: 'Hors ligne : vos changements sont gardés sur cet appareil.' });
    const onVisible = () => this.request(document.visibilityState === 'visible' ? 'full' : 'push');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    const off = onLocalChange(() => {
      window.clearTimeout(this.debounce);
      this.debounce = window.setTimeout(() => this.request('push'), DEBOUNCE_MS);
    });
    this.timers.push(window.setInterval(() => document.visibilityState === 'visible' && this.request('full'), INTERVAL_MS));
    this.cleanup.push(
      () => window.removeEventListener('online', onOnline),
      () => window.removeEventListener('offline', onOffline),
      () => document.removeEventListener('visibilitychange', onVisible),
      off,
    );
    this.request('full');
  }

  stop(): void {
    for (const fn of this.cleanup) fn();
    this.cleanup = [];
    for (const t of this.timers) window.clearInterval(t);
    this.timers = [];
    window.clearTimeout(this.debounce);
    window.clearTimeout(this.retry);
    this.remote = null;
    this.again = null;
    this.failures = 0;
    setTracking(false);
    this.status = { phase: 'idle', lastSyncAt: null, message: null, rejected: 0 };
    for (const fn of this.listeners) fn();
  }

  /** Demande une synchronisation (complète, ou envoi seul). Renvoie quand elle est terminée. */
  request(kind: 'push' | 'full' = 'full'): Promise<void> {
    if (!this.remote) return Promise.resolve();
    if (this.running) {
      this.again = this.again === 'full' || kind === 'full' ? 'full' : 'push';
      return this.running;
    }
    this.running = this.run(kind).finally(() => {
      this.running = null;
      const next = this.again;
      this.again = null;
      if (next) void this.request(next);
    });
    return this.running;
  }

  private async run(kind: 'push' | 'full'): Promise<void> {
    const remote = this.remote;
    if (!remote) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.set({ phase: 'offline', message: 'Hors ligne : vos changements sont gardés sur cet appareil.' });
      return;
    }
    this.set({ phase: 'syncing', message: null });
    try {
      const r = kind === 'full' ? await syncOnce(remote) : { ...(await pushPending(remote)), pulled: 0 };
      if (this.remote !== remote) return;
      this.failures = 0;
      window.clearTimeout(this.retry);
      this.set({
        phase: r.rejected ? 'error' : 'idle',
        lastSyncAt: new Date().toISOString(),
        message: r.rejected ? `${r.rejected} élément(s) refusé(s) par la base en ligne (données invalides) : ils restent sur cet appareil.` : null,
        rejected: this.status.rejected + r.rejected,
      });
    } catch (e) {
      if (this.remote !== remote) return;
      console.warn('Synchronisation :', e);
      this.set(describe(e));
      this.failures += 1;
      const delay = Math.min(5 * 60_000, 15_000 * 2 ** (this.failures - 1));
      window.clearTimeout(this.retry);
      this.retry = window.setTimeout(() => this.request('full'), delay);
    }
  }

  /** Envoie ce qui reste (avant déconnexion), en abandonnant après `timeoutMs`. */
  async flush(timeoutMs: number): Promise<void> {
    const work = (async () => {
      await this.request('push');
      // Une synchronisation demandée pendant la précédente s'enchaîne : on attend la fin de la chaîne.
      while (this.running) await this.running;
    })();
    await Promise.race([work, new Promise<void>((r) => window.setTimeout(r, timeoutMs))]);
  }
}

export const syncController = new SyncController();
