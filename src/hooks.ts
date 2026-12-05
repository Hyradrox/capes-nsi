import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getMeta } from './db/db';
import { loadProgress } from './db/repo';
import type { Progress } from './types';

/** Progression complète, recalculée automatiquement dès qu'une donnée change (Dexie liveQuery). */
export function useProgress(): Progress | undefined {
  return useLiveQuery(() => loadProgress(), []);
}

/** Heure courante, rafraîchie à intervalle régulier (les écrans restent purs pendant le rendu). */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Secondes écoulées depuis un instant (pour les gestionnaires d'événements). */
export function secondsSince(startMs: number): number {
  return (Date.now() - startMs) / 1000;
}

/** Valeur de réglage (table meta), à jour en direct. `undefined` pendant le chargement. */
export function useMeta<T>(key: string, fallback: T): T | undefined {
  return useLiveQuery(() => getMeta<T>(key, fallback), [key]);
}
