import type { ErrorCause } from './types';

export const APP_NAME = 'CAPES NSI · Révisions 2027';
export const APP_VERSION = '1.0.0';

/**
 * Première épreuve écrite NSI, session 2027 : 16 mars 2027 (9 h - 13 h),
 * d'après le calendrier officiel (devenirenseignant.gouv.fr). Modifiable dans Réglages.
 */
export const DEFAULT_ECRITS_DATE = '2027-03-16';

/** Durée maximale d'exécution d'un code d'élève (boucle infinie => arrêt). */
export const PYTHON_TIMEOUT_MS = 8000;
export const SQL_TIMEOUT_MS = 5000;

export const ERROR_CAUSES: readonly ErrorCause[] = ['concept', 'syntaxe', 'complexité', 'preuve', 'inattention', 'temps'];

export const CAUSE_LABELS: Record<ErrorCause, string> = {
  concept: 'Notion mal comprise',
  syntaxe: 'Syntaxe',
  complexité: 'Complexité',
  preuve: 'Preuve, justification',
  inattention: 'Inattention',
  temps: 'Manque de temps',
};

/** Rappel d'export après ce nombre de jours sans sauvegarde. */
export const EXPORT_REMINDER_DAYS = 7;

/** Clés localStorage (confort d'affichage uniquement). */
export const LS_THEME = 'capes-nsi:theme';
export const LS_FONT_SCALE = 'capes-nsi:font-scale';
export const LS_DRAFT_PREFIX = 'capes-nsi:draft:';
/** Code envoyé d'une leçon vers le bac à sable (sessionStorage) et brouillon du bac à sable (localStorage). */
export const SANDBOX_KEY = 'capes-nsi:sandbox';
