/** État de la synchronisation avec la base en ligne (mode connecté seulement). */
import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../cloud/auth';
import { syncController, type SyncStatus } from '../../cloud/controller';
import { db } from '../../db/db';

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(syncController.subscribe, syncController.getSnapshot);
}

export function syncLabel(status: SyncStatus, pending: number, offline: boolean): { text: string; tone: 'ok' | 'busy' | 'off' | 'ko' } {
  if (offline || status.phase === 'offline') return { text: pending ? `Hors ligne · ${pending} en attente` : 'Hors ligne', tone: 'off' };
  if (status.phase === 'syncing') return { text: 'Synchronisation…', tone: 'busy' };
  if (status.phase === 'error') return { text: 'Synchronisation en échec', tone: 'ko' };
  if (pending) return { text: `${pending} à envoyer`, tone: 'busy' };
  return { text: 'Synchronisé', tone: 'ok' };
}

export function SyncBadge({ className = '' }: { className?: string }) {
  const auth = useAuth();
  const status = useSyncStatus();
  const pending = useLiveQuery(() => db.outbox.count(), []) ?? 0;
  if (!auth) return null;
  const { text, tone } = syncLabel(status, pending, auth.offline);
  return (
    <Link to="/reglages" className={`sync-badge sync-${tone} ${className}`} title={status.message ?? 'Base en ligne : voir les réglages du compte'}>
      <span className="sync-dot" aria-hidden="true" />
      <span>{text}</span>
    </Link>
  );
}
